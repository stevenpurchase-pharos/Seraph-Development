import { NextRequest, NextResponse } from "next/server";
import { getSession, verifyApiToken } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { buildDoorRef, buildLocationDescription } from "@/lib/doorRefs";
import type { FireDoorCategory } from "@pharos/shared";

async function getAuthUser(request: NextRequest) {
  return (
    (await getSession()) ?? verifyApiToken(request.headers.get("authorization"))
  );
}

async function nextDoorSequence(buildingId: string, category: FireDoorCategory): Promise<number> {
  const count = await prisma.fireDoor.count({
    where: { buildingId, doorCategory: category },
  });
  return count + 1;
}

async function createUniqueDoorRef(
  buildingName: string,
  floorLevel: string,
  category: FireDoorCategory,
  buildingId: string
): Promise<string> {
  let sequence = await nextDoorSequence(buildingId, category);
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

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const user = await getAuthUser(request);
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { id } = await params;
  const body = await request.json();
  const action = body.action as "accept" | "dismiss";

  const suggestion = await prisma.fireDoorSuggestion.findFirst({
    where: {
      id,
      status: "pending",
      floorPlan: { building: { organizationId: user.organizationId } },
    },
    include: {
      floorPlan: { include: { building: true } },
    },
  });

  if (!suggestion) {
    return NextResponse.json({ error: "Suggestion not found" }, { status: 404 });
  }

  if (action === "dismiss") {
    await prisma.fireDoorSuggestion.update({
      where: { id },
      data: { status: "dismissed" },
    });
    return NextResponse.json({ success: true });
  }

  if (action !== "accept") {
    return NextResponse.json({ error: "Invalid action" }, { status: 400 });
  }

  const { floorPlan } = suggestion;
  const doorRef = await createUniqueDoorRef(
    floorPlan.building.name,
    floorPlan.floorLevel,
    suggestion.doorType,
    floorPlan.buildingId
  );

  const door = await prisma.$transaction(async (tx) => {
    const created = await tx.fireDoor.create({
      data: {
        buildingId: floorPlan.buildingId,
        doorRef,
        locationDescription: buildLocationDescription(
          floorPlan.floorLevel,
          suggestion.doorType,
          suggestion.planX,
          suggestion.planY
        ),
        identificationMethod: "floor_plan",
        floorPlanId: floorPlan.id,
        planX: suggestion.planX,
        planY: suggestion.planY,
        doorCategory: suggestion.doorType,
      },
    });

    await tx.fireDoorSuggestion.update({
      where: { id },
      data: { status: "accepted" },
    });

    return created;
  });

  return NextResponse.json({ door });
}
