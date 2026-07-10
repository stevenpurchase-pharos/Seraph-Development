/** Shared types and policy helpers for Pharos HR. */

export type AbsenceType =
  | "sickness"
  | "duvet_day"
  | "unpaid_leave"
  | "parental_leave"
  | "annual_leave"
  | "toil";

export type AbsenceStatus = "pending" | "approved" | "rejected" | "cancelled";

export type UserRole =
  | "employee"
  | "manager"
  | "senior_manager"
  | "hr_admin"
  | "org_admin";

export const ABSENCE_TYPE_LABELS: Record<AbsenceType, string> = {
  sickness: "Sickness",
  duvet_day: "Duvet day",
  unpaid_leave: "Unpaid leave",
  parental_leave: "Parental leave",
  annual_leave: "Annual leave",
  toil: "TOIL",
};

export const USER_ROLE_LABELS: Record<UserRole, string> = {
  employee: "Employee",
  manager: "Manager",
  senior_manager: "Senior manager",
  hr_admin: "HR admin",
  org_admin: "Organisation admin",
};

/** Role hierarchy for permission checks (higher index = more privilege). */
export const ROLE_HIERARCHY: UserRole[] = [
  "employee",
  "manager",
  "senior_manager",
  "hr_admin",
  "org_admin",
];

export function roleAtLeast(role: UserRole, minimum: UserRole): boolean {
  return ROLE_HIERARCHY.indexOf(role) >= ROLE_HIERARCHY.indexOf(minimum);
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

/**
 * Pro-rata annual holiday entitlement for a leave year.
 * fullTimeDays = contractual full-time entitlement (e.g. 28).
 * fte = fraction of full time (1 = full time, 0.5 = half).
 * If startDate falls mid leave-year, entitlement is scaled by remaining days.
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

  // Ignore asOf for entitlement calculation except ensuring employment has started
  if (asOf < startDate) return 0;

  const raw = fullTimeDays * fte * fractionOfYear;
  return Math.round(raw * 2) / 2; // nearest half-day
}

/** Current leave year window for an org given leave-year start month/day. */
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
