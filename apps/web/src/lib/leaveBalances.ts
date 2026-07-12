import { prisma } from "./db";
import { getToilBalanceHours, roundHours } from "./toil";
import { getLeaveYearBounds } from "@pharos-hr/shared";

const ACTIVE_LEAVE_STATUSES = [
  "pending",
  "approved",
  "cancellation_pending",
] as const;

export type LeaveBalances = {
  holidayEntitlement: number;
  holidayUsed: number;
  holidayRemaining: number;
  duvetEnabled: boolean;
  duvetEntitlement: number;
  duvetUsed: number;
  duvetRemaining: number;
  toilHours: number;
  overtimeHoursSincePayroll: number;
  lastPayrollAt: Date | null;
  leaveYearStart: Date;
  leaveYearEnd: Date;
};

export async function getLeaveBalances(employeeId: string): Promise<LeaveBalances | null> {
  const user = await prisma.user.findUnique({
    where: { id: employeeId },
    include: {
      organization: true,
      contract: true,
    },
  });
  if (!user?.isEmployee) return null;

  const org = user.organization;
  const leaveBounds = getLeaveYearBounds(
    org.leaveYearStartMonth,
    org.leaveYearStartDay
  );

  const holidayEntitlement =
    user.contract?.proRataHolidayDays ??
    Math.round(org.defaultFullTimeDays * user.fte * 2) / 2;

  const absences = await prisma.absenceRequest.findMany({
    where: {
      employeeId,
      status: { in: [...ACTIVE_LEAVE_STATUSES] },
      startDate: { lte: leaveBounds.end },
      endDate: { gte: leaveBounds.start },
      type: { in: ["annual_leave", "bank_holiday", "duvet_day"] },
    },
    select: { type: true, days: true },
  });

  const holidayUsed = roundHours(
    absences
      .filter((a) => a.type === "annual_leave" || a.type === "bank_holiday")
      .reduce((sum, a) => sum + a.days, 0)
  );
  const duvetUsed = roundHours(
    absences
      .filter((a) => a.type === "duvet_day")
      .reduce((sum, a) => sum + a.days, 0)
  );

  const duvetEntitlement = org.duvetDaysEnabled ? org.duvetDaysPerYear : 0;
  const toilHours = roundHours(await getToilBalanceHours(employeeId));

  const overtimeWhere = {
    employeeId,
    entryType: "claim" as const,
    status: "approved" as const,
    outcome: "paid" as const,
    ...(org.lastPayrollAt
      ? {
          OR: [
            { decidedAt: { gt: org.lastPayrollAt } },
            {
              decidedAt: null,
              workedAt: { gt: org.lastPayrollAt },
            },
          ],
        }
      : {}),
  };

  const overtimeEntries = await prisma.toilEntry.findMany({
    where: overtimeWhere,
    select: { hours: true },
  });
  const overtimeHoursSincePayroll = roundHours(
    overtimeEntries.reduce((sum, e) => sum + e.hours, 0)
  );

  return {
    holidayEntitlement,
    holidayUsed,
    holidayRemaining: roundHours(holidayEntitlement - holidayUsed),
    duvetEnabled: org.duvetDaysEnabled,
    duvetEntitlement,
    duvetUsed,
    duvetRemaining: roundHours(duvetEntitlement - duvetUsed),
    toilHours,
    overtimeHoursSincePayroll,
    lastPayrollAt: org.lastPayrollAt,
    leaveYearStart: leaveBounds.start,
    leaveYearEnd: leaveBounds.end,
  };
}
