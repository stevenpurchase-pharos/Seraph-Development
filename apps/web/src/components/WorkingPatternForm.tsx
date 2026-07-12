"use client";

import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import {
  CardEditControls,
  useEditableSection,
} from "@/components/CardEditControls";
import {
  WEEKDAY_LABELS,
  WORKING_PATTERN_LABELS,
  defaultWorkDaysForPattern,
  describeWorkingPattern,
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
  const { editing, setEditing } = useEditableSection(JSON.stringify(initial));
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
  const [loading, setLoading] = useState(false);

  const visibleDays = useMemo(() => {
    if (type === "hourly" || type === "custom") return workDays;
    if (type === "compressed_week") {
      return defaultWorkDaysForPattern("compressed_week", compressedDayOff);
    }
    return defaultWorkDaysForPattern("monday_friday");
  }, [type, workDays, compressedDayOff]);

  const summary = describeWorkingPattern({
    type: initial.type,
    workDaysMask: initial.workDays.map((d) => (d ? "1" : "0")).join(","),
    compressedDayOff: initial.compressedDayOff,
    hoursPerDay: initial.hoursPerDay,
    hoursPerWeek: initial.hoursPerWeek,
  });

  function resetFromInitial() {
    setType(initial.type);
    setWorkDays(initial.workDays);
    setCompressedDayOff(initial.compressedDayOff ?? 5);
    setHoursPerDay(initial.hoursPerDay?.toString() ?? "8");
    setHoursPerWeek(initial.hoursPerWeek?.toString() ?? "37.5");
    setWorksBankHolidays(initial.worksBankHolidays);
    setNotes(initial.notes);
    setError("");
  }

  function startEdit() {
    resetFromInitial();
    setEditing(true);
  }

  function cancel() {
    resetFromInitial();
    setEditing(false);
  }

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
    try {
      const res = await fetch(`/api/people/${personId}/working-pattern`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          type,
          workDays,
          compressedDayOff:
            type === "compressed_week" ? compressedDayOff : null,
          hoursPerDay: hoursPerDay ? Number(hoursPerDay) : null,
          hoursPerWeek: Number(hoursPerWeek),
          worksBankHolidays,
          notes: notes || null,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "Could not save");
        return;
      }
      setEditing(false);
      router.refresh();
    } catch {
      setError("Network error");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="card" style={{ marginBottom: "1.25rem" }}>
      <div className="card-heading">
        <h2>Working pattern</h2>
        <CardEditControls
          canEdit={canEdit}
          editing={editing}
          loading={loading}
          onEdit={startEdit}
          onCancel={cancel}
        />
      </div>
      <p className="muted">
        Controls how absence days are counted and how bank holidays are treated.
      </p>

      {editing ? (
        <form onSubmit={onSubmit}>
          <div className="section-block">
            <h3>Hours per week</h3>
            <label htmlFor="hoursPerWeek">Hours worked per week</label>
            <input
              id="hoursPerWeek"
              type="number"
              min="0.5"
              step="0.5"
              required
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
                  onChange={(e) => {
                    const day = Number(e.target.value);
                    setCompressedDayOff(day);
                    setWorkDays(
                      defaultWorkDaysForPattern("compressed_week", day)
                    );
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
                <label htmlFor="hoursPerDay">
                  Hours per working day (optional)
                </label>
                <input
                  id="hoursPerDay"
                  type="number"
                  min="0.5"
                  step="0.5"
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
              {WEEKDAY_LABELS.filter((_, i) => visibleDays[i]).join(", ") ||
                "none"}
            </div>
          </div>

          <div className="section-block">
            <h3>Bank holidays</h3>
            <label className="day-toggle" style={{ marginBottom: "0.75rem" }}>
              <input
                type="checkbox"
                checked={worksBankHolidays}
                onChange={(e) => setWorksBankHolidays(e.target.checked)}
              />
              Works bank holidays
            </label>
          </div>

          <label htmlFor="patternNotes">Notes (optional)</label>
          <textarea
            id="patternNotes"
            rows={2}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="e.g. Tue–Sat rota, or extended hours Mon–Thu"
          />

          {error ? <div className="error">{error}</div> : null}
          <button className="btn" type="submit" disabled={loading}>
            {loading ? "Saving…" : "Save"}
          </button>
        </form>
      ) : (
        <dl className="detail-list">
          <div>
            <dt>Pattern</dt>
            <dd>{WORKING_PATTERN_LABELS[initial.type]}</dd>
          </div>
          <div>
            <dt>Summary</dt>
            <dd>{summary}</dd>
          </div>
          <div>
            <dt>Hours per week</dt>
            <dd>{initial.hoursPerWeek ?? "—"}</dd>
          </div>
          <div>
            <dt>Hours per day</dt>
            <dd>{initial.hoursPerDay ?? "—"}</dd>
          </div>
          <div>
            <dt>Bank holidays</dt>
            <dd>
              {initial.worksBankHolidays
                ? "Works bank holidays"
                : "Does not work — auto-deducted"}
            </dd>
          </div>
          <div>
            <dt>Notes</dt>
            <dd>{initial.notes.trim() || "—"}</dd>
          </div>
        </dl>
      )}
    </div>
  );
}
