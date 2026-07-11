"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import {
  TOIL_ENTRY_TYPE_LABELS,
  TOIL_OUTCOME_LABELS,
} from "@pharos-hr/shared";

export function OvertimeClaimForm() {
  const router = useRouter();
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError("");
    setLoading(true);
    const form = new FormData(e.currentTarget);
    try {
      const res = await fetch("/api/toil", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          workedAt: form.get("workedAt"),
          hours: form.get("hours"),
          note: form.get("note"),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "Could not submit overtime claim");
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
      <h2>Claim overtime</h2>
      <p className="muted">
        Submit overtime for manager approval as paid overtime or TOIL credit.
      </p>
      <div className="form-grid">
        <div>
          <label htmlFor="workedAt">Date worked</label>
          <input id="workedAt" name="workedAt" type="date" required />
        </div>
        <div>
          <label htmlFor="hours">Hours</label>
          <input
            id="hours"
            name="hours"
            type="number"
            min="0.25"
            step="0.25"
            required
            placeholder="e.g. 2.5"
          />
        </div>
      </div>
      <label htmlFor="note">Reason</label>
      <textarea
        id="note"
        name="note"
        rows={3}
        required
        placeholder="Why was overtime needed?"
      />
      {error ? <div className="error">{error}</div> : null}
      <button className="btn" type="submit" disabled={loading}>
        {loading ? "Submitting…" : "Submit overtime claim"}
      </button>
    </form>
  );
}

export function ToilEntryActions({
  entryId,
  entryType,
  status,
  isOwner,
  canDecide,
}: {
  entryId: string;
  entryType: string;
  status: string;
  isOwner: boolean;
  canDecide: boolean;
}) {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  async function run(action: string) {
    setLoading(true);
    setError("");
    try {
      const res = await fetch(`/api/toil/${entryId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "Action failed");
        return;
      }
      router.refresh();
    } catch {
      setError("Network error");
    } finally {
      setLoading(false);
    }
  }

  if (entryType !== "claim") return null;

  return (
    <div>
      <div className="btn-row">
        {canDecide && status === "pending" ? (
          <>
            <button
              className="btn accent"
              type="button"
              disabled={loading}
              onClick={() => void run("approve_toil")}
            >
              Approve as TOIL
            </button>
            <button
              className="btn"
              type="button"
              disabled={loading}
              onClick={() => void run("approve_paid")}
            >
              Approve as paid
            </button>
            <button
              className="btn danger"
              type="button"
              disabled={loading}
              onClick={() => void run("reject")}
            >
              Reject
            </button>
          </>
        ) : null}
        {isOwner && status === "pending" ? (
          <button
            className="btn secondary"
            type="button"
            disabled={loading}
            onClick={() => void run("remove")}
          >
            Withdraw
          </button>
        ) : null}
      </div>
      {error ? (
        <div className="error" style={{ marginTop: "0.35rem" }}>
          {error}
        </div>
      ) : null}
    </div>
  );
}

export function ToilStatusBadge({
  entryType,
  status,
  outcome,
}: {
  entryType: string;
  status: string;
  outcome: string | null;
}) {
  const typeLabel =
    TOIL_ENTRY_TYPE_LABELS[entryType as keyof typeof TOIL_ENTRY_TYPE_LABELS] ??
    entryType;
  const outcomeLabel = outcome
    ? TOIL_OUTCOME_LABELS[outcome as keyof typeof TOIL_OUTCOME_LABELS]
    : null;

  return (
    <div>
      <span className={`badge ${status}`}>{status.replaceAll("_", " ")}</span>
      <div className="muted">
        {typeLabel}
        {outcomeLabel ? ` · ${outcomeLabel}` : ""}
      </div>
    </div>
  );
}
