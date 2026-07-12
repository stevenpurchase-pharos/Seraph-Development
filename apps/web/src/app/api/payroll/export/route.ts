import { NextResponse } from "next/server";
import { getSession } from "@/lib/auth";
import {
  payrollExportFilename,
  payrollLeaveCsv,
  payrollSummaryCsv,
  payrollTimesheetCsv,
} from "@/lib/payrollCsv";
import { buildPayrollRun, currentPayrollMonth } from "@/lib/payrollRun";
import { canManagePayroll } from "@pharos-hr/shared";

export async function GET(request: Request) {
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (!canManagePayroll(session.role)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const { searchParams } = new URL(request.url);
  const month = searchParams.get("month")?.trim() || currentPayrollMonth();
  const format = searchParams.get("format")?.trim() || "summary";
  const payrollGroupId = searchParams.get("payrollGroupId")?.trim() || null;

  if (!["summary", "timesheet", "leave"].includes(format)) {
    return NextResponse.json(
      { error: "format must be summary, timesheet, or leave" },
      { status: 400 }
    );
  }

  const run = await buildPayrollRun(
    session.organizationId,
    month,
    payrollGroupId
  );
  if (!run) {
    return NextResponse.json({ error: "Invalid month" }, { status: 400 });
  }

  const csv =
    format === "timesheet"
      ? payrollTimesheetCsv(run)
      : format === "leave"
        ? payrollLeaveCsv(run)
        : payrollSummaryCsv(run);

  const filename = payrollExportFilename(
    run.month,
    format as "summary" | "timesheet" | "leave"
  );

  return new NextResponse(csv, {
    status: 200,
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="${filename}"`,
      "Cache-Control": "no-store",
    },
  });
}
