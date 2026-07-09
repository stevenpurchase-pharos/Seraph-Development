import { NextRequest, NextResponse } from "next/server";
import { getSession, verifyApiToken } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { deleteUploadedFile } from "@/lib/uploads";

async function getAuthUser(request: NextRequest) {
  return (
    (await getSession()) ?? verifyApiToken(request.headers.get("authorization"))
  );
}

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const user = await getAuthUser(request);
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { id } = await params;

  const floorPlan = await prisma.floorPlan.findFirst({
    where: {
      id,
      building: { organizationId: user.organizationId },
    },
    include: {
      fireDoors: {
        select: {
          id: true,
          doorRef: true,
          planX: true,
          planY: true,
          doorCategory: true,
        },
      },
      doorSuggestions: {
        where: { status: "pending" },
        select: {
          id: true,
          planX: true,
          planY: true,
          doorType: true,
          label: true,
        },
      },
    },
  });

  if (!floorPlan) {
    return NextResponse.json({ error: "Floor plan not found" }, { status: 404 });
  }

  return NextResponse.json({
    floorPlan: {
      id: floorPlan.id,
      name: floorPlan.name,
      floorLevel: floorPlan.floorLevel,
      imagePath: floorPlan.imagePath,
      scanStatus: floorPlan.scanStatus,
      fireDoors: floorPlan.fireDoors.filter(
        (door) => door.planX != null && door.planY != null
      ),
      doorSuggestions: floorPlan.doorSuggestions,
    },
  });
}

export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const user = await getAuthUser(request);
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { id } = await params;

  const floorPlan = await prisma.floorPlan.findFirst({
    where: {
      id,
      building: { organizationId: user.organizationId },
    },
  });

  if (!floorPlan) {
    return NextResponse.json({ error: "Floor plan not found" }, { status: 404 });
  }

  await prisma.fireDoor.updateMany({
    where: { floorPlanId: id },
    data: { floorPlanId: null, planX: null, planY: null },
  });

  await prisma.fireDoorSuggestion.deleteMany({ where: { floorPlanId: id } });

  await deleteUploadedFile(floorPlan.imagePath);
  await prisma.floorPlan.delete({ where: { id } });

  return NextResponse.json({ success: true });
}
