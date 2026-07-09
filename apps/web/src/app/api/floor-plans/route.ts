import { NextRequest, NextResponse } from "next/server";
import { getSession, verifyApiToken } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { saveUploadedFile } from "@/lib/uploads";
import { userCanAccessBuilding } from "@/lib/building-access";

async function getAuthUser(request: NextRequest) {
  return (
    (await getSession()) ?? verifyApiToken(request.headers.get("authorization"))
  );
}

export async function POST(request: NextRequest) {
  const user = await getAuthUser(request);
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const formData = await request.formData();
  const buildingId = formData.get("buildingId") as string;
  const name = formData.get("name") as string;
  const floorLevel = formData.get("floorLevel") as string;
  const file = formData.get("file") as File;

  if (!buildingId || !name || !floorLevel || !file) {
    return NextResponse.json({ error: "Missing required fields" }, { status: 400 });
  }

  const building = await prisma.building.findFirst({
    where: { id: buildingId, organizationId: user.organizationId },
  });
  if (!building) {
    return NextResponse.json({ error: "Building not found" }, { status: 404 });
  }

  const imagePath = await saveUploadedFile(file, "floor-plans");

  const maxOrder = await prisma.floorPlan.aggregate({
    where: { buildingId },
    _max: { sortOrder: true },
  });
  const sortOrder = (maxOrder._max.sortOrder ?? -1) + 1;

  const floorPlan = await prisma.floorPlan.create({
    data: {
      buildingId,
      name,
      floorLevel,
      imagePath,
      sortOrder,
      scanStatus: "pending",
    },
  });

  return NextResponse.json({ floorPlan }, { status: 201 });
}

export async function GET(request: NextRequest) {
  const user = await getAuthUser(request);
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const buildingId = request.nextUrl.searchParams.get("buildingId");
  if (!buildingId) {
    return NextResponse.json({ error: "buildingId required" }, { status: 400 });
  }

  if (!(await userCanAccessBuilding(user, buildingId))) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const floorPlans = await prisma.floorPlan.findMany({
    where: {
      buildingId,
      building: { organizationId: user.organizationId },
    },
    include: { fireDoors: true },
    orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }],
  });

  return NextResponse.json({ floorPlans });
}
