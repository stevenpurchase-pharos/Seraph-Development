export type Jurisdiction = "england" | "wales";

export type UserRole =
  | "block_management_assistant"
  | "block_manager"
  | "inspector"
  | "senior_staff"
  | "line_manager"
  | "onsite_staff"
  | "third_party"
  | "admin";

export type PrimaryTestingMode =
  | "in_house"
  | "third_party"
  | "block_manager"
  | "mixed";

export type DoorIdentificationMethod =
  | "qr_code"
  | "rfid_nfc"
  | "floor_plan"
  | "manual";

export type FireDoorCategory =
  | "common_fd60"
  | "common_fd30"
  | "flat_fd60"
  | "flat_fd30"
  | "exit_door";

export type InspectionOutcome = "pass" | "fail" | "advisory";

export type CheckResult = "pass" | "fail" | "na" | "not_checked";

export interface JurisdictionConfig {
  id: Jurisdiction;
  label: string;
  legislation: string;
  inspectionFrequencyMonths: number;
  reminderLeadDays: number;
  recordRetentionYears: number;
  summary: string;
  responsibleRoles: string[];
  additionalNotes: string[];
}

export interface ChecklistItem {
  id: string;
  category: string;
  title: string;
  description: string;
  guidance: string;
  exampleImage?: string;
  required: boolean;
  jurisdictions: Jurisdiction[];
}

export interface BuildingAddress {
  line1: string;
  line2?: string;
  city: string;
  county?: string;
  postcode: string;
  country: string;
}

export interface GeoLocation {
  latitude: number;
  longitude: number;
  accuracy?: number;
}

export interface InspectionCheckResult {
  itemId: string;
  result: CheckResult;
  notes?: string;
  photoIds?: string[];
}

export interface FireDoorSummary {
  id: string;
  doorRef: string;
  buildingId: string;
  buildingName: string;
  locationDescription: string;
  identificationMethod: DoorIdentificationMethod;
  lastInspectionAt?: string;
  nextDueAt?: string;
  status: "due" | "overdue" | "compliant" | "unknown";
}

export const JURISDICTIONS: Record<Jurisdiction, JurisdictionConfig> = {
  england: {
    id: "england",
    label: "England",
    legislation: "Building Safety Act 2022",
    inspectionFrequencyMonths: 3,
    reminderLeadDays: 14,
    recordRetentionYears: 7,
    summary:
      "Fire doors in the common parts of higher-risk residential buildings must be inspected at least quarterly by a competent person, with records kept for the Accountable Person and Building Safety Regulator.",
    responsibleRoles: [
      "Accountable Person",
      "Principal Accountable Person",
      "Building Safety Manager",
      "Competent fire door inspector",
    ],
    additionalNotes: [
      "Applies to higher-risk buildings (HRBs) with at least two residential units and 18m+ or 7+ storeys.",
      "Inspections must cover door leaf, frame, seals, hinges, closers, signage, and hold-open devices.",
      "Defects requiring immediate action must be escalated and remediated without delay.",
      "Records must be available to residents, the Building Safety Regulator, and emergency services on request.",
    ],
  },
  wales: {
    id: "wales",
    label: "Wales",
    legislation: "Building Safety (Wales) Act 2023 & Renting Homes (Wales) Act 2016",
    inspectionFrequencyMonths: 3,
    reminderLeadDays: 14,
    recordRetentionYears: 7,
    summary:
      "Welsh building safety law requires regular fire door checks in relevant residential and commercial buildings, with Welsh-specific obligations for landlords and contract-holders under Renting Homes.",
    responsibleRoles: [
      "Responsible Person",
      "Landlord / Contract-holder landlord",
      "Building manager",
      "Competent fire door inspector",
    ],
    additionalNotes: [
      "Welsh regulations emphasise fitness for human habitation including fire safety in rented homes.",
      "Social and private landlords must maintain fire doors serving escape routes and compartmentation.",
      "Records should be available in Welsh or English as appropriate for occupants.",
      "Welsh Building Safety regime may apply additional duties for higher-risk buildings in Wales.",
    ],
  },
};

export const WELSH_POSTCODE_PREFIXES = [
  "CF",
  "LD",
  "LL",
  "NP",
  "SA",
  "SY",
];

export function detectJurisdictionFromPostcode(postcode: string): Jurisdiction {
  const normalized = postcode.trim().toUpperCase().replace(/\s+/g, "");
  const prefix = normalized.slice(0, 2);
  if (WELSH_POSTCODE_PREFIXES.includes(prefix)) {
    return "wales";
  }
  return "england";
}

export function detectJurisdictionFromAddress(address: BuildingAddress): Jurisdiction {
  const country = address.country.trim().toLowerCase();
  if (country.includes("wales") || country === "cymru") {
    return "wales";
  }
  if (country.includes("england")) {
    return "england";
  }
  return detectJurisdictionFromPostcode(address.postcode);
}

export function getJurisdictionConfig(jurisdiction: Jurisdiction): JurisdictionConfig {
  return JURISDICTIONS[jurisdiction];
}

export function calculateNextDueDate(
  lastInspectionAt: Date,
  jurisdiction: Jurisdiction
): Date {
  const config = getJurisdictionConfig(jurisdiction);
  const next = new Date(lastInspectionAt);
  next.setMonth(next.getMonth() + config.inspectionFrequencyMonths);
  return next;
}

export function getDoorStatus(
  nextDueAt: Date | null,
  now: Date = new Date()
): FireDoorSummary["status"] {
  if (!nextDueAt) return "unknown";
  const msPerDay = 86400000;
  const daysUntilDue = Math.ceil((nextDueAt.getTime() - now.getTime()) / msPerDay);
  if (daysUntilDue < 0) return "overdue";
  if (daysUntilDue <= 14) return "due";
  return "compliant";
}

export const INSPECTION_CHECKLIST: ChecklistItem[] = [
  {
    id: "certification",
    category: "Certification",
    title: "Certification label present and legible",
    description: "Confirm the fire door bears a valid certification label or plug.",
    guidance:
      "Look for a CE/UKCA mark or third-party certification label on the top edge or hinge side. Photograph if unclear.",
    exampleImage: "/examples/certification-label.jpg",
    required: true,
    jurisdictions: ["england", "wales"],
  },
  {
    id: "gaps",
    category: "Gaps & Seals",
    title: "Gap tolerances within specification",
    description: "Check gaps around the door leaf are within 3mm at top/sides and 8mm max at bottom (or per manufacturer).",
    guidance:
      "Use a gap gauge if available. Excessive gaps compromise fire and smoke resistance.",
    exampleImage: "/examples/gap-check.jpg",
    required: true,
    jurisdictions: ["england", "wales"],
  },
  {
    id: "seals",
    category: "Gaps & Seals",
    title: "Intumescent and smoke seals intact",
    description: "Inspect intumescent strips and smoke seals for damage, missing sections, or poor adhesion.",
    guidance:
      "Seals must be continuous with no gaps. Replace damaged seals before next use.",
    exampleImage: "/examples/smoke-seal.jpg",
    required: true,
    jurisdictions: ["england", "wales"],
  },
  {
    id: "hinges",
    category: "Hardware",
    title: "Hinges secure and fire-rated",
    description: "All hinges must be present, secure, and fire-rated with no missing screws.",
    guidance: "Minimum three hinges for standard fire doors. Check for oil leakage or wear.",
    exampleImage: "/examples/hinges.jpg",
    required: true,
    jurisdictions: ["england", "wales"],
  },
  {
    id: "closer",
    category: "Hardware",
    title: "Self-closing device operates correctly",
    description: "Door must fully close and latch from any open position without binding.",
    guidance:
      "Open to 75° and release. Door must close completely and engage the latch. Adjust or report if not.",
    exampleImage: "/examples/door-closer.jpg",
    required: true,
    jurisdictions: ["england", "wales"],
  },
  {
    id: "latch",
    category: "Hardware",
    title: "Latch engages fully",
    description: "Confirm the latch engages securely without excessive force.",
    guidance: "Push the door closed lightly — it should latch without slamming.",
    required: true,
    jurisdictions: ["england", "wales"],
  },
  {
    id: "signage",
    category: "Signage",
    title: "Fire door keep shut signage",
    description: "Appropriate signage is present, legible, and correctly positioned.",
    guidance: "Signage must be visible on both sides where required. Replace faded signs.",
    exampleImage: "/examples/signage.jpg",
    required: true,
    jurisdictions: ["england", "wales"],
  },
  {
    id: "hold_open",
    category: "Hold-open devices",
    title: "Hold-open devices (if fitted) fail-safe",
    description: "Electromagnetic hold-open devices must release on fire alarm activation.",
    guidance:
      "Only test if authorised and safe to do so. Document device type and test result.",
    required: false,
    jurisdictions: ["england", "wales"],
  },
  {
    id: "glazing",
    category: "Glazing",
    title: "Glazing and vision panels",
    description: "Fire-rated glazing is intact with no cracks and beads secure.",
    guidance: "Any cracked or missing glazing is an immediate fail — isolate the door.",
    required: false,
    jurisdictions: ["england", "wales"],
  },
  {
    id: "damage",
    category: "Condition",
    title: "Door leaf and frame condition",
    description: "No holes, excessive damage, or unauthorised modifications.",
    guidance:
      "Check for propping, missing screws, or non-fire-rated hardware retrofits.",
    required: true,
    jurisdictions: ["england", "wales"],
  },
  {
    id: "wales_tenant_info",
    category: "Welsh requirements",
    title: "Tenant/contract-holder information available",
    description: "For rented premises in Wales, confirm fire safety information has been provided to contract-holders.",
    guidance:
      "Under Renting Homes (Wales) Act, landlords must provide written fire safety information including evacuation routes.",
    required: true,
    jurisdictions: ["wales"],
  },
  {
    id: "wales_welsh_signage",
    category: "Welsh requirements",
    title: "Bilingual signage where required",
    description: "Check fire safety signage meets Welsh language standards where applicable.",
    guidance: "Signage in communal areas of Welsh buildings should be bilingual where reasonably practicable.",
    required: false,
    jurisdictions: ["wales"],
  },
];

export function getChecklistForJurisdiction(jurisdiction: Jurisdiction): ChecklistItem[] {
  return INSPECTION_CHECKLIST.filter((item) =>
    item.jurisdictions.includes(jurisdiction)
  );
}

export function calculateInspectionOutcome(
  results: InspectionCheckResult[],
  jurisdiction: Jurisdiction
): InspectionOutcome {
  const checklist = getChecklistForJurisdiction(jurisdiction);
  const requiredIds = new Set(
    checklist.filter((c) => c.required).map((c) => c.id)
  );

  for (const result of results) {
    if (requiredIds.has(result.itemId) && result.result === "fail") {
      return "fail";
    }
  }

  const hasAdvisory = results.some(
    (r) => r.result === "fail" && !requiredIds.has(r.itemId)
  );
  if (hasAdvisory) return "advisory";

  const allRequiredChecked = [...requiredIds].every((id) => {
    const r = results.find((res) => res.itemId === id);
    return r && (r.result === "pass" || r.result === "na");
  });

  return allRequiredChecked ? "pass" : "fail";
}

export const ROLE_LABELS: Record<UserRole, string> = {
  block_management_assistant: "Block Management Assistant",
  block_manager: "Block Manager",
  inspector: "Inspector",
  senior_staff: "Senior Staff",
  line_manager: "Line Manager",
  onsite_staff: "Onsite Staff",
  third_party: "Third Party",
  admin: "Administrator",
};

export const PRIMARY_TESTING_MODE_LABELS: Record<PrimaryTestingMode, string> = {
  in_house: "In-house staff",
  third_party: "Third party",
  block_manager: "Block manager",
  mixed: "Mixed",
};

export const ONSITE_JOB_TITLES = [
  "Concierge",
  "Caretaker",
  "Cleaner",
  "Security",
] as const;

export const IDENTIFICATION_METHOD_LABELS: Record<DoorIdentificationMethod, string> = {
  qr_code: "QR Code",
  rfid_nfc: "RFID / NFC Tag",
  floor_plan: "Floor Plan",
  manual: "Manual ID",
};

export const METHOD_TO_MOBILE_KEY: Record<
  DoorIdentificationMethod,
  "qr" | "rfid" | "plan" | "manual"
> = {
  qr_code: "qr",
  rfid_nfc: "rfid",
  floor_plan: "plan",
  manual: "manual",
};

export const FIRE_DOOR_CATEGORY_LABELS: Record<FireDoorCategory, string> = {
  common_fd60: "Common FD60",
  common_fd30: "Common FD30",
  flat_fd60: "Flat FD60",
  flat_fd30: "Flat FD30",
  exit_door: "Exit Door",
};

export const FIRE_DOOR_CATEGORIES: FireDoorCategory[] = [
  "common_fd60",
  "common_fd30",
  "flat_fd60",
  "flat_fd30",
  "exit_door",
];

export const FIRE_DOOR_CATEGORY_COLORS: Record<FireDoorCategory, string> = {
  common_fd60: "#ef4444",
  common_fd30: "#f97316",
  flat_fd60: "#3b82f6",
  flat_fd30: "#06b6d4",
  exit_door: "#22c55e",
};
