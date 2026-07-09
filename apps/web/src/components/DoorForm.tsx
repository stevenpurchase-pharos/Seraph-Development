"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { IDENTIFICATION_METHOD_LABELS, type DoorIdentificationMethod } from "@pharos/shared";

interface FloorPlan {
  id: string;
  name: string;
  floorLevel: string;
}

export function DoorForm({
  buildingId,
  floorPlans,
}: {
  buildingId: string;
  floorPlans: FloorPlan[];
}) {
  const router = useRouter();
  const [method, setMethod] = useState<DoorIdentificationMethod>("manual");
  const [error, setError] = useState("");

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError("");

    const form = new FormData(e.currentTarget);
    const body = {
      buildingId,
      doorRef: form.get("doorRef"),
      locationDescription: form.get("locationDescription"),
      identificationMethod: method,
      qrCode: method === "qr_code" ? form.get("qrCode") : undefined,
      rfidTag: method === "rfid_nfc" ? form.get("rfidTag") : undefined,
      floorPlanId: method === "floor_plan" ? form.get("floorPlanId") : undefined,
      planX: method === "floor_plan" ? parseFloat(form.get("planX") as string) : undefined,
      planY: method === "floor_plan" ? parseFloat(form.get("planY") as string) : undefined,
    };

    const res = await fetch("/api/doors", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });

    if (!res.ok) {
      const data = await res.json();
      setError(data.error ?? "Failed to register door");
      return;
    }

    router.refresh();
    (e.target as HTMLFormElement).reset();
  }

  return (
    <form onSubmit={handleSubmit}>
      {error && <div className="alert alert-error">{error}</div>}

      <div className="form-group">
        <label htmlFor="doorRef">Door reference ID</label>
        <input id="doorRef" name="doorRef" required placeholder="FD-GF-01" />
      </div>
      <div className="form-group">
        <label htmlFor="locationDescription">Location description</label>
        <input
          id="locationDescription"
          name="locationDescription"
          required
          placeholder="Ground floor lobby — main entrance"
        />
      </div>
      <div className="form-group">
        <label htmlFor="method">Identification method</label>
        <select
          id="method"
          value={method}
          onChange={(e) => setMethod(e.target.value as DoorIdentificationMethod)}
        >
          {Object.entries(IDENTIFICATION_METHOD_LABELS).map(([value, label]) => (
            <option key={value} value={value}>
              {label}
            </option>
          ))}
        </select>
      </div>

      {method === "qr_code" && (
        <div className="form-group">
          <label htmlFor="qrCode">QR code value</label>
          <input id="qrCode" name="qrCode" placeholder="PHAROS-FD-GF-01" />
        </div>
      )}

      {method === "rfid_nfc" && (
        <div className="form-group">
          <label htmlFor="rfidTag">RFID / NFC tag ID</label>
          <input id="rfidTag" name="rfidTag" placeholder="NFC-ENG-1-02" />
        </div>
      )}

      {method === "floor_plan" && (
        <>
          <div className="form-group">
            <label htmlFor="floorPlanId">Floor plan</label>
            <select id="floorPlanId" name="floorPlanId" required>
              <option value="">Select floor plan</option>
              {floorPlans.map((fp) => (
                <option key={fp.id} value={fp.id}>
                  {fp.name} ({fp.floorLevel})
                </option>
              ))}
            </select>
          </div>
          <div className="form-group">
            <label htmlFor="planX">X coordinate (%)</label>
            <input id="planX" name="planX" type="number" min="0" max="100" step="0.1" required />
          </div>
          <div className="form-group">
            <label htmlFor="planY">Y coordinate (%)</label>
            <input id="planY" name="planY" type="number" min="0" max="100" step="0.1" required />
          </div>
        </>
      )}

      <button type="submit" className="btn btn-primary">
        Register door
      </button>
    </form>
  );
}
