import { NextResponse } from "next/server";
import { getSession } from "@/lib/auth";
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
  const payrollGroupId = searchParams.get("payrollGroupId")?.trim() || null;

  const run = await buildPayrollRun(
    session.organizationId,
    month,
    payrollGroupId
  );
  if (!run) {
    return NextResponse.json({ error: "Invalid month" }, { status: 400 });
  }

  return NextResponse.json({
    month: run.month,
    start: run.start.toISOString(),
    endInclusive: run.endInclusive.toISOString(),
    lastPayrollAt: run.lastPayrollAt?.toISOString() ?? null,
    totals: run.totals,
    employees: run.employees,
    lines: run.lines,
  });
}
