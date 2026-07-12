"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import type { PayrollEmployeeRow, PayrollLineItem } from "@/lib/payrollRun";
import { roundHours } from "@/lib/toil";

function hoursLabel(value: number) {
  return value > 0 ? String(roundHours(value)) : "—";
}

export function PayrollRunActions({
  month,
  payrollGroupId,
  lastPayrollAtLabel,
}: {
  month: string;
  payrollGroupId: string;
  lastPayrollAtLabel: string | null;
}) {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  const exportQuery = useMemo(() => {
    const params = new URLSearchParams({ month });
    if (payrollGroupId) params.set("payrollGroupId", payrollGroupId);
    return params.toString();
  }, [month, payrollGroupId]);

  async function markComplete() {
    if (
      !window.confirm(
        `Mark payroll complete for ${month}? This sets the organisation last payroll date to the end of that month.`
      )
    ) {
      return;
    }
    setLoading(true);
    setError("");
    setMessage("");
    try {
      const res = await fetch("/api/payroll/complete", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ month }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "Could not mark payroll complete");
        return;
      }
      setMessage(`Payroll marked complete for ${month}.`);
      router.refresh();
    } catch {
      setError("Network error");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="card" style={{ marginBottom: "1.25rem" }}>
      <h2>Export for Xero</h2>
      <p className="muted">
        Download CSVs for manual payslip entry or UpSheets-style upload.
        Earnings rate / leave type names must match your Xero setup (defaults:
        Overtime, Sick Leave, Annual Leave, etc.).
        {lastPayrollAtLabel
          ? ` Last payroll date on file: ${lastPayrollAtLabel}.`
          : " No last payroll date set yet."}
      </p>
      <div className="btn-row">
        <a
          className="btn secondary"
          href={`/api/payroll/export?${exportQuery}&format=summary`}
        >
          Summary CSV
        </a>
        <a
          className="btn secondary"
          href={`/api/payroll/export?${exportQuery}&format=timesheet`}
        >
          Overtime timesheet CSV
        </a>
        <a
          className="btn secondary"
          href={`/api/payroll/export?${exportQuery}&format=leave`}
        >
          Leave CSV
        </a>
        <button
          type="button"
          className="btn"
          disabled={loading}
          onClick={() => void markComplete()}
        >
          {loading ? "Saving…" : "Mark payroll complete"}
        </button>
      </div>
      {error ? <div className="error">{error}</div> : null}
      {message ? <p className="muted">{message}</p> : null}
    </div>
  );
}

export function PayrollSummaryTable({
  employees,
}: {
  employees: PayrollEmployeeRow[];
}) {
  const [openId, setOpenId] = useState<string | null>(null);
  const withItems = employees.filter((e) => e.hasItems);
  const withoutItems = employees.filter((e) => !e.hasItems);

  if (withItems.length === 0) {
    return (
      <div className="card">
        <p className="muted" style={{ margin: 0 }}>
          No approved overtime or leave items for this month
          {withoutItems.length
            ? ` (${withoutItems.length} employees with nothing to pay-adjust).`
            : "."}
        </p>
      </div>
    );
  }

  return (
    <div className="card">
      <h2>Employee checklist</h2>
      <p className="muted">
        Hours ready to enter in Xero for this month. Click a row for line
        detail.
      </p>
      <div className="table-wrap">
        <table>
          <thead>
            <tr>
              <th>Employee</th>
              <th>Group</th>
              <th>Overtime</th>
              <th>TOIL accrued</th>
              <th>TOIL taken</th>
              <th>Sickness</th>
              <th>Unpaid</th>
              <th>Parental</th>
              <th>Annual</th>
              <th>Duvet</th>
              <th>Bank hol.</th>
            </tr>
          </thead>
          <tbody>
            {withItems.map((e) => (
              <EmployeeRows
                key={e.employeeId}
                employee={e}
                open={openId === e.employeeId}
                onToggle={() =>
                  setOpenId((id) =>
                    id === e.employeeId ? null : e.employeeId
                  )
                }
              />
            ))}
          </tbody>
        </table>
      </div>
      {withoutItems.length > 0 ? (
        <p className="muted" style={{ marginTop: "1rem", marginBottom: 0 }}>
          {withoutItems.length} other employee
          {withoutItems.length === 1 ? "" : "s"} with no payroll items this
          month.
        </p>
      ) : null}
    </div>
  );
}

function EmployeeRows({
  employee,
  open,
  onToggle,
}: {
  employee: PayrollEmployeeRow;
  open: boolean;
  onToggle: () => void;
}) {
  return (
    <>
      <tr
        className="payroll-row"
        onClick={onToggle}
        style={{ cursor: "pointer" }}
      >
        <td>
          <Link
            href={`/people/${employee.employeeId}`}
            onClick={(e) => e.stopPropagation()}
          >
            {employee.name}
          </Link>
          <div className="muted">{employee.email}</div>
        </td>
        <td>{employee.payrollGroupName ?? "—"}</td>
        <td>{hoursLabel(employee.overtimeHours)}</td>
        <td>{hoursLabel(employee.toilAccruedHours)}</td>
        <td>{hoursLabel(employee.toilTakenHours)}</td>
        <td>{hoursLabel(employee.sicknessHours)}</td>
        <td>{hoursLabel(employee.unpaidLeaveHours)}</td>
        <td>{hoursLabel(employee.parentalLeaveHours)}</td>
        <td>{hoursLabel(employee.annualLeaveHours)}</td>
        <td>{hoursLabel(employee.duvetDayHours)}</td>
        <td>{hoursLabel(employee.bankHolidayHours)}</td>
      </tr>
      {open ? (
        <tr className="payroll-detail-row">
          <td colSpan={11}>
            <LineItems lines={employee.lines} />
          </td>
        </tr>
      ) : null}
    </>
  );
}

function LineItems({ lines }: { lines: PayrollLineItem[] }) {
  if (lines.length === 0) {
    return <p className="muted">No line items.</p>;
  }
  return (
    <div className="table-wrap">
      <table>
        <thead>
          <tr>
            <th>Date</th>
            <th>End</th>
            <th>Xero type</th>
            <th>Hours</th>
            <th>Description</th>
          </tr>
        </thead>
        <tbody>
          {lines.map((line) => (
            <tr key={`${line.kind}-${line.sourceId}`}>
              <td>{line.date}</td>
              <td>{line.endDate !== line.date ? line.endDate : "—"}</td>
              <td>{line.xeroType}</td>
              <td>{line.hours}</td>
              <td>{line.description}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
