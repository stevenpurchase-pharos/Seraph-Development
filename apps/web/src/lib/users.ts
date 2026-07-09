import type { Prisma } from "@prisma/client";
import type { UserRole } from "@pharos/shared";
import { defaultResponsibilitiesForRole } from "./building-access";

export const ASSIGNABLE_ROLES: UserRole[] = [
  "block_manager",
  "block_management_assistant",
  "inspector",
  "line_manager",
  "senior_staff",
  "onsite_staff",
  "third_party",
  "admin",
];

export function roleNeedsBuilding(role: UserRole) {
  return role === "block_manager" || role === "block_management_assistant";
}

export function roleNeedsBuildingAssignments(role: UserRole) {
  return (
    role === "inspector" ||
    role === "third_party" ||
    role === "onsite_staff"
  );
}

export async function clearUserBuildingAssignments(
  tx: Prisma.TransactionClient,
  userId: string
) {
  await tx.building.updateMany({
    where: { blockManagerId: userId },
    data: { blockManagerId: null },
  });
  await tx.building.updateMany({
    where: { blockManagementAssistantId: userId },
    data: { blockManagementAssistantId: null },
  });
  await tx.buildingAssignment.deleteMany({
    where: { userId },
  });
}

export async function syncBuildingAssignment(
  tx: Prisma.TransactionClient,
  userId: string,
  buildingId: string,
  role: UserRole,
  options?: { jobTitle?: string | null }
) {
  const defaults = defaultResponsibilitiesForRole(role);
  await tx.buildingAssignment.upsert({
    where: { userId_buildingId: { userId, buildingId } },
    create: {
      userId,
      buildingId,
      canPerformTesting: defaults.canPerformTesting,
      canMonitorTesting: defaults.canMonitorTesting,
      jobTitle: options?.jobTitle ?? null,
    },
    update: {
      canPerformTesting: defaults.canPerformTesting,
      canMonitorTesting: defaults.canMonitorTesting,
      ...(options?.jobTitle !== undefined ? { jobTitle: options.jobTitle } : {}),
    },
  });
}

export async function assignUserToBuilding(
  tx: Prisma.TransactionClient,
  userId: string,
  role: UserRole,
  buildingId: string,
  options?: { jobTitle?: string | null }
) {
  if (role === "block_manager") {
    await tx.building.update({
      where: { id: buildingId },
      data: { blockManagerId: userId },
    });
  } else if (role === "block_management_assistant") {
    await tx.building.update({
      where: { id: buildingId },
      data: { blockManagementAssistantId: userId },
    });
  }

  await syncBuildingAssignment(tx, userId, buildingId, role, options);
}

export async function assignUserToBuildings(
  tx: Prisma.TransactionClient,
  userId: string,
  role: UserRole,
  buildingIds: string[],
  options?: { jobTitle?: string | null }
) {
  for (const buildingId of buildingIds) {
    await syncBuildingAssignment(tx, userId, buildingId, role, options);
  }
}

export const userListSelect = {
  id: true,
  email: true,
  name: true,
  role: true,
  jobTitle: true,
  lineManagerId: true,
  archivedAt: true,
  createdAt: true,
  managedBuildings: { select: { id: true, name: true } },
  assistedBuildings: { select: { id: true, name: true } },
  buildingAssignments: {
    select: {
      buildingId: true,
      canPerformTesting: true,
      canMonitorTesting: true,
      jobTitle: true,
      building: { select: { id: true, name: true } },
    },
  },
  _count: { select: { inspections: true } },
} as const;
