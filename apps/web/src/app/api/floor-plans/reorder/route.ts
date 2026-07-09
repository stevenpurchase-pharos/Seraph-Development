import { NextRequest, NextResponse } from "next/server";
import { getSession, verifyApiToken } from "@/lib/auth";
import { prisma } from "@/lib/db";

async function getAuthUser(request: NextRequest) {
  return (
    (await getSession()) ?? verifyApiToken(request.headers.get("authorization"))
  );
}

export async function PATCH(request: NextRequest) {
  const user = await getAuthUser(request);
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const body = await request.json();
  const { buildingId, orderedIds } = body as {
    buildingId?: string;
    orderedIds?: string[];
  };

  if (!buildingId || !Array.isArray(orderedIds) || orderedIds.length === 0) {
    return NextResponse.json({ error: "buildingId and orderedIds required" }, { status: 400 });
  }

  const building = await prisma.building.findFirst({
    where: { id: buildingId, organizationId: user.organizationId },
    include: { floorPlans: { select: { id: true } } },
  });

  if (!building) {
    return NextResponse.json({ error: "Building not found" }, { status: 404 });
  }

  const validIds = new Set(building.floorPlans.map((plan) => plan.id));
  if (!orderedIds.every((id) => validIds.has(id))) {
    return NextResponse.json({ error: "Invalid floor plan order" }, { status: 400 });
  }

  await prisma.$transaction(
    orderedIds.map((id, index) =>
      prisma.floorPlan.update({
        where: { id },
        data: { sortOrder: index },
      })
    )
  );

  return NextResponse.json({ success: true });
}
