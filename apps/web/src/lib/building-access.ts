import { prisma } from "./db";
import type { UserRole } from "@pharos/shared";
import type { SessionUser } from "./auth";

export function isOrgWideRole(role: UserRole): boolean {
  return role === "admin";
}

export function isLineManagerRole(role: UserRole): boolean {
  return role === "line_manager" || role === "senior_staff";
}

export function defaultResponsibilitiesForRole(role: UserRole): {
  canPerformTesting: boolean;
  canMonitorTesting: boolean;
} {
  switch (role) {
    case "block_manager":
      return { canPerformTesting: true, canMonitorTesting: true };
    case "block_management_assistant":
      return { canPerformTesting: false, canMonitorTesting: true };
    case "inspector":
    case "third_party":
    case "onsite_staff":
      return { canPerformTesting: true, canMonitorTesting: false };
    case "line_manager":
    case "senior_staff":
    case "admin":
      return { canPerformTesting: false, canMonitorTesting: true };
    default:
      return { canPerformTesting: false, canMonitorTesting: false };
  }
}

async function collectBuildingIdsForUsers(userIds: string[]): Promise<string[]> {
  if (userIds.length === 0) return [];

  const [assignments, managed, assisted] = await Promise.all([
    prisma.buildingAssignment.findMany({
      where: { userId: { in: userIds } },
      select: { buildingId: true },
    }),
    prisma.building.findMany({
      where: { blockManagerId: { in: userIds } },
      select: { id: true },
    }),
    prisma.building.findMany({
      where: { blockManagementAssistantId: { in: userIds } },
      select: { id: true },
    }),
  ]);

  return [
    ...new Set([
      ...assignments.map((a) => a.buildingId),
      ...managed.map((b) => b.id),
      ...assisted.map((b) => b.id),
    ]),
  ];
}

async function getTeamBuildingIds(lineManagerId: string): Promise<string[]> {
  const teamMembers = await prisma.user.findMany({
    where: { lineManagerId },
    select: { id: true },
  });
  return collectBuildingIdsForUsers(teamMembers.map((m) => m.id));
}

export async function getAccessibleBuildingIds(
  user: SessionUser
): Promise<string[] | "all"> {
  if (isOrgWideRole(user.role)) {
    return "all";
  }

  if (isLineManagerRole(user.role)) {
    const teamBuildingIds = await getTeamBuildingIds(user.id);
    return teamBuildingIds;
  }

  return collectBuildingIdsForUsers([user.id]);
}

export async function userCanAccessBuilding(
  user: SessionUser,
  buildingId: string
): Promise<boolean> {
  const building = await prisma.building.findFirst({
    where: { id: buildingId, organizationId: user.organizationId },
  });
  if (!building) return false;

  const accessible = await getAccessibleBuildingIds(user);
  if (accessible === "all") return true;
  return accessible.includes(buildingId);
}

export async function userCanPerformTesting(
  userId: string,
  buildingId: string,
  role: UserRole
): Promise<boolean> {
  if (role === "admin") return true;

  const assignment = await prisma.buildingAssignment.findUnique({
    where: { userId_buildingId: { userId, buildingId } },
  });
  if (assignment?.canPerformTesting) return true;
  if (assignment && !assignment.canPerformTesting) return false;

  const building = await prisma.building.findFirst({
    where: { id: buildingId },
    select: { blockManagerId: true },
  });
  if (building?.blockManagerId === userId) return true;

  return false;
}

export async function getMonitorUserIdForBuilding(
  buildingId: string
): Promise<string | null> {
  const building = await prisma.building.findUnique({
    where: { id: buildingId },
    select: {
      blockManagerId: true,
      blockManagementAssistantId: true,
      assignments: {
        where: { canMonitorTesting: true },
        select: { userId: true },
      },
    },
  });

  if (!building) return null;
  if (building.blockManagerId) return building.blockManagerId;
  if (building.blockManagementAssistantId) return building.blockManagementAssistantId;
  return building.assignments[0]?.userId ?? null;
}

export function buildingWhereForUser(
  organizationId: string,
  accessibleIds: string[] | "all"
) {
  if (accessibleIds === "all") {
    return { organizationId };
  }
  return { organizationId, id: { in: accessibleIds } };
}
