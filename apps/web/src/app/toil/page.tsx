import { redirect } from "next/navigation";
import Link from "next/link";
import { format } from "date-fns";
import { AppShell } from "@/components/AppShell";
import {
  OvertimeClaimForm,
  ToilEntryActions,
  ToilStatusBadge,
} from "@/components/ToilWidgets";
import { getSession } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { getTeamMemberIds } from "@/lib/team";
import { getToilBalanceHours, roundHours } from "@/lib/toil";
import { roleAtLeast } from "@pharos-hr/shared";

export default async function ToilPage({
  searchParams,
}: {
  searchParams: Promise<{ status?: string }>;
}) {
  const session = await getSession();
  if (!session) redirect("/login");

  const params = await searchParams;
  const statusFilter = params.status;

  const me = await prisma.user.findUnique({ where: { id: session.id } });
  const isHr = roleAtLeast(session.role, "hr_admin");
  const isManager = roleAtLeast(session.role, "manager");
  const teamIds = isManager
    ? await getTeamMemberIds(session.id, session.organizationId)
    : [];

  const entries = await prisma.toilEntry.findMany({
    where: {
      organizationId: session.organizationId,
      ...(statusFilter
        ? {
            status: statusFilter as
              | "pending"
              | "approved"
              | "rejected"
              | "cancelled"
              | "cancellation_pending",
          }
        : {}),
      ...(isHr
        ? {}
        : isManager
          ? { employeeId: { in: [...teamIds, session.id] } }
          : { employeeId: session.id }),
    },
    include: {
      employee: { select: { id: true, name: true } },
      decidedBy: { select: { name: true } },
    },
    orderBy: { createdAt: "desc" },
  });

  const balanceHours = roundHours(await getToilBalanceHours(session.id));

  return (
    <AppShell active="/toil">
      <div className="page-header">
        <div>
          <h1>Overtime &amp; TOIL</h1>
          <p>
            Claim overtime for approval as paid or TOIL. Use your TOIL balance
            when booking TOIL time off under Absences.
          </p>
        </div>
        <div className="btn-row">
          <a className="btn secondary" href="/toil">
            All
          </a>
          <a className="btn secondary" href="/toil?status=pending">
            Pending
          </a>
          <a className="btn secondary" href="/toil?status=approved">
            Approved
          </a>
        </div>
      </div>

      <div className="grid" style={{ marginBottom: "1.25rem" }}>
        <div className="card">
          <div className="stat-value">{balanceHours}</div>
          <div className="stat-label">Your TOIL balance (hours)</div>
        </div>
      </div>

      {me?.isEmployee ? <OvertimeClaimForm /> : null}

      <div className="card">
        <h2>Overtime &amp; TOIL ledger</h2>
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Employee</th>
                <th>Date</th>
                <th>Hours</th>
                <th>Reason</th>
                <th>Status</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {entries.map((entry) => {
                const canDecide =
                  entry.employeeId !== session.id &&
                  (isHr ||
                    (isManager && teamIds.includes(entry.employeeId)));
                const signedHours =
                  entry.entryType === "booking" ? -entry.hours : entry.hours;
                return (
                  <tr key={entry.id}>
                    <td>
                      <Link href={`/people/${entry.employeeId}`}>
                        {entry.employee.name}
                      </Link>
                    </td>
                    <td>
                      {entry.workedAt
                        ? format(entry.workedAt, "dd MMM yyyy")
                        : format(entry.createdAt, "dd MMM yyyy")}
                    </td>
                    <td>
                      {signedHours > 0 ? "+" : ""}
                      {roundHours(signedHours)}
                    </td>
                    <td>{entry.note ?? "—"}</td>
                    <td>
                      <ToilStatusBadge
                        entryType={entry.entryType}
                        status={entry.status}
                        outcome={entry.outcome}
                      />
                      {entry.decidedBy ? (
                        <div className="muted">by {entry.decidedBy.name}</div>
                      ) : null}
                    </td>
                    <td>
                      <ToilEntryActions
                        entryId={entry.id}
                        entryType={entry.entryType}
                        status={entry.status}
                        isOwner={entry.employeeId === session.id}
                        canDecide={canDecide}
                      />
                    </td>
                  </tr>
                );
              })}
              {entries.length === 0 ? (
                <tr>
                  <td colSpan={6} className="muted">
                    No overtime or TOIL entries yet.
                  </td>
                </tr>
              ) : null}
            </tbody>
          </table>
        </div>
      </div>
    </AppShell>
  );
}
