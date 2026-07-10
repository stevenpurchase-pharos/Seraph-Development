import { redirect } from "next/navigation";
import { AppShell } from "@/components/AppShell";
import { AbsenceActions, AbsenceRequestForm } from "@/components/AbsenceWidgets";
import { getSession } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { getTeamMemberIds } from "@/lib/team";
import {
  ABSENCE_TYPE_LABELS,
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

  const absences = await prisma.absenceRequest.findMany({
    where: {
      organizationId: session.organizationId,
      ...(statusFilter ? { status: statusFilter as "pending" | "approved" | "rejected" | "cancelled" } : {}),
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
          <p>Request leave and approve team absences.</p>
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
        </div>
      </div>

      <AbsenceRequestForm />

      <div className="card">
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Employee</th>
                <th>Type</th>
                <th>Dates</th>
                <th>Days</th>
                <th>Status</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {absences.map((a) => {
                const canDecide =
                  a.status === "pending" &&
                  a.employeeId !== session.id &&
                  (isHr || (isManager && teamIds.includes(a.employeeId)));
                return (
                  <tr key={a.id}>
                    <td>{a.employee.name}</td>
                    <td>{ABSENCE_TYPE_LABELS[a.type as AbsenceType]}</td>
                    <td>
                      {format(a.startDate, "dd MMM yyyy")} –{" "}
                      {format(a.endDate, "dd MMM yyyy")}
                      {a.reason ? (
                        <div className="muted">{a.reason}</div>
                      ) : null}
                    </td>
                    <td>{a.days}</td>
                    <td>
                      <span className={`badge ${a.status}`}>{a.status}</span>
                      {a.decidedBy ? (
                        <div className="muted">by {a.decidedBy.name}</div>
                      ) : null}
                    </td>
                    <td>
                      <AbsenceActions absenceId={a.id} canDecide={canDecide} />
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
