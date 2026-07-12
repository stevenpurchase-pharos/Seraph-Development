"use client";

import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import {
  ABSENCE_TYPE_LABELS,
  countWorkingDays,
  hoursBetweenTimes,
  normaliseTime,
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

function roundHours(value: number): number {
  return Math.round(value * 100) / 100;
}

export function AbsenceRequestForm({
  workDaysMask = "1,1,1,1,1,0,0",
  toilBalanceHours = 0,
  hoursPerDay = 7.5,
  duvetDaysEnabled = true,
}: {
  workDaysMask?: string;
  toilBalanceHours?: number;
  hoursPerDay?: number;
  duvetDaysEnabled?: boolean;
}) {
  const router = useRouter();
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [type, setType] = useState<AbsenceType>("annual_leave");
  const [partialDay, setPartialDay] = useState(false);
  const [startTime, setStartTime] = useState("14:00");
  const [endTime, setEndTime] = useState("16:00");

  const workDays = useMemo(
    () => parseWorkDaysMask(workDaysMask),
    [workDaysMask]
  );

  const hoursFromTimes = useMemo(
    () => (partialDay ? hoursBetweenTimes(startTime, endTime) : null),
    [partialDay, startTime, endTime]
  );
  const hoursValue = hoursFromTimes ?? NaN;
  const partialHoursValid =
    Number.isFinite(hoursValue) && hoursValue > 0 && hoursValue < hoursPerDay;

  const workingDays = useMemo(() => {
    if (partialDay) {
      if (!partialHoursValid) return null;
      return roundHours(hoursValue / hoursPerDay);
    }
    const start = startDate ? parseLocalDate(startDate) : null;
    const end = endDate ? parseLocalDate(endDate) : null;
    if (!start || !end) return null;
    if (end < start) return 0;
    return countWorkingDays(start, end, workDays);
  }, [
    partialDay,
    partialHoursValid,
    hoursValue,
    hoursPerDay,
    startDate,
    endDate,
    workDays,
  ]);

  const toilHoursNeeded = useMemo(() => {
    if (type !== "toil") return null;
    if (partialDay) {
      return partialHoursValid ? roundHours(hoursValue) : null;
    }
    if (workingDays == null) return null;
    return roundHours(workingDays * hoursPerDay);
  }, [
    type,
    partialDay,
    partialHoursValid,
    hoursValue,
    workingDays,
    hoursPerDay,
  ]);

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError("");
    setLoading(true);
    const form = e.currentTarget;
    const reason =
      (form.elements.namedItem("reason") as HTMLTextAreaElement | null)?.value ??
      "";
    try {
      const res = await fetch("/api/absences", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          type,
          startDate,
          endDate: partialDay ? startDate : endDate,
          reason: reason || null,
          partialDay,
          hours: partialDay ? hoursValue : undefined,
          startTime: partialDay ? normaliseTime(startTime) : undefined,
          endTime: partialDay ? normaliseTime(endTime) : undefined,
        }),
      });
      let data: { error?: string } = {};
      try {
        data = await res.json();
      } catch {
        if (!res.ok) {
          setError("Could not submit");
          return;
        }
      }
      if (!res.ok) {
        setError(data.error ?? "Could not submit");
        return;
      }
      setStartDate("");
      setEndDate("");
      setType("annual_leave");
      setPartialDay(false);
      setStartTime("14:00");
      setEndTime("16:00");
      form.reset();
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Network error");
    } finally {
      setLoading(false);
    }
  }

  const toilInsufficient =
    type === "toil" &&
    toilHoursNeeded != null &&
    toilHoursNeeded > toilBalanceHours;

  const canSubmit = partialDay
    ? Boolean(startDate && partialHoursValid && !toilInsufficient)
    : Boolean(workingDays && workingDays > 0 && !toilInsufficient);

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
              .filter(
                (key) =>
                  key !== "bank_holiday" &&
                  (duvetDaysEnabled || key !== "duvet_day")
              )
              .map((key) => (
                <option key={key} value={key}>
                  {ABSENCE_TYPE_LABELS[key]}
                </option>
              ))}
          </select>
        </div>
        <div>
          <label htmlFor="startDate">{partialDay ? "Date" : "Start"}</label>
          <input
            id="startDate"
            name="startDate"
            type="date"
            required
            value={startDate}
            onChange={(e) => {
              const value = e.target.value;
              setStartDate(value);
              if (partialDay) {
                setEndDate(value);
              } else if (endDate && value && endDate < value) {
                setEndDate(value);
              }
            }}
          />
        </div>
        {!partialDay ? (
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
        ) : null}
        <div>
          <label htmlFor="days">{partialDay ? "Day fraction" : "Working days"}</label>
          <input
            id="days"
            name="days"
            type="number"
            readOnly
            value={workingDays ?? ""}
            placeholder={partialDay ? "Enter hours" : "Select dates"}
          />
          <p className="muted" style={{ marginTop: "-0.5rem" }}>
            {partialDay
              ? `Based on ${hoursPerDay}h working day.`
              : "Based on your working pattern."}
          </p>
        </div>
      </div>

      <div className="section-block">
        <label className="day-toggle" style={{ marginBottom: "0.5rem" }}>
          <input
            type="checkbox"
            checked={partialDay}
            onChange={(e) => {
              const checked = e.target.checked;
              setPartialDay(checked);
              setError("");
              if (checked) {
                setEndDate(startDate);
              }
            }}
          />
          Part day / hours only
        </label>
        <p className="muted" style={{ marginBottom: partialDay ? "0.75rem" : 0 }}>
          Use this for leaving early or taking a few hours off. Set the times so
          your manager can see when you will be away. TOIL is deducted in hours.
        </p>
        {partialDay ? (
          <div className="form-grid">
            <div>
              <label htmlFor="startTime">From</label>
              <input
                id="startTime"
                name="startTime"
                type="time"
                required
                value={startTime}
                onChange={(e) => setStartTime(e.target.value)}
              />
            </div>
            <div>
              <label htmlFor="endTime">To</label>
              <input
                id="endTime"
                name="endTime"
                type="time"
                required
                value={endTime}
                onChange={(e) => setEndTime(e.target.value)}
              />
            </div>
            <div>
              <label htmlFor="hours">Hours off</label>
              <input
                id="hours"
                name="hours"
                type="number"
                readOnly
                value={partialHoursValid ? hoursValue : ""}
                placeholder="Set from / to"
              />
              <p className="muted" style={{ marginTop: "-0.5rem" }}>
                Calculated from the times above.
              </p>
            </div>
            {startTime && endTime && hoursFromTimes == null ? (
              <div className="error" style={{ gridColumn: "1 / -1" }}>
                End time must be after start time.
              </div>
            ) : null}
            {partialHoursValid === false && hoursFromTimes != null ? (
              <div className="error" style={{ gridColumn: "1 / -1" }}>
                Part-day requests must be less than a full working day (
                {hoursPerDay}h). For a full day, untick part day.
              </div>
            ) : null}
          </div>
        ) : null}
      </div>

      {type === "toil" ? (
        <div className="section-block">
          <h3>TOIL balance</h3>
          <p className="muted" style={{ marginBottom: "0.5rem" }}>
            Available: <strong>{toilBalanceHours} hours</strong>
            {toilHoursNeeded != null ? (
              <>
                {" "}
                · This request needs <strong>{toilHoursNeeded} hours</strong>
                {!partialDay && workingDays != null ? (
                  <>
                    {" "}
                    ({hoursPerDay}h × {workingDays} day
                    {workingDays === 1 ? "" : "s"})
                  </>
                ) : null}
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
      <button className="btn" type="submit" disabled={loading || !canSubmit}>
        {loading ? "Submitting…" : "Submit request"}
      </button>
    </form>
  );
}
