import Link from "next/link";
import { redirect } from "next/navigation";
import { AppShell } from "@/components/AppShell";
import { AbsenceActions, AbsenceRequestForm } from "@/components/AbsenceWidgets";
import { getSession } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { getTeamMemberIds } from "@/lib/team";
import { getToilBalanceHours, roundHours } from "@/lib/toil";
import {
  ABSENCE_TYPE_LABELS,
  formatAbsenceDuration,
  roleAtLeast,
  type AbsenceType,
} from "@pharos-hr/shared";
import { format } from "date-fns";

export default async function AbsencesPage({
  searchParams,
}: {
  searchParams: Promise<{ status?: string }>;
}) {
  const session = await getSession();
  if (!session) redirect("/login");

  const params = await searchParams;
  const statusFilter = params.status;

  const isHr = roleAtLeast(session.role, "hr_admin");
  const isManager = roleAtLeast(session.role, "manager");
  const teamIds = isManager
    ? await getTeamMemberIds(session.id, session.organizationId)
    : [];

  const me = await prisma.user.findUnique({ where: { id: session.id } });
  const org = await prisma.organization.findUniqueOrThrow({
    where: { id: session.organizationId },
    select: { duvetDaysEnabled: true },
  });
  const toilBalanceHours = roundHours(await getToilBalanceHours(session.id));

  const absences = await prisma.absenceRequest.findMany({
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
    include: { employee: true, decidedBy: true },
    orderBy: { createdAt: "desc" },
  });

  return (
    <AppShell active="/absences">
      <div className="page-header">
        <div>
          <h1>Absences</h1>
          <p>
            Working days follow each person’s pattern. Book TOIL against your
            accrued balance. Pending leave can be removed by the employee;
            cancelling approved leave needs a manager.
          </p>
        </div>
        <div className="btn-row">
          <a className="btn secondary" href="/absences">
            All
          </a>
          <a className="btn secondary" href="/absences?status=pending">
            Pending
          </a>
          <a className="btn secondary" href="/absences?status=approved">
            Approved
          </a>
          <a
            className="btn secondary"
            href="/absences?status=cancellation_pending"
          >
            Cancel requests
          </a>
        </div>
      </div>

      {me?.isEmployee ? (
        <AbsenceRequestForm
          workDaysMask={me.workDaysMask}
          toilBalanceHours={toilBalanceHours}
          hoursPerDay={me.hoursPerDay && me.hoursPerDay > 0 ? me.hoursPerDay : 7.5}
          duvetDaysEnabled={org.duvetDaysEnabled}
        />
      ) : (
        <div className="card" style={{ marginBottom: "1.25rem" }}>
          <p className="muted" style={{ margin: 0 }}>
            Software-only accounts cannot request absences.
          </p>
        </div>
      )}

      <div className="card">
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Employee</th>
                <th>Type</th>
                <th>Dates</th>
                <th>Duration</th>
                <th>Status</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {absences.map((a) => {
                const canDecide =
                  a.employeeId !== session.id &&
                  a.type !== "bank_holiday" &&
                  (isHr || (isManager && teamIds.includes(a.employeeId)));
                return (
                  <tr key={a.id}>
                    <td>
                      <Link href={`/people/${a.employeeId}`}>
                        {a.employee.name}
                      </Link>
                    </td>
                    <td>{ABSENCE_TYPE_LABELS[a.type as AbsenceType]}</td>
                    <td>
                      {format(a.startDate, "dd MMM yyyy")}
                      {a.startDate.getTime() !== a.endDate.getTime() ? (
                        <> – {format(a.endDate, "dd MMM yyyy")}</>
                      ) : null}
                      {a.startTime && a.endTime ? (
                        <div className="muted">
                          {a.startTime}–{a.endTime}
                        </div>
                      ) : null}
                      {a.reason ? (
                        <div className="muted">{a.reason}</div>
                      ) : null}
                    </td>
                    <td>{formatAbsenceDuration(a.days, a.hours)}</td>
                    <td>
                      <span className={`badge ${a.status}`}>
                        {a.status.replaceAll("_", " ")}
                      </span>
                      {a.decidedBy ? (
                        <div className="muted">by {a.decidedBy.name}</div>
                      ) : null}
                    </td>
                    <td>
                      {a.type === "bank_holiday" ? (
                        <span className="muted">Auto bank holiday</span>
                      ) : (
                        <AbsenceActions
                          absenceId={a.id}
                          status={a.status}
                          isOwner={a.employeeId === session.id}
                          canDecide={canDecide}
                        />
                      )}
                    </td>
                  </tr>
                );
              })}
              {absences.length === 0 ? (
                <tr>
                  <td colSpan={6} className="muted">
                    No absences match this filter.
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
