"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { ABSENCE_TYPE_LABELS, type AbsenceType } from "@pharos-hr/shared";

export function AbsenceActions({
  absenceId,
  canDecide,
}: {
  absenceId: string;
  canDecide: boolean;
}) {
  const router = useRouter();
  const [loading, setLoading] = useState(false);

  async function decide(status: "approved" | "rejected") {
    setLoading(true);
    try {
      await fetch(`/api/absences/${absenceId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status }),
      });
      router.refresh();
    } finally {
      setLoading(false);
    }
  }

  if (!canDecide) return null;

  return (
    <div className="btn-row">
      <button
        className="btn accent"
        type="button"
        disabled={loading}
        onClick={() => void decide("approved")}
      >
        Approve
      </button>
      <button
        className="btn danger"
        type="button"
        disabled={loading}
        onClick={() => void decide("rejected")}
      >
        Reject
      </button>
    </div>
  );
}

export function AbsenceRequestForm() {
  const router = useRouter();
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError("");
    setLoading(true);
    const form = new FormData(e.currentTarget);
    try {
      const res = await fetch("/api/absences", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          type: form.get("type"),
          startDate: form.get("startDate"),
          endDate: form.get("endDate"),
          days: Number(form.get("days")),
          reason: form.get("reason"),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "Could not submit");
        return;
      }
      (e.target as HTMLFormElement).reset();
      router.refresh();
    } catch {
      setError("Network error");
    } finally {
      setLoading(false);
    }
  }

  return (
    <form onSubmit={onSubmit} className="card" style={{ marginBottom: "1.25rem" }}>
      <h2>Request absence</h2>
      <div className="form-grid">
        <div>
          <label htmlFor="type">Type</label>
          <select id="type" name="type" required defaultValue="annual_leave">
            {(Object.keys(ABSENCE_TYPE_LABELS) as AbsenceType[]).map((key) => (
              <option key={key} value={key}>
                {ABSENCE_TYPE_LABELS[key]}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label htmlFor="startDate">Start</label>
          <input id="startDate" name="startDate" type="date" required />
        </div>
        <div>
          <label htmlFor="endDate">End</label>
          <input id="endDate" name="endDate" type="date" required />
        </div>
        <div>
          <label htmlFor="days">Days</label>
          <input id="days" name="days" type="number" min="0.5" step="0.5" required defaultValue="1" />
        </div>
      </div>
      <label htmlFor="reason">Reason (optional)</label>
      <textarea id="reason" name="reason" rows={2} />
      {error ? <div className="error">{error}</div> : null}
      <button className="btn" type="submit" disabled={loading}>
        {loading ? "Submitting…" : "Submit request"}
      </button>
    </form>
  );
}
