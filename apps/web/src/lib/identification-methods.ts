import type { DoorIdentificationMethod } from "@pharos/shared";

type DoorForMethods = {
  qrCode: string | null;
  rfidTag: string | null;
  planX: number | null;
  planY: number | null;
};

export function deriveIdentificationMethods(
  doors: DoorForMethods[]
): DoorIdentificationMethod[] {
  const methods: DoorIdentificationMethod[] = [];

  if (doors.some((d) => d.qrCode)) {
    methods.push("qr_code");
  }
  if (doors.some((d) => d.rfidTag)) {
    methods.push("rfid_nfc");
  }
  if (doors.some((d) => d.planX != null && d.planY != null)) {
    methods.push("floor_plan");
  }

  methods.push("manual");
  return methods;
}
