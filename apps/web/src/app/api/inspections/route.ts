import { NextRequest, NextResponse } from "next/server";
import {
  calculateInspectionOutcome,
  getChecklistForJurisdiction,
  type Jurisdiction,
} from "@pharos/shared";
import { getSession, verifyApiToken } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { scheduleReminder } from "@/lib/reminders";
import { saveBase64Image } from "@/lib/uploads";
import {
  getAccessibleBuildingIds,
  userCanAccessBuilding,
  userCanPerformTesting,
} from "@/lib/building-access";

async function getAuthUser(request: NextRequest) {
  return (
    (await getSession()) ?? verifyApiToken(request.headers.get("authorization"))
  );
}

export async function GET(request: NextRequest) {
  const user = await getAuthUser(request);
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const accessible = await getAccessibleBuildingIds(user);
  const buildingIds =
    accessible === "all" ? undefined : accessible.length > 0 ? accessible : [];

  const doorId = request.nextUrl.searchParams.get("doorId");
  const buildingId = request.nextUrl.searchParams.get("buildingId");

  const inspections = await prisma.inspection.findMany({
    where: {
      ...(doorId ? { fireDoorId: doorId } : {}),
      fireDoor: {
        ...(buildingId ? { buildingId } : {}),
        building: {
          organizationId: user.organizationId,
          ...(buildingIds ? { id: { in: buildingIds } } : {}),
        },
      },
    },
    include: {
      fireDoor: { include: { building: true } },
      inspector: true,
      photos: true,
      checkResults: true,
    },
    orderBy: { completedAt: "desc" },
    take: 50,
  });

  return NextResponse.json({ inspections });
}

export async function POST(request: NextRequest) {
  const user = await getAuthUser(request);
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const body = await request.json();
  const {
    fireDoorId,
    jurisdiction,
    startedAt,
    completedAt,
    latitude,
    longitude,
    gpsAccuracy,
    notes,
    checkResults,
    photos,
    identificationMethod,
  } = body;

  const door = await prisma.fireDoor.findFirst({
    where: {
      id: fireDoorId,
      building: { organizationId: user.organizationId },
    },
    include: { building: true },
  });

  if (!door) {
    return NextResponse.json({ error: "Door not found" }, { status: 404 });
  }

  if (!(await userCanAccessBuilding(user, door.buildingId))) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const canPerform = await userCanPerformTesting(
    user.id,
    door.buildingId,
    user.role
  );
  if (!canPerform) {
    return NextResponse.json(
      { error: "You are not authorised to perform inspections at this building" },
      { status: 403 }
    );
  }

  const j = (jurisdiction ?? door.building.jurisdiction) as Jurisdiction;
  const outcome = calculateInspectionOutcome(checkResults ?? [], j);

  const inspection = await prisma.inspection.create({
    data: {
      fireDoorId,
      inspectorId: user.id,
      jurisdiction: j,
      startedAt: new Date(startedAt),
      completedAt: completedAt ? new Date(completedAt) : new Date(),
      latitude,
      longitude,
      gpsAccuracy,
      notes,
      outcome,
      checkResults: {
        create: (checkResults ?? []).map(
          (c: { itemId: string; result: string; notes?: string }) => ({
            itemId: c.itemId,
            result: c.result,
            notes: c.notes,
          })
        ),
      },
    },
    include: { checkResults: true },
  });

  if (photos?.length) {
    for (const photo of photos) {
      const filePath = await saveBase64Image(photo.data, "inspections");
      await prisma.inspectionPhoto.create({
        data: {
          inspectionId: inspection.id,
          filePath,
          caption: photo.caption,
          latitude: photo.latitude,
          longitude: photo.longitude,
          takenAt: photo.takenAt ? new Date(photo.takenAt) : new Date(),
        },
      });
    }
  }

  if (identificationMethod) {
    await prisma.fireDoor.update({
      where: { id: fireDoorId },
      data: { identificationMethod },
    });
  }

  const dueAt = await scheduleReminder(
    fireDoorId,
    new Date(completedAt ?? Date.now()),
    j
  );

  const checklist = getChecklistForJurisdiction(j);

  return NextResponse.json({
    inspection: {
      ...inspection,
      dueAt,
    },
    checklist,
    outcome,
  }, { status: 201 });
}
