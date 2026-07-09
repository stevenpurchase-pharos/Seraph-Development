import { NextRequest, NextResponse } from "next/server";
import { getSession, verifyApiToken } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { saveUploadedFile } from "@/lib/uploads";

async function getAuthUser(request: NextRequest) {
  return (
    (await getSession()) ?? verifyApiToken(request.headers.get("authorization"))
  );
}

export async function GET(request: NextRequest) {
  const user = await getAuthUser(request);
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const buildingId = request.nextUrl.searchParams.get("buildingId");
  const where = buildingId
    ? { buildingId, building: { organizationId: user.organizationId } }
    : { building: { organizationId: user.organizationId } };

  const doors = await prisma.fireDoor.findMany({
    where,
    include: {
      building: true,
      floorPlan: true,
      inspections: { orderBy: { completedAt: "desc" }, take: 1 },
    },
    orderBy: { doorRef: "asc" },
  });

  return NextResponse.json({ doors });
}

export async function POST(request: NextRequest) {
  const user = await getAuthUser(request);
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const body = await request.json();
  const {
    buildingId,
    doorRef,
    locationDescription,
    identificationMethod,
    qrCode,
    rfidTag,
    floorPlanId,
    planX,
    planY,
    doorCategory,
  } = body;

  const building = await prisma.building.findFirst({
    where: { id: buildingId, organizationId: user.organizationId },
  });
  if (!building) {
    return NextResponse.json({ error: "Building not found" }, { status: 404 });
  }

  const door = await prisma.fireDoor.create({
    data: {
      buildingId,
      doorRef,
      locationDescription,
      identificationMethod,
      qrCode: qrCode || null,
      rfidTag: rfidTag || null,
      floorPlanId: floorPlanId || null,
      planX: planX ?? null,
      planY: planY ?? null,
      doorCategory: doorCategory || null,
    },
  });

  return NextResponse.json({ door }, { status: 201 });
}
