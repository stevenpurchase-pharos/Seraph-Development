import { NextRequest, NextResponse } from "next/server";
import { getSession, verifyApiToken } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { buildDoorRef, buildLocationDescription } from "@/lib/doorRefs";
import type { FireDoorCategory } from "@pharos/shared";
import { FIRE_DOOR_CATEGORIES } from "@pharos/shared";

async function getAuthUser(request: NextRequest) {
  return (
    (await getSession()) ?? verifyApiToken(request.headers.get("authorization"))
  );
}

async function createUniqueDoorRef(
  buildingName: string,
  floorLevel: string,
  category: FireDoorCategory,
  buildingId: string
): Promise<string> {
  const count = await prisma.fireDoor.count({
    where: { buildingId, doorCategory: category },
  });
  let sequence = count + 1;

  for (let attempt = 0; attempt < 20; attempt++) {
    const doorRef = buildDoorRef(buildingName, floorLevel, category, sequence);
    const existing = await prisma.fireDoor.findFirst({
      where: { buildingId, doorRef },
    });
    if (!existing) return doorRef;
    sequence += 1;
  }

  return `${buildingName.slice(0, 3).toUpperCase()}-${Date.now()}`;
}

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const user = await getAuthUser(request);
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { id } = await params;
  const body = await request.json();
  const { planX, planY, doorCategory } = body as {
    planX?: number;
    planY?: number;
    doorCategory?: FireDoorCategory;
  };

  if (
    planX == null ||
    planY == null ||
    !doorCategory ||
    !FIRE_DOOR_CATEGORIES.includes(doorCategory)
  ) {
    return NextResponse.json({ error: "planX, planY and doorCategory required" }, { status: 400 });
  }

  const floorPlan = await prisma.floorPlan.findFirst({
    where: {
      id,
      building: { organizationId: user.organizationId },
    },
    include: { building: true },
  });

  if (!floorPlan) {
    return NextResponse.json({ error: "Floor plan not found" }, { status: 404 });
  }

  const doorRef = await createUniqueDoorRef(
    floorPlan.building.name,
    floorPlan.floorLevel,
    doorCategory,
    floorPlan.buildingId
  );

  const door = await prisma.fireDoor.create({
    data: {
      buildingId: floorPlan.buildingId,
      doorRef,
      locationDescription: buildLocationDescription(
        floorPlan.floorLevel,
        doorCategory,
        planX,
        planY
      ),
      identificationMethod: "floor_plan",
      floorPlanId: floorPlan.id,
      planX,
      planY,
      doorCategory,
    },
  });

  return NextResponse.json({ door }, { status: 201 });
}
