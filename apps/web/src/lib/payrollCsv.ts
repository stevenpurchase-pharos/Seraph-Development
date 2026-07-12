import type { PayrollLineItem, PayrollRun } from "./payrollRun";

function csvEscape(value: string | number | null | undefined): string {
  const text = value == null ? "" : String(value);
  if (/[",\r\n]/.test(text)) {
    return `"${text.replaceAll('"', '""')}"`;
  }
  return text;
}

function toCsv(rows: (string | number)[][]): string {
  const body = rows.map((row) => row.map(csvEscape).join(",")).join("\r\n");
  // UTF-8 BOM helps Excel open the file correctly
  return `\uFEFF${body}\r\n`;
}

export function payrollSummaryCsv(run: PayrollRun): string {
  const header = [
    "full_name",
    "email",
    "payroll_group",
    "overtime_hours",
    "toil_accrued_hours",
    "toil_taken_hours",
    "sickness_hours",
    "unpaid_leave_hours",
    "parental_leave_hours",
    "annual_leave_hours",
    "duvet_day_hours",
    "bank_holiday_hours",
  ];

  const rows = run.employees
    .filter((e) => e.hasItems)
    .map((e) => [
      e.name,
      e.email,
      e.payrollGroupName ?? "",
      e.overtimeHours,
      e.toilAccruedHours,
      e.toilTakenHours,
      e.sicknessHours,
      e.unpaidLeaveHours,
      e.parentalLeaveHours,
      e.annualLeaveHours,
      e.duvetDayHours,
      e.bankHolidayHours,
    ]);

  return toCsv([header, ...rows]);
}

/** UpSheets-style timesheet lines — paid overtime only. */
export function payrollTimesheetCsv(run: PayrollRun): string {
  const header = ["full_name", "email", "date", "hours", "type", "description"];
  const rows = run.lines
    .filter((line) => line.kind === "overtime_paid")
    .map((line) => lineToTimesheetRow(line));
  return toCsv([header, ...rows]);
}

/** UpSheets-style leave lines — absences (including TOIL taken). */
export function payrollLeaveCsv(run: PayrollRun): string {
  const header = [
    "full_name",
    "email",
    "date",
    "end_date",
    "hours",
    "type",
    "description",
  ];
  const rows = run.lines
    .filter((line) => line.kind === "absence")
    .map((line) => [
      line.employeeName,
      line.employeeEmail,
      line.date,
      line.endDate,
      line.hours,
      line.xeroType,
      line.description,
    ]);
  return toCsv([header, ...rows]);
}

function lineToTimesheetRow(line: PayrollLineItem): (string | number)[] {
  return [
    line.employeeName,
    line.employeeEmail,
    line.date,
    line.hours,
    line.xeroType,
    line.description,
  ];
}

export function payrollExportFilename(
  month: string,
  format: "summary" | "timesheet" | "leave"
): string {
  return `pharos-payroll-${month}-${format}.csv`;
}
