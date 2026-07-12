/** Shared types and policy helpers for Pharos HR. */

export type AbsenceType =
  | "sickness"
  | "duvet_day"
  | "unpaid_leave"
  | "parental_leave"
  | "annual_leave"
  | "toil"
  | "bank_holiday";

export type AbsenceStatus =
  | "pending"
  | "approved"
  | "rejected"
  | "cancelled"
  | "cancellation_pending";

export type UserRole =
  | "employee"
  | "manager"
  | "senior_manager"
  | "payroll"
  | "hr_admin"
  | "org_admin";

export type Gender =
  | "female"
  | "male"
  | "non_binary"
  | "prefer_not_to_say"
  | "other";

export type WorkingPatternType =
  | "monday_friday"
  | "compressed_week"
  | "hourly"
  | "custom";

export const ABSENCE_TYPE_LABELS: Record<AbsenceType, string> = {
  sickness: "Sickness",
  duvet_day: "Duvet day",
  unpaid_leave: "Unpaid leave",
  parental_leave: "Parental leave",
  annual_leave: "Annual leave",
  toil: "TOIL",
  bank_holiday: "Bank holiday",
};

/**
 * Default Xero leave-type / earnings-rate names for CSV exports.
 * Must match the text configured in the tenant's Xero Payroll settings
 * (or UpSheets mapping). Adjust here or later via org settings.
 */
export const XERO_PAY_ITEM_LABELS = {
  overtime: "Overtime",
  toilTaken: "TOIL",
  toilAccrued: "TOIL Accrued",
  sickness: "Sick Leave",
  unpaidLeave: "Unpaid Leave",
  parentalLeave: "Parental Leave",
  annualLeave: "Annual Leave",
  duvetDay: "Annual Leave",
  bankHoliday: "Public Holiday",
} as const;

export type XeroPayItemKey = keyof typeof XERO_PAY_ITEM_LABELS;

export function xeroLeaveTypeForAbsence(type: AbsenceType): string {
  switch (type) {
    case "sickness":
      return XERO_PAY_ITEM_LABELS.sickness;
    case "unpaid_leave":
      return XERO_PAY_ITEM_LABELS.unpaidLeave;
    case "parental_leave":
      return XERO_PAY_ITEM_LABELS.parentalLeave;
    case "annual_leave":
      return XERO_PAY_ITEM_LABELS.annualLeave;
    case "duvet_day":
      return XERO_PAY_ITEM_LABELS.duvetDay;
    case "toil":
      return XERO_PAY_ITEM_LABELS.toilTaken;
    case "bank_holiday":
      return XERO_PAY_ITEM_LABELS.bankHoliday;
    default:
      return ABSENCE_TYPE_LABELS[type];
  }
}

/** Display duration for full-day or part-day (hours) absences. */
export function formatAbsenceDuration(
  days: number,
  hours?: number | null
): string {
  if (hours != null && hours > 0) {
    const dayFraction = Math.round(days * 100) / 100;
    return `${hours}h (${dayFraction} day${dayFraction === 1 ? "" : "s"})`;
  }
  return `${days} day${days === 1 ? "" : "s"}`;
}

/** Parse HH:mm or HH:mm:ss to decimal hours; null if invalid. */
export function parseTimeToHours(value: string): number | null {
  const match = /^(\d{1,2}):(\d{2})(?::\d{2})?$/.exec(value.trim());
  if (!match) return null;
  const hours = Number(match[1]);
  const minutes = Number(match[2]);
  if (
    !Number.isInteger(hours) ||
    !Number.isInteger(minutes) ||
    hours < 0 ||
    hours > 23 ||
    minutes < 0 ||
    minutes > 59
  ) {
    return null;
  }
  return hours + minutes / 60;
}

/** Normalise a time input value to HH:mm. */
export function normaliseTime(value: string): string | null {
  const hours = parseTimeToHours(value);
  if (hours == null) return null;
  const h = Math.floor(hours);
  const m = Math.round((hours - h) * 60);
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
}

/** Hours between two HH:mm times; null if invalid or end <= start. */
export function hoursBetweenTimes(
  startTime: string,
  endTime: string
): number | null {
  const start = parseTimeToHours(startTime);
  const end = parseTimeToHours(endTime);
  if (start == null || end == null || end <= start) return null;
  return Math.round((end - start) * 100) / 100;
}

export function formatTimeRange(
  startTime: string,
  endTime: string
): string {
  return `${startTime}–${endTime}`;
}

export const TOIL_ENTRY_TYPE_LABELS: Record<"claim" | "booking" | "adjustment", string> = {
  claim: "Overtime claim",
  booking: "TOIL booking",
  adjustment: "Adjustment",
};

export const TOIL_OUTCOME_LABELS: Record<"paid" | "toil", string> = {
  paid: "Paid overtime",
  toil: "Credited to TOIL",
};

export const USER_ROLE_LABELS: Record<UserRole, string> = {
  employee: "Employee",
  manager: "Manager",
  senior_manager: "Senior manager",
  payroll: "Payroll",
  hr_admin: "HR admin",
  org_admin: "Organisation admin",
};

export const GENDER_LABELS: Record<Gender, string> = {
  female: "Female",
  male: "Male",
  non_binary: "Non-binary",
  prefer_not_to_say: "Prefer not to say",
  other: "Other",
};

/** Payroll group setup + assignment: payroll role or HR and above. */
export function canManagePayroll(role: UserRole): boolean {
  return role === "payroll" || roleAtLeast(role, "hr_admin");
}

export const WORKING_PATTERN_LABELS: Record<WorkingPatternType, string> = {
  monday_friday: "Monday to Friday",
  compressed_week: "Compressed week (extended hours + day off)",
  hourly: "Hourly / variable days",
  custom: "Custom working pattern",
};

export const WEEKDAY_LABELS = [
  "Sunday",
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
] as const;

/** Role hierarchy for permission checks (higher index = more privilege). */
export const ROLE_HIERARCHY: UserRole[] = [
  "employee",
  "manager",
  "senior_manager",
  "payroll",
  "hr_admin",
  "org_admin",
];

export function roleAtLeast(role: UserRole, minimum: UserRole): boolean {
  return ROLE_HIERARCHY.indexOf(role) >= ROLE_HIERARCHY.indexOf(minimum);
}

/** Department setup: HR and above. */
export function canManageDepartments(role: UserRole): boolean {
  return roleAtLeast(role, "hr_admin");
}

/**
 * Edit organogram hierarchy (manager reporting lines).
 * Senior managers and HR/org admins — not payroll-only.
 */
export function canEditOrganogram(role: UserRole): boolean {
  return role === "senior_manager" || roleAtLeast(role, "hr_admin");
}

export interface OrganisationBranding {
  legalName: string;
  tradingAs: string | null;
  brandName: string;
  primaryColor: string;
  accentColor: string;
  logoUrl: string | null;
  leaveYearStartMonth: number;
  leaveYearStartDay: number;
}

export interface WorkingPatternInput {
  type: WorkingPatternType;
  /** Length 7, index 0=Sunday … 6=Saturday */
  workDays: boolean[];
  compressedDayOff?: number | null;
  hoursPerDay?: number | null;
  hoursPerWeek?: number | null;
  notes?: string | null;
}

/** Statuses that block overlapping new absence requests. */
export const BLOCKING_ABSENCE_STATUSES: AbsenceStatus[] = [
  "pending",
  "approved",
  "cancellation_pending",
];

export interface BankHoliday {
  date: string; // YYYY-MM-DD
  name: string;
}

/** England & Wales bank holidays (extend as needed). */
export const UK_BANK_HOLIDAYS: BankHoliday[] = [
  { date: "2025-01-01", name: "New Year’s Day" },
  { date: "2025-04-18", name: "Good Friday" },
  { date: "2025-04-21", name: "Easter Monday" },
  { date: "2025-05-05", name: "Early May bank holiday" },
  { date: "2025-05-26", name: "Spring bank holiday" },
  { date: "2025-08-25", name: "Summer bank holiday" },
  { date: "2025-12-25", name: "Christmas Day" },
  { date: "2025-12-26", name: "Boxing Day" },
  { date: "2026-01-01", name: "New Year’s Day" },
  { date: "2026-04-03", name: "Good Friday" },
  { date: "2026-04-06", name: "Easter Monday" },
  { date: "2026-05-04", name: "Early May bank holiday" },
  { date: "2026-05-25", name: "Spring bank holiday" },
  { date: "2026-08-31", name: "Summer bank holiday" },
  { date: "2026-12-25", name: "Christmas Day" },
  { date: "2026-12-28", name: "Boxing Day (substitute)" },
  { date: "2027-01-01", name: "New Year’s Day" },
  { date: "2027-03-26", name: "Good Friday" },
  { date: "2027-03-29", name: "Easter Monday" },
  { date: "2027-05-03", name: "Early May bank holiday" },
  { date: "2027-05-31", name: "Spring bank holiday" },
  { date: "2027-08-30", name: "Summer bank holiday" },
  { date: "2027-12-27", name: "Christmas Day (substitute)" },
  { date: "2027-12-28", name: "Boxing Day (substitute)" },
];

export function bankHolidaysInRange(start: Date, end: Date): BankHoliday[] {
  const from = toDateKey(start);
  const to = toDateKey(end);
  return UK_BANK_HOLIDAYS.filter((h) => h.date >= from && h.date < to);
}

export function toDateKey(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

/**
 * Pro-rata annual holiday entitlement for a leave year.
 */
export function calculateProRataHoliday(input: {
  fullTimeDays: number;
  fte: number;
  startDate: Date;
  leaveYearStart: Date;
  leaveYearEnd: Date;
  asOf?: Date;
}): number {
  const { fullTimeDays, fte, startDate, leaveYearStart, leaveYearEnd } = input;
  const asOf = input.asOf ?? startDate;

  const yearMs = leaveYearEnd.getTime() - leaveYearStart.getTime();
  if (yearMs <= 0 || fte <= 0 || fullTimeDays <= 0) return 0;

  const effectiveStart =
    startDate > leaveYearStart ? startDate : leaveYearStart;
  if (effectiveStart >= leaveYearEnd) return 0;

  const remainingMs = leaveYearEnd.getTime() - effectiveStart.getTime();
  const fractionOfYear = Math.min(1, Math.max(0, remainingMs / yearMs));

  if (asOf < startDate) return 0;

  const raw = fullTimeDays * fte * fractionOfYear;
  return Math.round(raw * 2) / 2;
}

export function getLeaveYearBounds(
  leaveYearStartMonth: number,
  leaveYearStartDay: number,
  reference: Date = new Date()
): { start: Date; end: Date } {
  const y = reference.getFullYear();
  let start = new Date(y, leaveYearStartMonth - 1, leaveYearStartDay);
  if (reference < start) {
    start = new Date(y - 1, leaveYearStartMonth - 1, leaveYearStartDay);
  }
  const end = new Date(
    start.getFullYear() + 1,
    leaveYearStartMonth - 1,
    leaveYearStartDay
  );
  return { start, end };
}

export function parseLocalDate(isoDate: string): Date | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(isoDate.trim());
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const date = new Date(year, month - 1, day);
  if (
    date.getFullYear() !== year ||
    date.getMonth() !== month - 1 ||
    date.getDate() !== day
  ) {
    return null;
  }
  return date;
}

export function parseWorkDaysMask(mask: string | null | undefined): boolean[] {
  const parts = (mask ?? "1,1,1,1,1,0,0").split(",").map((p) => p.trim() === "1");
  while (parts.length < 7) parts.push(false);
  return parts.slice(0, 7);
}

export function formatWorkDaysMask(days: boolean[]): string {
  const padded = [...days];
  while (padded.length < 7) padded.push(false);
  return padded
    .slice(0, 7)
    .map((d) => (d ? "1" : "0"))
    .join(",");
}

export function defaultWorkDaysForPattern(
  type: WorkingPatternType,
  compressedDayOff: number | null = 5
): boolean[] {
  if (type === "monday_friday") {
    return [false, true, true, true, true, true, false];
  }
  if (type === "compressed_week") {
    const off = compressedDayOff ?? 5;
    return [0, 1, 2, 3, 4, 5, 6].map((d) => d !== 0 && d !== 6 && d !== off);
  }
  // hourly + custom default Mon–Fri
  return [false, true, true, true, true, true, false];
}

/**
 * Count inclusive working days between two dates.
 * Optional excludeDateKeys (YYYY-MM-DD) skips bank holidays etc.
 */
export function countWorkingDays(
  start: Date,
  end: Date,
  workDays: boolean[] = [false, true, true, true, true, true, false],
  excludeDateKeys: string[] = []
): number {
  const excluded = new Set(excludeDateKeys);
  const from = new Date(start.getFullYear(), start.getMonth(), start.getDate());
  const to = new Date(end.getFullYear(), end.getMonth(), end.getDate());
  if (from > to) return 0;

  let count = 0;
  const cursor = new Date(from);
  while (cursor <= to) {
    const key = toDateKey(cursor);
    if (workDays[cursor.getDay()] && !excluded.has(key)) count += 1;
    cursor.setDate(cursor.getDate() + 1);
  }
  return count;
}

export function datesOverlap(
  aStart: Date,
  aEnd: Date,
  bStart: Date,
  bEnd: Date
): boolean {
  const as = new Date(aStart.getFullYear(), aStart.getMonth(), aStart.getDate()).getTime();
  const ae = new Date(aEnd.getFullYear(), aEnd.getMonth(), aEnd.getDate()).getTime();
  const bs = new Date(bStart.getFullYear(), bStart.getMonth(), bStart.getDate()).getTime();
  const be = new Date(bEnd.getFullYear(), bEnd.getMonth(), bEnd.getDate()).getTime();
  return as <= be && bs <= ae;
}

export function describeWorkingPattern(input: {
  type: WorkingPatternType;
  workDaysMask: string;
  compressedDayOff: number | null;
  hoursPerDay: number | null;
  hoursPerWeek: number | null;
  notes?: string | null;
}): string {
  const days = parseWorkDaysMask(input.workDaysMask);
  const dayNames = days
    .map((on, i) => (on ? WEEKDAY_LABELS[i] : null))
    .filter(Boolean)
    .join(", ");
  const week = input.hoursPerWeek ? ` · ${input.hoursPerWeek}h/week` : "";

  if (input.type === "monday_friday") {
    const hours = input.hoursPerDay ? ` · ${input.hoursPerDay}h/day` : "";
    return `Monday–Friday${hours}${week}`;
  }
  if (input.type === "compressed_week") {
    const off =
      input.compressedDayOff != null
        ? WEEKDAY_LABELS[input.compressedDayOff]
        : "one weekday";
    const hours = input.hoursPerDay ? ` · ${input.hoursPerDay}h on work days` : "";
    return `Compressed week (off ${off})${hours}${week}`;
  }
  if (input.type === "custom") {
    const hours = input.hoursPerDay ? ` · ${input.hoursPerDay}h/day` : "";
    return `Custom (${dayNames || "no days"})${hours}${week}`;
  }
  return `Hourly (${dayNames || "no usual days"})${week}`;
}
