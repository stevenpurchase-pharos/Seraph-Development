import { prisma } from "./db";
import { roundHours } from "./toil";
import {
  ABSENCE_TYPE_LABELS,
  XERO_PAY_ITEM_LABELS,
  parseLocalDate,
  toDateKey,
  xeroLeaveTypeForAbsence,
  type AbsenceType,
} from "@pharos-hr/shared";

const PAYROLL_ABSENCE_STATUSES = ["approved", "cancellation_pending"] as const;

export type PayrollMonthBounds = {
  month: string;
  start: Date;
  end: Date;
  endInclusive: Date;
};

export type PayrollLineKind =
  | "overtime_paid"
  | "toil_accrued"
  | "absence";

export type PayrollLineItem = {
  kind: PayrollLineKind;
  employeeId: string;
  employeeName: string;
  employeeEmail: string;
  date: string;
  endDate: string;
  hours: number;
  days: number;
  xeroType: string;
  category:
    | "overtime"
    | "toilAccrued"
    | "toilTaken"
    | "sickness"
    | "unpaidLeave"
    | "parentalLeave"
    | "annualLeave"
    | "duvetDay"
    | "bankHoliday";
  description: string;
  sourceId: string;
};

export type PayrollEmployeeRow = {
  employeeId: string;
  name: string;
  email: string;
  payrollGroupId: string | null;
  payrollGroupName: string | null;
  overtimeHours: number;
  toilAccruedHours: number;
  toilTakenHours: number;
  sicknessHours: number;
  unpaidLeaveHours: number;
  parentalLeaveHours: number;
  annualLeaveHours: number;
  duvetDayHours: number;
  bankHolidayHours: number;
  hasItems: boolean;
  lines: PayrollLineItem[];
};

export type PayrollRun = {
  month: string;
  start: Date;
  endInclusive: Date;
  lastPayrollAt: Date | null;
  employees: PayrollEmployeeRow[];
  lines: PayrollLineItem[];
  totals: {
    employeesWithItems: number;
    overtimeHours: number;
    toilAccruedHours: number;
    toilTakenHours: number;
    sicknessHours: number;
    unpaidLeaveHours: number;
    parentalLeaveHours: number;
    annualLeaveHours: number;
    duvetDayHours: number;
    bankHolidayHours: number;
  };
};

/** Parse YYYY-MM into local month bounds (start 00:00, endInclusive end of last day). */
export function parsePayrollMonth(month: string): PayrollMonthBounds | null {
  const match = /^(\d{4})-(\d{2})$/.exec(month.trim());
  if (!match) return null;
  const year = Number(match[1]);
  const monthIndex = Number(match[2]) - 1;
  if (monthIndex < 0 || monthIndex > 11) return null;
  const start = new Date(year, monthIndex, 1);
  const end = new Date(year, monthIndex + 1, 1);
  const endInclusive = new Date(year, monthIndex + 1, 0, 23, 59, 59, 999);
  return {
    month: `${match[1]}-${match[2]}`,
    start,
    end,
    endInclusive,
  };
}

function absenceCategory(
  type: AbsenceType
): PayrollLineItem["category"] {
  switch (type) {
    case "sickness":
      return "sickness";
    case "unpaid_leave":
      return "unpaidLeave";
    case "parental_leave":
      return "parentalLeave";
    case "annual_leave":
      return "annualLeave";
    case "duvet_day":
      return "duvetDay";
    case "toil":
      return "toilTaken";
    case "bank_holiday":
      return "bankHoliday";
    default:
      return "annualLeave";
  }
}

function emptyTotals() {
  return {
    overtimeHours: 0,
    toilAccruedHours: 0,
    toilTakenHours: 0,
    sicknessHours: 0,
    unpaidLeaveHours: 0,
    parentalLeaveHours: 0,
    annualLeaveHours: 0,
    duvetDayHours: 0,
    bankHolidayHours: 0,
  };
}

function addCategoryHours(
  row: {
    overtimeHours: number;
    toilAccruedHours: number;
    toilTakenHours: number;
    sicknessHours: number;
    unpaidLeaveHours: number;
    parentalLeaveHours: number;
    annualLeaveHours: number;
    duvetDayHours: number;
    bankHolidayHours: number;
  },
  category: PayrollLineItem["category"],
  hours: number
) {
  switch (category) {
    case "overtime":
      row.overtimeHours = roundHours(row.overtimeHours + hours);
      break;
    case "toilAccrued":
      row.toilAccruedHours = roundHours(row.toilAccruedHours + hours);
      break;
    case "toilTaken":
      row.toilTakenHours = roundHours(row.toilTakenHours + hours);
      break;
    case "sickness":
      row.sicknessHours = roundHours(row.sicknessHours + hours);
      break;
    case "unpaidLeave":
      row.unpaidLeaveHours = roundHours(row.unpaidLeaveHours + hours);
      break;
    case "parentalLeave":
      row.parentalLeaveHours = roundHours(row.parentalLeaveHours + hours);
      break;
    case "annualLeave":
      row.annualLeaveHours = roundHours(row.annualLeaveHours + hours);
      break;
    case "duvetDay":
      row.duvetDayHours = roundHours(row.duvetDayHours + hours);
      break;
    case "bankHoliday":
      row.bankHolidayHours = roundHours(row.bankHolidayHours + hours);
      break;
  }
}

export async function buildPayrollRun(
  organizationId: string,
  month: string,
  payrollGroupId?: string | null
): Promise<PayrollRun | null> {
  const bounds = parsePayrollMonth(month);
  if (!bounds) return null;

  const org = await prisma.organization.findUnique({
    where: { id: organizationId },
    select: { lastPayrollAt: true },
  });
  if (!org) return null;

  const employees = await prisma.user.findMany({
    where: {
      organizationId,
      archivedAt: null,
      isEmployee: true,
      ...(payrollGroupId ? { payrollGroupId } : {}),
    },
    select: {
      id: true,
      name: true,
      email: true,
      hoursPerDay: true,
      payrollGroupId: true,
      payrollGroup: { select: { name: true } },
    },
    orderBy: { name: "asc" },
  });

  const employeeIds = employees.map((e) => e.id);
  const hoursPerDayById = new Map(
    employees.map((e) => [
      e.id,
      e.hoursPerDay && e.hoursPerDay > 0 ? e.hoursPerDay : 7.5,
    ])
  );

  const absences =
    employeeIds.length === 0
      ? []
      : await prisma.absenceRequest.findMany({
          where: {
            organizationId,
            employeeId: { in: employeeIds },
            status: { in: [...PAYROLL_ABSENCE_STATUSES] },
            startDate: { lte: bounds.endInclusive },
            endDate: { gte: bounds.start },
          },
          select: {
            id: true,
            employeeId: true,
            type: true,
            startDate: true,
            endDate: true,
            days: true,
            hours: true,
            reason: true,
          },
          orderBy: [{ startDate: "asc" }, { createdAt: "asc" }],
        });

  const toilClaims =
    employeeIds.length === 0
      ? []
      : await prisma.toilEntry.findMany({
          where: {
            organizationId,
            employeeId: { in: employeeIds },
            entryType: "claim",
            status: "approved",
            outcome: { in: ["paid", "toil"] },
            workedAt: {
              gte: bounds.start,
              lte: bounds.endInclusive,
            },
          },
          select: {
            id: true,
            employeeId: true,
            hours: true,
            outcome: true,
            workedAt: true,
            note: true,
          },
          orderBy: { workedAt: "asc" },
        });

  const byEmployee = new Map<string, PayrollEmployeeRow>();
  for (const e of employees) {
    byEmployee.set(e.id, {
      employeeId: e.id,
      name: e.name,
      email: e.email,
      payrollGroupId: e.payrollGroupId,
      payrollGroupName: e.payrollGroup?.name ?? null,
      ...emptyTotals(),
      hasItems: false,
      lines: [],
    });
  }

  const allLines: PayrollLineItem[] = [];

  for (const claim of toilClaims) {
    const row = byEmployee.get(claim.employeeId);
    if (!row || !claim.workedAt || !claim.outcome) continue;
    const date = toDateKey(claim.workedAt);
    const hours = roundHours(claim.hours);
    const isPaid = claim.outcome === "paid";
    const line: PayrollLineItem = {
      kind: isPaid ? "overtime_paid" : "toil_accrued",
      employeeId: row.employeeId,
      employeeName: row.name,
      employeeEmail: row.email,
      date,
      endDate: date,
      hours,
      days: 0,
      xeroType: isPaid
        ? XERO_PAY_ITEM_LABELS.overtime
        : XERO_PAY_ITEM_LABELS.toilAccrued,
      category: isPaid ? "overtime" : "toilAccrued",
      description:
        claim.note?.trim() ||
        (isPaid ? "Paid overtime" : "TOIL accrued from overtime"),
      sourceId: claim.id,
    };
    row.lines.push(line);
    allLines.push(line);
    addCategoryHours(row, line.category, hours);
    row.hasItems = true;
  }

  for (const absence of absences) {
    const row = byEmployee.get(absence.employeeId);
    if (!row) continue;
    const type = absence.type as AbsenceType;
    const hoursPerDay = hoursPerDayById.get(absence.employeeId) ?? 7.5;
    const hours =
      absence.hours != null && absence.hours > 0
        ? roundHours(absence.hours)
        : roundHours(absence.days * hoursPerDay);
    const days = roundHours(absence.days);
    const startKey = toDateKey(absence.startDate);
    const endKey = toDateKey(absence.endDate);
    const category = absenceCategory(type);
    const line: PayrollLineItem = {
      kind: "absence",
      employeeId: row.employeeId,
      employeeName: row.name,
      employeeEmail: row.email,
      date: startKey,
      endDate: endKey,
      hours,
      days,
      xeroType: xeroLeaveTypeForAbsence(type),
      category,
      description:
        absence.reason?.trim() ||
        `${ABSENCE_TYPE_LABELS[type]}${days ? ` (${days} day${days === 1 ? "" : "s"})` : ""}`,
      sourceId: absence.id,
    };
    row.lines.push(line);
    allLines.push(line);
    addCategoryHours(row, category, hours);
    row.hasItems = true;
  }

  const employeeRows = [...byEmployee.values()].map((row) => ({
    ...row,
    lines: row.lines.sort((a, b) =>
      a.date === b.date
        ? a.xeroType.localeCompare(b.xeroType)
        : a.date.localeCompare(b.date)
    ),
  }));

  const totals = {
    employeesWithItems: employeeRows.filter((r) => r.hasItems).length,
    ...emptyTotals(),
  };
  for (const row of employeeRows) {
    totals.overtimeHours = roundHours(
      totals.overtimeHours + row.overtimeHours
    );
    totals.toilAccruedHours = roundHours(
      totals.toilAccruedHours + row.toilAccruedHours
    );
    totals.toilTakenHours = roundHours(
      totals.toilTakenHours + row.toilTakenHours
    );
    totals.sicknessHours = roundHours(
      totals.sicknessHours + row.sicknessHours
    );
    totals.unpaidLeaveHours = roundHours(
      totals.unpaidLeaveHours + row.unpaidLeaveHours
    );
    totals.parentalLeaveHours = roundHours(
      totals.parentalLeaveHours + row.parentalLeaveHours
    );
    totals.annualLeaveHours = roundHours(
      totals.annualLeaveHours + row.annualLeaveHours
    );
    totals.duvetDayHours = roundHours(
      totals.duvetDayHours + row.duvetDayHours
    );
    totals.bankHolidayHours = roundHours(
      totals.bankHolidayHours + row.bankHolidayHours
    );
  }

  return {
    month: bounds.month,
    start: bounds.start,
    endInclusive: bounds.endInclusive,
    lastPayrollAt: org.lastPayrollAt,
    employees: employeeRows,
    lines: allLines.sort((a, b) =>
      a.employeeName === b.employeeName
        ? a.date.localeCompare(b.date)
        : a.employeeName.localeCompare(b.employeeName)
    ),
    totals,
  };
}

export function monthEndFromPayrollMonth(month: string): Date | null {
  const bounds = parsePayrollMonth(month);
  if (!bounds) return null;
  return bounds.endInclusive;
}

/** Validate YYYY-MM without needing a full parse elsewhere. */
export function isValidPayrollMonth(month: string): boolean {
  return parsePayrollMonth(month) != null;
}

export function currentPayrollMonth(reference = new Date()): string {
  return `${reference.getFullYear()}-${String(reference.getMonth() + 1).padStart(2, "0")}`;
}

export function parseOptionalDateKey(value: string): Date | null {
  return parseLocalDate(value);
}
