import { NextRequest, NextResponse } from "next/server";
import { getSession, verifyApiToken } from "@/lib/auth";
import {
  getAccessibleBuildingIds,
  userCanPerformTesting,
} from "@/lib/building-access";
import { deriveIdentificationMethods } from "@/lib/identification-methods";
import { getBuildingSummaries } from "@/lib/reminders";
import { prisma } from "@/lib/db";
import type { UserRole } from "@pharos/shared";

async function getAuthUser(request: NextRequest) {
  return (
    (await getSession()) ?? verifyApiToken(request.headers.get("authorization"))
  );
}

async function getUserResponsibilities(
  userId: string,
  buildingId: string,
  role: UserRole
) {
  const canPerform = await userCanPerformTesting(userId, buildingId, role);
  const assignment = await prisma.buildingAssignment.findUnique({
    where: { userId_buildingId: { userId, buildingId } },
  });
  const building = await prisma.building.findFirst({
    where: { id: buildingId },
    select: { blockManagerId: true, blockManagementAssistantId: true },
  });

  const canMonitor =
    assignment?.canMonitorTesting ||
    building?.blockManagerId === userId ||
    building?.blockManagementAssistantId === userId ||
    role === "admin" ||
    role === "line_manager" ||
    role === "senior_staff";

  return { canPerformTesting: canPerform, canMonitorTesting: canMonitor };
}

export async function GET(request: NextRequest) {
  const user = await getAuthUser(request);
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const accessible = await getAccessibleBuildingIds(user);
  const buildingIds =
    accessible === "all"
      ? undefined
      : accessible.length > 0
        ? accessible
        : [];

  if (buildingIds && buildingIds.length === 0) {
    return NextResponse.json({ buildings: [] });
  }

  const summaries = await getBuildingSummaries(user.organizationId, buildingIds);

  const doorsByBuilding = await prisma.fireDoor.findMany({
    where: {
      buildingId: { in: summaries.map((s) => s.buildingId) },
    },
    select: {
      buildingId: true,
      qrCode: true,
      rfidTag: true,
      planX: true,
      planY: true,
    },
  });

  const doorsMap = new Map<string, typeof doorsByBuilding>();
  for (const door of doorsByBuilding) {
    const list = doorsMap.get(door.buildingId) ?? [];
    list.push(door);
    doorsMap.set(door.buildingId, list);
  }

  const buildings = await Promise.all(
    summaries.map(async (summary) => {
      const doors = doorsMap.get(summary.buildingId) ?? [];
      const responsibilities = await getUserResponsibilities(
        user.id,
        summary.buildingId,
        user.role
      );

      return {
        ...summary,
        identificationMethods: deriveIdentificationMethods(doors),
        responsibilities,
      };
    })
  );

  return NextResponse.json({ buildings });
}
