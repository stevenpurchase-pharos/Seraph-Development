import { NextRequest, NextResponse } from "next/server";
import { getSession } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { deleteUploadedFile, saveUploadedFile } from "@/lib/uploads";

async function getAuthorizedBuilding(id: string, organizationId: string) {
  return prisma.building.findFirst({
    where: { id, organizationId },
  });
}

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await params;
  const building = await getAuthorizedBuilding(id, session.organizationId);
  if (!building) {
    return NextResponse.json({ error: "Building not found" }, { status: 404 });
  }

  const formData = await request.formData();
  const file = formData.get("file") as File | null;
  if (!file) {
    return NextResponse.json({ error: "Photo file is required" }, { status: 400 });
  }

  if (building.photoPath && building.photoSource === "upload") {
    await deleteUploadedFile(building.photoPath);
  }

  const photoPath = await saveUploadedFile(file, "building-photos");

  const updated = await prisma.building.update({
    where: { id },
    data: {
      photoPath,
      photoSource: "upload",
    },
    select: {
      id: true,
      photoPath: true,
      photoSource: true,
    },
  });

  return NextResponse.json({ building: updated });
}

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await params;
  const building = await getAuthorizedBuilding(id, session.organizationId);
  if (!building) {
    return NextResponse.json({ error: "Building not found" }, { status: 404 });
  }

  const body = await request.json();
  const source = body.source as string | undefined;

  if (source === "streetview") {
    if (building.photoPath && building.photoSource === "upload") {
      await deleteUploadedFile(building.photoPath);
    }

    const updated = await prisma.building.update({
      where: { id },
      data: {
        photoPath: null,
        photoSource: "streetview",
      },
      select: {
        id: true,
        photoPath: true,
        photoSource: true,
      },
    });

    return NextResponse.json({ building: updated });
  }

  if (source === "clear") {
    if (building.photoPath && building.photoSource === "upload") {
      await deleteUploadedFile(building.photoPath);
    }

    const updated = await prisma.building.update({
      where: { id },
      data: {
        photoPath: null,
        photoSource: null,
      },
      select: {
        id: true,
        photoPath: true,
        photoSource: true,
      },
    });

    return NextResponse.json({ building: updated });
  }

  return NextResponse.json({ error: "Invalid source" }, { status: 400 });
}
