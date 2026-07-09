import {
  calculateNextDueDate,
  detectJurisdictionFromAddress,
  getJurisdictionConfig,
  type BuildingAddress,
  type Jurisdiction,
} from "@pharos/shared";
import { prisma } from "./db";
import { getMonitorUserIdForBuilding } from "./building-access";
import type { Jurisdiction as PrismaJurisdiction } from "@prisma/client";

export interface BuildingComplianceSummary {
  buildingId: string;
  buildingName: string;
  totalDoors: number;
  passed: number;
  failed: number;
  advisory: number;
  neverInspected: number;
  compliant: number;
  due: number;
  overdue: number;
  outOfCompliance: number;
  blockManagerName: string | null;
  blockManagementAssistantName: string | null;
}

type DoorWithInspection = {
  inspections: { completedAt: Date | null; outcome: string | null }[];
  building: { jurisdiction: string };
};

function computeDoorStats(doors: DoorWithInspection[], now = new Date()) {
  let passed = 0;
  let failed = 0;
  let advisory = 0;
  let neverInspected = 0;
  let compliant = 0;
  let due = 0;
  let overdue = 0;
  let outOfCompliance = 0;

  for (const door of doors) {
    const last = door.inspections[0];
    let isOutOfCompliance = false;

    if (!last?.completedAt) {
      neverInspected++;
      overdue++;
      outOfCompliance++;
      continue;
    }

    if (last.outcome === "pass") passed++;
    else if (last.outcome === "fail") {
      failed++;
      isOutOfCompliance = true;
    } else if (last.outcome === "advisory") advisory++;

    const nextDue = calculateNextDueDate(
      last.completedAt,
      door.building.jurisdiction as Jurisdiction
    );
    const daysUntil = Math.ceil(
      (nextDue.getTime() - now.getTime()) / 86400000
    );
    if (daysUntil < 0) {
      overdue++;
      isOutOfCompliance = true;
    } else if (daysUntil <= 14) {
      due++;
      isOutOfCompliance = true;
    } else {
      compliant++;
    }

    if (isOutOfCompliance) outOfCompliance++;
  }

  return {
    totalDoors: doors.length,
    passed,
    failed,
    advisory,
    neverInspected,
    compliant,
    due,
    overdue,
    outOfCompliance,
  };
}

export function toPrismaJurisdiction(j: Jurisdiction): PrismaJurisdiction {
  return j as PrismaJurisdiction;
}

export function resolveJurisdiction(
  address: BuildingAddress,
  override?: Jurisdiction
): Jurisdiction {
  if (override) return override;
  return detectJurisdictionFromAddress(address);
}

export async function scheduleReminder(
  fireDoorId: string,
  lastInspectionAt: Date,
  jurisdiction: Jurisdiction
) {
  const config = getJurisdictionConfig(jurisdiction);
  const dueAt = calculateNextDueDate(lastInspectionAt, jurisdiction);
  const remindAt = new Date(dueAt);
  remindAt.setDate(remindAt.getDate() - config.reminderLeadDays);

  const door = await prisma.fireDoor.findUnique({
    where: { id: fireDoorId },
    select: { buildingId: true },
  });
  const assignedToUserId = door
    ? await getMonitorUserIdForBuilding(door.buildingId)
    : null;

  await prisma.reminder.create({
    data: {
      fireDoorId,
      dueAt,
      remindAt,
      assignedToUserId,
    },
  });

  return dueAt;
}

export async function getDueReminders(
  organizationId: string,
  buildingIds?: string[]
) {
  const now = new Date();
  return prisma.reminder.findMany({
    where: {
      status: "pending",
      remindAt: { lte: now },
      fireDoor: {
        building: {
          organizationId,
          ...(buildingIds?.length ? { id: { in: buildingIds } } : {}),
        },
      },
    },
    include: {
      fireDoor: {
        include: { building: true },
      },
    },
    orderBy: { dueAt: "asc" },
  });
}

export async function getBuildingComplianceSummary(
  buildingId: string,
  organizationId: string
): Promise<BuildingComplianceSummary | null> {
  const building = await prisma.building.findFirst({
    where: { id: buildingId, organizationId },
    include: {
      blockManager: { select: { name: true } },
      blockManagementAssistant: { select: { name: true } },
      fireDoors: {
        include: {
          inspections: {
            orderBy: { completedAt: "desc" },
            take: 1,
          },
          building: true,
        },
      },
    },
  });

  if (!building) return null;

  const stats = computeDoorStats(building.fireDoors);

  return {
    buildingId: building.id,
    buildingName: building.name,
    ...stats,
    blockManagerName: building.blockManager?.name ?? null,
    blockManagementAssistantName: building.blockManagementAssistant?.name ?? null,
  };
}

export async function getBuildingSummaries(
  organizationId: string,
  buildingIds?: string[]
): Promise<BuildingComplianceSummary[]> {
  const buildings = await prisma.building.findMany({
    where: {
      organizationId,
      ...(buildingIds?.length ? { id: { in: buildingIds } } : {}),
    },
    include: {
      blockManager: { select: { name: true } },
      blockManagementAssistant: { select: { name: true } },
      fireDoors: {
        include: {
          inspections: {
            orderBy: { completedAt: "desc" },
            take: 1,
          },
          building: true,
        },
      },
    },
    orderBy: { name: "asc" },
  });

  return buildings.map((building) => {
    const stats = computeDoorStats(building.fireDoors);
    return {
      buildingId: building.id,
      buildingName: building.name,
      ...stats,
      blockManagerName: building.blockManager?.name ?? null,
      blockManagementAssistantName: building.blockManagementAssistant?.name ?? null,
    };
  });
}

export async function getDashboardStats(
  organizationId: string,
  buildingIds?: string[]
) {
  const buildingSummaries = await getBuildingSummaries(
    organizationId,
    buildingIds
  );

  const totals = buildingSummaries.reduce(
    (acc, b) => ({
      totalDoors: acc.totalDoors + b.totalDoors,
      passed: acc.passed + b.passed,
      failed: acc.failed + b.failed,
      advisory: acc.advisory + b.advisory,
      neverInspected: acc.neverInspected + b.neverInspected,
      compliant: acc.compliant + b.compliant,
      due: acc.due + b.due,
      overdue: acc.overdue + b.overdue,
      outOfCompliance: acc.outOfCompliance + b.outOfCompliance,
    }),
    {
      totalDoors: 0,
      passed: 0,
      failed: 0,
      advisory: 0,
      neverInspected: 0,
      compliant: 0,
      due: 0,
      overdue: 0,
      outOfCompliance: 0,
    }
  );

  const recentInspections = await prisma.inspection.findMany({
    where: {
      fireDoor: {
        building: {
          organizationId,
          ...(buildingIds?.length ? { id: { in: buildingIds } } : {}),
        },
      },
    },
    include: {
      fireDoor: { include: { building: true } },
      inspector: true,
    },
    orderBy: { completedAt: "desc" },
    take: 10,
  });

  return {
    ...totals,
    buildingSummaries,
    recentInspections,
  };
}
