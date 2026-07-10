/** Shared types and policy helpers for Pharos HR. */

export type AbsenceType =
  | "sickness"
  | "duvet_day"
  | "unpaid_leave"
  | "parental_leave"
  | "annual_leave"
  | "toil";

export type UserRole =
  | "employee"
  | "manager"
  | "senior_manager"
  | "hr_admin"
  | "org_admin";

export interface Organisation {
  id: string;
  name: string;
}

export interface Site {
  id: string;
  organisationId: string;
  name: string;
  latitude: number;
  longitude: number;
  radiusMetres: number;
}
