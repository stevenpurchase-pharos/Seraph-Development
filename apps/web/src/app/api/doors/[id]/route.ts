import { NextRequest, NextResponse } from "next/server";
import { getSession, verifyApiToken } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { userCanAccessBuilding } from "@/lib/building-access";

async function getAuthUser(request: NextRequest) {
  return (
    (await getSession()) ?? verifyApiToken(request.headers.get("authorization"))
  );
}

async function getAuthorizedDoor(id: string, organizationId: string) {
  return prisma.fireDoor.findFirst({
    where: {
      id,
      building: { organizationId },
    },
  });
}

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const user = await getAuthUser(request);
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { id } = await params;

  const door = await prisma.fireDoor.findFirst({
    where: {
      id,
      building: { organizationId: user.organizationId },
    },
    include: {
      building: true,
      floorPlan: true,
      inspections: {
        orderBy: { completedAt: "desc" },
        take: 5,
        include: { inspector: true, photos: true, checkResults: true },
      },
    },
  });

  if (!door) {
    return NextResponse.json({ error: "Door not found" }, { status: 404 });
  }

  if (!(await userCanAccessBuilding(user, door.buildingId))) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  return NextResponse.json({ door });
}

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const user = await getAuthUser(request);
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { id } = await params;
  const door = await getAuthorizedDoor(id, user.organizationId);

  if (!door) {
    return NextResponse.json({ error: "Door not found" }, { status: 404 });
  }

  const body = await request.json();
  const { planX, planY } = body as { planX?: number; planY?: number };

  if (typeof planX !== "number" || typeof planY !== "number") {
    return NextResponse.json({ error: "planX and planY required" }, { status: 400 });
  }

  const updated = await prisma.fireDoor.update({
    where: { id },
    data: {
      planX: Math.min(100, Math.max(0, planX)),
      planY: Math.min(100, Math.max(0, planY)),
    },
  });

  return NextResponse.json({ door: updated });
}

export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const user = await getAuthUser(request);
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { id } = await params;
  const door = await getAuthorizedDoor(id, user.organizationId);

  if (!door) {
    return NextResponse.json({ error: "Door not found" }, { status: 404 });
  }

  await prisma.fireDoor.delete({ where: { id } });

  return NextResponse.json({ success: true });
}
