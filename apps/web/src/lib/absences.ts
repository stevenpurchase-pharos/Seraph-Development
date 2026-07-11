import { prisma } from "./db";
import {
  BLOCKING_ABSENCE_STATUSES,
  datesOverlap,
  type AbsenceStatus,
} from "@pharos-hr/shared";

export async function findOverlappingAbsence(input: {
  employeeId: string;
  organizationId: string;
  startDate: Date;
  endDate: Date;
  excludeId?: string;
}) {
  const candidates = await prisma.absenceRequest.findMany({
    where: {
      employeeId: input.employeeId,
      organizationId: input.organizationId,
      status: { in: BLOCKING_ABSENCE_STATUSES as AbsenceStatus[] },
      // Auto bank holidays don't block other leave; they're excluded from day counts
      NOT: { type: "bank_holiday" },
      ...(input.excludeId ? { id: { not: input.excludeId } } : {}),
    },
  });

  return (
    candidates.find((a) =>
      datesOverlap(input.startDate, input.endDate, a.startDate, a.endDate)
    ) ?? null
  );
}
