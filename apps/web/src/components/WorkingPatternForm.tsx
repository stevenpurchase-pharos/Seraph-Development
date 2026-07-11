"use client";

import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import {
  WEEKDAY_LABELS,
  WORKING_PATTERN_LABELS,
  defaultWorkDaysForPattern,
  type WorkingPatternType,
} from "@pharos-hr/shared";

export function WorkingPatternForm({
  personId,
  canEdit,
  initial,
}: {
  personId: string;
  canEdit: boolean;
  initial: {
    type: WorkingPatternType;
    workDays: boolean[];
    compressedDayOff: number | null;
    hoursPerDay: number | null;
    hoursPerWeek: number | null;
    worksBankHolidays: boolean;
    notes: string;
  };
}) {
  const router = useRouter();
  const [type, setType] = useState<WorkingPatternType>(initial.type);
  const [workDays, setWorkDays] = useState(initial.workDays);
  const [compressedDayOff, setCompressedDayOff] = useState<number>(
    initial.compressedDayOff ?? 5
  );
  const [hoursPerDay, setHoursPerDay] = useState(
    initial.hoursPerDay?.toString() ?? "8"
  );
  const [hoursPerWeek, setHoursPerWeek] = useState(
    initial.hoursPerWeek?.toString() ?? "37.5"
  );
  const [worksBankHolidays, setWorksBankHolidays] = useState(
    initial.worksBankHolidays
  );
  const [notes, setNotes] = useState(initial.notes);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(false);

  const visibleDays = useMemo(() => {
    if (type === "hourly" || type === "custom") return workDays;
    if (type === "compressed_week") {
      return defaultWorkDaysForPattern("compressed_week", compressedDayOff);
    }
    return defaultWorkDaysForPattern("monday_friday");
  }, [type, workDays, compressedDayOff]);

  function onTypeChange(next: WorkingPatternType) {
    setType(next);
    if (next === "monday_friday") {
      setWorkDays(defaultWorkDaysForPattern("monday_friday"));
    } else if (next === "compressed_week") {
      setWorkDays(defaultWorkDaysForPattern("compressed_week", compressedDayOff));
    } else if (next === "custom" || next === "hourly") {
      if (!workDays.some(Boolean)) {
        setWorkDays(defaultWorkDaysForPattern("monday_friday"));
      }
    }
  }

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!canEdit) return;
    setLoading(true);
    setError("");
    setMessage("");
    try {
      const res = await fetch(`/api/people/${personId}/working-pattern`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          type,
          workDays:
            type === "hourly" || type === "custom" ? workDays : visibleDays,
          compressedDayOff: type === "compressed_week" ? compressedDayOff : null,
          hoursPerDay: hoursPerDay === "" ? null : Number(hoursPerDay),
          hoursPerWeek: hoursPerWeek === "" ? null : Number(hoursPerWeek),
          worksBankHolidays,
          notes,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "Could not save");
        return;
      }
      setMessage("Working pattern saved.");
      router.refresh();
    } catch {
      setError("Network error");
    } finally {
      setLoading(false);
    }
  }

  return (
    <form onSubmit={onSubmit} className="card" style={{ marginBottom: "1.25rem" }}>
      <h2>Working pattern</h2>
      <p className="muted">
        Controls how absence days are counted and how bank holidays are treated.
      </p>

      <div className="section-block">
        <h3>Hours per week</h3>
        <p className="muted">
          Contracted or typical hours worked each week (required).
        </p>
        <label htmlFor="hoursPerWeek">Hours worked per week</label>
        <input
          id="hoursPerWeek"
          type="number"
          min="0.5"
          step="0.5"
          required
          disabled={!canEdit}
          value={hoursPerWeek}
          onChange={(e) => setHoursPerWeek(e.target.value)}
        />
      </div>

      <div className="section-block">
        <h3>Pattern</h3>
        <label htmlFor="patternType">Pattern type</label>
        <select
          id="patternType"
          value={type}
          disabled={!canEdit}
          onChange={(e) => onTypeChange(e.target.value as WorkingPatternType)}
        >
          {(Object.keys(WORKING_PATTERN_LABELS) as WorkingPatternType[]).map(
            (key) => (
              <option key={key} value={key}>
                {WORKING_PATTERN_LABELS[key]}
              </option>
            )
          )}
        </select>

        {type === "compressed_week" ? (
          <>
            <label htmlFor="dayOff">Usual day off</label>
            <select
              id="dayOff"
              value={compressedDayOff}
              disabled={!canEdit}
              onChange={(e) => {
                const day = Number(e.target.value);
                setCompressedDayOff(day);
                setWorkDays(defaultWorkDaysForPattern("compressed_week", day));
              }}
            >
              {[1, 2, 3, 4, 5].map((d) => (
                <option key={d} value={d}>
                  {WEEKDAY_LABELS[d]}
                </option>
              ))}
            </select>
          </>
        ) : null}

        {(type === "monday_friday" ||
          type === "compressed_week" ||
          type === "custom") && (
          <>
            <label htmlFor="hoursPerDay">Hours per working day (optional)</label>
            <input
              id="hoursPerDay"
              type="number"
              min="0.5"
              step="0.5"
              disabled={!canEdit}
              value={hoursPerDay}
              onChange={(e) => setHoursPerDay(e.target.value)}
            />
          </>
        )}

        {(type === "hourly" || type === "custom") && (
          <>
            <label>
              {type === "custom"
                ? "Custom working days"
                : "Usual working days"}
            </label>
            <div className="day-toggles">
              {WEEKDAY_LABELS.map((label, index) => (
                <label key={label} className="day-toggle">
                  <input
                    type="checkbox"
                    disabled={!canEdit}
                    checked={workDays[index]}
                    onChange={(e) => {
                      const next = [...workDays];
                      next[index] = e.target.checked;
                      setWorkDays(next);
                    }}
                  />
                  {label.slice(0, 3)}
                </label>
              ))}
            </div>
          </>
        )}

        <div className="muted" style={{ marginBottom: "0.75rem" }}>
          Counted work days:{" "}
          {WEEKDAY_LABELS.filter((_, i) => visibleDays[i]).join(", ") || "none"}
        </div>
      </div>

      <div className="section-block">
        <h3>Bank holidays</h3>
        <label className="day-toggle" style={{ marginBottom: "0.75rem" }}>
          <input
            type="checkbox"
            disabled={!canEdit}
            checked={worksBankHolidays}
            onChange={(e) => setWorksBankHolidays(e.target.checked)}
          />
          Works bank holidays
        </label>
        <p className="muted">
          {worksBankHolidays
            ? "Bank holidays count as normal working days. No automatic holiday deduction."
            : "Bank holidays that fall on a work day are deducted automatically. A manager can remove a deduction if this person works that day."}
        </p>
      </div>

      <label htmlFor="patternNotes">Notes (optional)</label>
      <textarea
        id="patternNotes"
        rows={2}
        disabled={!canEdit}
        value={notes}
        onChange={(e) => setNotes(e.target.value)}
        placeholder="e.g. Tue–Sat rota, or extended hours Mon–Thu"
      />

      {error ? <div className="error">{error}</div> : null}
      {message ? <p className="muted">{message}</p> : null}
      {canEdit ? (
        <button className="btn" type="submit" disabled={loading}>
          {loading ? "Saving…" : "Save working pattern"}
        </button>
      ) : (
        <p className="muted">View only — ask HR to change this pattern.</p>
      )}
    </form>
  );
}
