import { NextRequest, NextResponse } from "next/server";
import { getSession, verifyApiToken } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { syncBuildingAssignment } from "@/lib/users";

async function getAuthUser(request: NextRequest) {
  return (
    (await getSession()) ?? verifyApiToken(request.headers.get("authorization"))
  );
}

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const user = await getAuthUser(request);
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  if (user.role !== "admin") {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const { id } = await params;
  const building = await prisma.building.findFirst({
    where: { id, organizationId: user.organizationId },
  });
  if (!building) {
    return NextResponse.json({ error: "Building not found" }, { status: 404 });
  }

  const body = await request.json();
  const { blockManagerId, blockManagementAssistantId } = body;

  const data: {
    blockManagerId?: string | null;
    blockManagementAssistantId?: string | null;
  } = {};

  if ("blockManagerId" in body) {
    if (blockManagerId === null) {
      data.blockManagerId = null;
    } else if (blockManagerId) {
      const manager = await prisma.user.findFirst({
        where: {
          id: blockManagerId,
          organizationId: user.organizationId,
          role: "block_manager",
        },
      });
      if (!manager) {
        return NextResponse.json(
          { error: "Block manager user not found or invalid role" },
          { status: 400 }
        );
      }
      data.blockManagerId = blockManagerId;
    }
  }

  if ("blockManagementAssistantId" in body) {
    if (blockManagementAssistantId === null) {
      data.blockManagementAssistantId = null;
    } else if (blockManagementAssistantId) {
      const assistant = await prisma.user.findFirst({
        where: {
          id: blockManagementAssistantId,
          organizationId: user.organizationId,
          role: "block_management_assistant",
        },
      });
      if (!assistant) {
        return NextResponse.json(
          { error: "Block management assistant user not found or invalid role" },
          { status: 400 }
        );
      }
      data.blockManagementAssistantId = blockManagementAssistantId;
    }
  }

  const updated = await prisma.$transaction(async (tx) => {
    const result = await tx.building.update({
      where: { id },
      data,
      include: {
        blockManager: { select: { id: true, name: true, email: true } },
        blockManagementAssistant: { select: { id: true, name: true, email: true } },
      },
    });

    if (data.blockManagerId) {
      await syncBuildingAssignment(tx, data.blockManagerId, id, "block_manager");
    }
    if (data.blockManagementAssistantId) {
      await syncBuildingAssignment(
        tx,
        data.blockManagementAssistantId,
        id,
        "block_management_assistant"
      );
    }

    return result;
  });

  return NextResponse.json({ building: updated });
}
