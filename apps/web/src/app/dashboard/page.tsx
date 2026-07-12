import { redirect } from "next/navigation";
import { AppShell } from "@/components/AppShell";
import { getSession } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { getTeamMemberIds } from "@/lib/team";
import { formatAbsenceDuration, roleAtLeast } from "@pharos-hr/shared";
import { format } from "date-fns";

export default async function DashboardPage() {
  const session = await getSession();
  if (!session) redirect("/login");

  const org = await prisma.organization.findUniqueOrThrow({
    where: { id: session.organizationId },
  });

  const isManagerView = roleAtLeast(session.role, "manager");
  const teamIds = isManagerView
    ? await getTeamMemberIds(session.id, session.organizationId)
    : [];

  const peopleFilter =
    session.role === "org_admin" || session.role === "hr_admin"
      ? { organizationId: session.organizationId, archivedAt: null }
      : isManagerView
        ? {
            organizationId: session.organizationId,
            archivedAt: null,
            id: { in: [...teamIds, session.id] },
          }
        : { id: session.id };

  const [peopleCount, pendingAbsences, myContract, recentAbsences] =
    await Promise.all([
      prisma.user.count({ where: peopleFilter }),
      prisma.absenceRequest.count({
        where: {
          organizationId: session.organizationId,
          status: "pending",
          ...(session.role === "org_admin" || session.role === "hr_admin"
            ? {}
            : isManagerView
              ? { employeeId: { in: teamIds } }
              : { employeeId: session.id }),
        },
      }),
      prisma.employeeContract.findUnique({ where: { userId: session.id } }),
      prisma.absenceRequest.findMany({
        where: {
          organizationId: session.organizationId,
          ...(session.role === "org_admin" || session.role === "hr_admin"
            ? {}
            : isManagerView
              ? { employeeId: { in: [...teamIds, session.id] } }
              : { employeeId: session.id }),
        },
        include: { employee: true },
        orderBy: { createdAt: "desc" },
        take: 8,
      }),
    ]);

  const leaveYearLabel = `${String(org.leaveYearStartDay).padStart(2, "0")}/${String(org.leaveYearStartMonth).padStart(2, "0")} → year end`;

  return (
    <AppShell active="/dashboard">
      <div className="page-header">
        <div>
          <h1>Dashboard</h1>
          <p>
            Welcome back, {session.name}. Leave year starts {leaveYearLabel} for{" "}
            {org.tradingAs ?? org.legalName}.
          </p>
        </div>
      </div>

      <div className="grid" style={{ marginBottom: "1.25rem" }}>
        <div className="card">
          <div className="stat-value">{peopleCount}</div>
          <div className="stat-label">People in view</div>
        </div>
        <div className="card">
          <div className="stat-value">{pendingAbsences}</div>
          <div className="stat-label">Pending absences</div>
        </div>
        <div className="card">
          <div className="stat-value">
            {myContract ? myContract.proRataHolidayDays : "—"}
          </div>
          <div className="stat-label">Your pro-rata holiday (days)</div>
        </div>
      </div>

      <div className="card">
        <h2>Recent absence requests</h2>
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Employee</th>
                <th>Type</th>
                <th>Dates</th>
                <th>Duration</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              {recentAbsences.map((a) => (
                <tr key={a.id}>
                  <td>{a.employee.name}</td>
                  <td>{a.type.replaceAll("_", " ")}</td>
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
                  </td>
                  <td>{formatAbsenceDuration(a.days, a.hours)}</td>
                  <td>
                    <span className={`badge ${a.status}`}>{a.status}</span>
                  </td>
                </tr>
              ))}
              {recentAbsences.length === 0 ? (
                <tr>
                  <td colSpan={5} className="muted">
                    No absence requests yet.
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
