import { prisma } from "./db";
import {
  bankHolidaysInRange,
  getLeaveYearBounds,
  parseLocalDate,
  parseWorkDaysMask,
  toDateKey,
  UK_BANK_HOLIDAYS,
} from "@pharos-hr/shared";

function startOfLocalDay(date: Date): Date {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate());
}

/**
 * Bank holiday dates that should be excluded from working-day counts
 * for this employee (does not work BHs, and manager has not overridden).
 */
export async function getExcludedBankHolidayKeys(
  userId: string
): Promise<string[]> {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    include: { bankHolidayOverrides: true },
  });
  if (!user || user.worksBankHolidays) return [];

  const overrideKeys = new Set(
    user.bankHolidayOverrides.map((o) => toDateKey(o.holidayDate))
  );

  return UK_BANK_HOLIDAYS.map((h) => h.date).filter(
    (key) => !overrideKeys.has(key)
  );
}

/**
 * Sync auto bank-holiday deductions for an employee who does not work BHs.
 */
export async function syncBankHolidayDeductions(userId: string): Promise<void> {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    include: {
      organization: true,
      bankHolidayOverrides: true,
    },
  });
  if (!user || !user.isEmployee) return;

  if (user.worksBankHolidays) {
    await prisma.absenceRequest.updateMany({
      where: {
        employeeId: userId,
        type: "bank_holiday",
        status: { in: ["approved", "pending"] },
        decisionNote: "Auto-deducted bank holiday",
      },
      data: {
        status: "cancelled",
        decisionNote: "Cancelled — employee works bank holidays",
        decidedAt: new Date(),
      },
    });
    return;
  }

  const bounds = getLeaveYearBounds(
    user.organization.leaveYearStartMonth,
    user.organization.leaveYearStartDay
  );
  const holidays = bankHolidaysInRange(bounds.start, bounds.end);
  const workDays = parseWorkDaysMask(user.workDaysMask);
  const overrideKeys = new Set(
    user.bankHolidayOverrides.map((o) => toDateKey(o.holidayDate))
  );

  const existing = await prisma.absenceRequest.findMany({
    where: {
      employeeId: userId,
      type: "bank_holiday",
      startDate: { gte: bounds.start, lt: bounds.end },
    },
  });
  const existingByKey = new Map(
    existing.map((a) => [toDateKey(a.startDate), a])
  );

  for (const holiday of holidays) {
    const date = parseLocalDate(holiday.date);
    if (!date) continue;
    if (!workDays[date.getDay()]) continue;
    if (overrideKeys.has(holiday.date)) {
      const row = existingByKey.get(holiday.date);
      if (row && (row.status === "approved" || row.status === "pending")) {
        await prisma.absenceRequest.update({
          where: { id: row.id },
          data: {
            status: "cancelled",
            decisionNote: "Removed — employee worked this bank holiday",
            decidedAt: new Date(),
          },
        });
      }
      continue;
    }

    const existingRow = existingByKey.get(holiday.date);
    if (existingRow) {
      if (existingRow.status === "cancelled") {
        await prisma.absenceRequest.update({
          where: { id: existingRow.id },
          data: {
            status: "approved",
            days: 1,
            reason: holiday.name,
            decisionNote: "Auto-deducted bank holiday",
            decidedAt: new Date(),
          },
        });
      }
      continue;
    }

    await prisma.absenceRequest.create({
      data: {
        organizationId: user.organizationId,
        employeeId: userId,
        type: "bank_holiday",
        status: "approved",
        startDate: startOfLocalDay(date),
        endDate: startOfLocalDay(date),
        days: 1,
        reason: holiday.name,
        decisionNote: "Auto-deducted bank holiday",
        decidedAt: new Date(),
      },
    });
  }
}
