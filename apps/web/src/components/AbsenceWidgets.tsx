"use client";

import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import {
  ABSENCE_TYPE_LABELS,
  countWorkingDays,
  parseLocalDate,
  parseWorkDaysMask,
  type AbsenceType,
} from "@pharos-hr/shared";

export function AbsenceActions({
  absenceId,
  status,
  isOwner,
  canDecide,
}: {
  absenceId: string;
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
      const res = await fetch(`/api/absences/${absenceId}`, {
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

  return (
    <div>
      <div className="btn-row">
        {canDecide && status === "pending" ? (
          <>
            <button
              className="btn accent"
              type="button"
              disabled={loading}
              onClick={() => void run("approved")}
            >
              Approve
            </button>
            <button
              className="btn danger"
              type="button"
              disabled={loading}
              onClick={() => void run("rejected")}
            >
              Reject
            </button>
          </>
        ) : null}

        {canDecide && status === "cancellation_pending" ? (
          <>
            <button
              className="btn accent"
              type="button"
              disabled={loading}
              onClick={() => void run("approve_cancellation")}
            >
              Authorise cancel
            </button>
            <button
              className="btn secondary"
              type="button"
              disabled={loading}
              onClick={() => void run("reject_cancellation")}
            >
              Keep approved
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
            Remove
          </button>
        ) : null}

        {isOwner && status === "approved" ? (
          <button
            className="btn secondary"
            type="button"
            disabled={loading}
            onClick={() => void run("request_cancellation")}
          >
            Request cancellation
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

export function AbsenceRequestForm({
  workDaysMask = "1,1,1,1,1,0,0",
  toilBalanceHours = 0,
  hoursPerDay = 7.5,
}: {
  workDaysMask?: string;
  toilBalanceHours?: number;
  hoursPerDay?: number;
}) {
  const router = useRouter();
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [type, setType] = useState<AbsenceType>("annual_leave");

  const workDays = useMemo(
    () => parseWorkDaysMask(workDaysMask),
    [workDaysMask]
  );

  const workingDays = useMemo(() => {
    const start = startDate ? parseLocalDate(startDate) : null;
    const end = endDate ? parseLocalDate(endDate) : null;
    if (!start || !end) return null;
    if (end < start) return 0;
    return countWorkingDays(start, end, workDays);
  }, [startDate, endDate, workDays]);

  const toilHoursNeeded =
    type === "toil" && workingDays != null
      ? Math.round(workingDays * hoursPerDay * 100) / 100
      : null;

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
          reason: form.get("reason"),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "Could not submit");
        return;
      }
      setStartDate("");
      setEndDate("");
      setType("annual_leave");
      (e.target as HTMLFormElement).reset();
      router.refresh();
    } catch {
      setError("Network error");
    } finally {
      setLoading(false);
    }
  }

  const toilInsufficient =
    type === "toil" &&
    toilHoursNeeded != null &&
    toilHoursNeeded > toilBalanceHours;

  return (
    <form
      onSubmit={onSubmit}
      className="card"
      style={{ marginBottom: "1.25rem" }}
    >
      <h2>Request absence</h2>
      <div className="form-grid">
        <div>
          <label htmlFor="type">Type</label>
          <select
            id="type"
            name="type"
            required
            value={type}
            onChange={(e) => setType(e.target.value as AbsenceType)}
          >
            {(Object.keys(ABSENCE_TYPE_LABELS) as AbsenceType[])
              .filter((key) => key !== "bank_holiday")
              .map((key) => (
                <option key={key} value={key}>
                  {ABSENCE_TYPE_LABELS[key]}
                </option>
              ))}
          </select>
        </div>
        <div>
          <label htmlFor="startDate">Start</label>
          <input
            id="startDate"
            name="startDate"
            type="date"
            required
            value={startDate}
            onChange={(e) => {
              const value = e.target.value;
              setStartDate(value);
              if (endDate && value && endDate < value) setEndDate(value);
            }}
          />
        </div>
        <div>
          <label htmlFor="endDate">End</label>
          <input
            id="endDate"
            name="endDate"
            type="date"
            required
            min={startDate || undefined}
            value={endDate}
            onChange={(e) => setEndDate(e.target.value)}
          />
        </div>
        <div>
          <label htmlFor="days">Working days</label>
          <input
            id="days"
            name="days"
            type="number"
            readOnly
            value={workingDays ?? ""}
            placeholder="Select dates"
          />
          <p className="muted" style={{ marginTop: "-0.5rem" }}>
            Based on your working pattern.
          </p>
        </div>
      </div>

      {type === "toil" ? (
        <div className="section-block">
          <h3>TOIL balance</h3>
          <p className="muted" style={{ marginBottom: "0.5rem" }}>
            Available: <strong>{toilBalanceHours} hours</strong>
            {toilHoursNeeded != null ? (
              <>
                {" "}
                · This request needs <strong>{toilHoursNeeded} hours</strong> (
                {hoursPerDay}h × {workingDays} day
                {workingDays === 1 ? "" : "s"})
              </>
            ) : null}
          </p>
          {toilInsufficient ? (
            <div className="error">
              Not enough TOIL balance for this request. Claim overtime first, or
              choose a shorter period.
            </div>
          ) : null}
        </div>
      ) : null}

      <label htmlFor="reason">Reason (optional)</label>
      <textarea id="reason" name="reason" rows={2} />
      {error ? <div className="error">{error}</div> : null}
      <button
        className="btn"
        type="submit"
        disabled={
          loading ||
          !workingDays ||
          workingDays <= 0 ||
          Boolean(toilInsufficient)
        }
      >
        {loading ? "Submitting…" : "Submit request"}
      </button>
    </form>
  );
}
