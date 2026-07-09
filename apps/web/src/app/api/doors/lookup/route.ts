import { NextRequest, NextResponse } from "next/server";
import { getSession, verifyApiToken } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { userCanAccessBuilding } from "@/lib/building-access";

async function getAuthUser(request: NextRequest) {
  return (
    (await getSession()) ?? verifyApiToken(request.headers.get("authorization"))
  );
}

export async function GET(request: NextRequest) {
  const user = await getAuthUser(request);
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { searchParams } = request.nextUrl;
  const qr = searchParams.get("qr");
  const rfid = searchParams.get("rfid");
  const ref = searchParams.get("ref");
  const buildingId = searchParams.get("buildingId");

  if (!qr && !rfid && !(ref && buildingId)) {
    return NextResponse.json(
      { error: "Provide qr, rfid, or ref+buildingId" },
      { status: 400 }
    );
  }

  const door = await prisma.fireDoor.findFirst({
    where: {
      ...(qr ? { qrCode: qr } : {}),
      ...(rfid ? { rfidTag: rfid } : {}),
      ...(ref && buildingId ? { doorRef: ref, buildingId } : {}),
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
