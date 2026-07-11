"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

export type BankHolidayRow = {
  date: string;
  name: string;
  status: "deducted" | "worked_override" | "not_applicable" | "works_bank_holidays";
  absenceId?: string;
};

export function BankHolidaysPanel({
  personId,
  worksBankHolidays,
  canManage,
  rows,
}: {
  personId: string;
  worksBankHolidays: boolean;
  canManage: boolean;
  rows: BankHolidayRow[];
}) {
  const router = useRouter();
  const [loadingDate, setLoadingDate] = useState<string | null>(null);
  const [error, setError] = useState("");

  async function removeDeduction(date: string) {
    setLoadingDate(date);
    setError("");
    try {
      const res = await fetch(`/api/people/${personId}/bank-holidays`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          date,
          note: "Employee worked this bank holiday",
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "Could not update");
        return;
      }
      router.refresh();
    } catch {
      setError("Network error");
    } finally {
      setLoadingDate(null);
    }
  }

  async function reinstateDeduction(date: string) {
    setLoadingDate(date);
    setError("");
    try {
      const res = await fetch(`/api/people/${personId}/bank-holidays`, {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ date }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "Could not update");
        return;
      }
      router.refresh();
    } catch {
      setError("Network error");
    } finally {
      setLoadingDate(null);
    }
  }

  return (
    <div className="card" style={{ marginBottom: "1.25rem" }}>
      <h2>Bank holidays (this leave year)</h2>
      {worksBankHolidays ? (
        <p className="muted">
          This person works bank holidays — no automatic deductions.
        </p>
      ) : (
        <p className="muted">
          Bank holidays on their working days are deducted automatically.
          Managers can remove a deduction if they worked that day.
        </p>
      )}

      <div className="table-wrap">
        <table>
          <thead>
            <tr>
              <th>Date</th>
              <th>Holiday</th>
              <th>Status</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr key={row.date}>
                <td>{row.date}</td>
                <td>{row.name}</td>
                <td>
                  {row.status === "deducted" ? (
                    <span className="badge approved">Deducted</span>
                  ) : row.status === "worked_override" ? (
                    <span className="badge pending">Worked (no deduction)</span>
                  ) : row.status === "works_bank_holidays" ? (
                    <span className="badge">Works BHs</span>
                  ) : (
                    <span className="muted">Not a work day</span>
                  )}
                </td>
                <td>
                  {canManage && !worksBankHolidays && row.status === "deducted" ? (
                    <button
                      type="button"
                      className="btn secondary"
                      disabled={loadingDate === row.date}
                      onClick={() => void removeDeduction(row.date)}
                    >
                      {loadingDate === row.date
                        ? "Saving…"
                        : "Remove deduction (worked)"}
                    </button>
                  ) : null}
                  {canManage &&
                  !worksBankHolidays &&
                  row.status === "worked_override" ? (
                    <button
                      type="button"
                      className="btn secondary"
                      disabled={loadingDate === row.date}
                      onClick={() => void reinstateDeduction(row.date)}
                    >
                      {loadingDate === row.date
                        ? "Saving…"
                        : "Reinstate deduction"}
                    </button>
                  ) : null}
                </td>
              </tr>
            ))}
            {rows.length === 0 ? (
              <tr>
                <td colSpan={4} className="muted">
                  No bank holidays in the current leave year.
                </td>
              </tr>
            ) : null}
          </tbody>
        </table>
      </div>
      {error ? <div className="error">{error}</div> : null}
    </div>
  );
}
