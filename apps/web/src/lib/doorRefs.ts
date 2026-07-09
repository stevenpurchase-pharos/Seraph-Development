import {
  FIRE_DOOR_CATEGORY_LABELS,
  type FireDoorCategory,
} from "@pharos/shared";

const CATEGORY_CODES: Record<FireDoorCategory, string> = {
  common_fd60: "CFD60",
  common_fd30: "CFD30",
  flat_fd60: "FFD60",
  flat_fd30: "FFD30",
  exit_door: "EXIT",
};

export function buildDoorRef(
  buildingName: string,
  floorLevel: string,
  category: FireDoorCategory,
  sequence: number
): string {
  const buildingCode = buildingName
    .split(/\s+/)
    .map((part) => part[0])
    .join("")
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, "")
    .slice(0, 4) || "BLDG";

  const floorCode = floorLevel
    .split(/\s+/)
    .map((part) => part[0])
    .join("")
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, "")
    .slice(0, 3) || "FL";

  return `${buildingCode}-${floorCode}-${CATEGORY_CODES[category]}-${String(sequence).padStart(2, "0")}`;
}

export function buildLocationDescription(
  floorLevel: string,
  category: FireDoorCategory,
  planX: number,
  planY: number
): string {
  return `${FIRE_DOOR_CATEGORY_LABELS[category]} on ${floorLevel} plan (${planX.toFixed(1)}%, ${planY.toFixed(1)}%)`;
}
