import Link from "next/link";
import { redirect } from "next/navigation";
import { format } from "date-fns";
import { AppShell } from "@/components/AppShell";
import {
  PayrollRunActions,
  PayrollSummaryTable,
} from "@/components/PayrollRunPanel";
import { getSession } from "@/lib/auth";
import { prisma } from "@/lib/db";
import {
  buildPayrollRun,
  currentPayrollMonth,
  parsePayrollMonth,
} from "@/lib/payrollRun";
import { canManagePayroll, XERO_PAY_ITEM_LABELS } from "@pharos-hr/shared";

export default async function PayrollPage({
  searchParams,
}: {
  searchParams: Promise<{ month?: string; payrollGroupId?: string }>;
}) {
  const session = await getSession();
  if (!session) redirect("/login");
  if (!canManagePayroll(session.role)) redirect("/dashboard");

  const params = await searchParams;
  const monthParam = params.month?.trim() || currentPayrollMonth();
  const bounds = parsePayrollMonth(monthParam);
  const month = bounds?.month ?? currentPayrollMonth();
  const payrollGroupId = params.payrollGroupId?.trim() || "";

  const groups = await prisma.payrollGroup.findMany({
    where: {
      organizationId: session.organizationId,
      archivedAt: null,
    },
    orderBy: { name: "asc" },
    select: { id: true, name: true, code: true },
  });

  const run = await buildPayrollRun(
    session.organizationId,
    month,
    payrollGroupId || null
  );
  if (!run) redirect("/payroll");

  const filterQuery = (next: {
    month?: string;
    payrollGroupId?: string | null;
  }) => {
    const q = new URLSearchParams();
    q.set("month", next.month ?? month);
    const group =
      next.payrollGroupId === undefined
        ? payrollGroupId
        : next.payrollGroupId ?? "";
    if (group) q.set("payrollGroupId", group);
    return `/payroll?${q.toString()}`;
  };

  return (
    <AppShell active="/payroll">
      <div className="page-header">
        <div>
          <h1>Payroll</h1>
          <p>
            Monthly checklist for updating Xero Payroll — overtime, TOIL,
            sickness, and other leave. Configure groups under{" "}
            <Link href="/settings/payroll-groups">Payroll groups</Link>.
          </p>
        </div>
      </div>

      <form className="card" style={{ marginBottom: "1.25rem" }} method="get">
        <h2>Pay period</h2>
        <div className="form-grid">
          <div>
            <label htmlFor="month">Month</label>
            <input
              id="month"
              name="month"
              type="month"
              defaultValue={month}
              required
            />
          </div>
          <div>
            <label htmlFor="payrollGroupId">Payroll group</label>
            <select
              id="payrollGroupId"
              name="payrollGroupId"
              defaultValue={payrollGroupId}
            >
              <option value="">All groups</option>
              {groups.map((g) => (
                <option key={g.id} value={g.id}>
                  {g.code ? `${g.name} (${g.code})` : g.name}
                </option>
              ))}
            </select>
          </div>
        </div>
        <button className="btn" type="submit">
          Run payroll view
        </button>
      </form>

      <div className="grid" style={{ marginBottom: "1.25rem" }}>
        <div className="card">
          <div className="stat-label">Period</div>
          <div className="stat-value" style={{ fontSize: "1.35rem" }}>
            {format(run.start, "MMM yyyy")}
          </div>
          <p className="muted" style={{ marginBottom: 0 }}>
            {format(run.start, "dd MMM")} –{" "}
            {format(run.endInclusive, "dd MMM yyyy")}
          </p>
        </div>
        <div className="card">
          <div className="stat-label">People with items</div>
          <div className="stat-value">{run.totals.employeesWithItems}</div>
          <p className="muted" style={{ marginBottom: 0 }}>
            of {run.employees.length} employees in view
          </p>
        </div>
        <div className="card">
          <div className="stat-label">Paid overtime</div>
          <div className="stat-value">{run.totals.overtimeHours}</div>
          <p className="muted" style={{ marginBottom: 0 }}>hours</p>
        </div>
        <div className="card">
          <div className="stat-label">Sickness</div>
          <div className="stat-value">{run.totals.sicknessHours}</div>
          <p className="muted" style={{ marginBottom: 0 }}>hours</p>
        </div>
      </div>

      <PayrollRunActions
        month={run.month}
        payrollGroupId={payrollGroupId}
        lastPayrollAtLabel={
          run.lastPayrollAt
            ? format(run.lastPayrollAt, "dd MMM yyyy")
            : null
        }
      />

      <PayrollSummaryTable employees={run.employees} />

      <div className="card" style={{ marginTop: "1.25rem" }}>
        <h2>Default Xero type names</h2>
        <p className="muted">
          CSV “type” columns use these labels. Rename pay items in Xero to
          match, or ask HR to align Pharos defaults later.
        </p>
        <ul className="muted" style={{ marginBottom: 0 }}>
          <li>Overtime → {XERO_PAY_ITEM_LABELS.overtime}</li>
          <li>TOIL taken → {XERO_PAY_ITEM_LABELS.toilTaken}</li>
          <li>Sickness → {XERO_PAY_ITEM_LABELS.sickness}</li>
          <li>Annual / duvet → {XERO_PAY_ITEM_LABELS.annualLeave}</li>
          <li>Unpaid → {XERO_PAY_ITEM_LABELS.unpaidLeave}</li>
          <li>Parental → {XERO_PAY_ITEM_LABELS.parentalLeave}</li>
          <li>Bank holiday → {XERO_PAY_ITEM_LABELS.bankHoliday}</li>
        </ul>
        <p className="muted" style={{ marginTop: "0.75rem", marginBottom: 0 }}>
          Quick links:{" "}
          <Link href={filterQuery({ month })}>This month</Link>
          {" · "}
          <Link href="/settings/payroll-groups">Manage groups</Link>
        </p>
      </div>
    </AppShell>
  );
}
