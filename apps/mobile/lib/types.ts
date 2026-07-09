import type { UserRole } from "@pharos/shared";

export interface SessionUser {
  id: string;
  email: string;
  name: string;
  role: UserRole;
  organizationId: string;
}

export interface DoorRecord {
  id: string;
  doorRef: string;
  locationDescription: string;
  identificationMethod: string;
  qrCode?: string;
  rfidTag?: string;
  building: {
    id: string;
    name: string;
    jurisdiction: string;
    addressLine1: string;
    city: string;
    postcode: string;
  };
}

export interface InspectionPhoto {
  data: string;
  caption?: string;
  latitude?: number;
  longitude?: number;
  takenAt: string;
}

export interface CheckResultInput {
  itemId: string;
  result: "pass" | "fail" | "na" | "not_checked";
  notes?: string;
}
