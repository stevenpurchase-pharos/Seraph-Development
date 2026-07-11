import Link from "next/link";
import { redirect } from "next/navigation";
import { AppShell } from "@/components/AppShell";
import { getSession } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { getTeamMemberIds } from "@/lib/team";
import { roleAtLeast, USER_ROLE_LABELS, type UserRole } from "@pharos-hr/shared";
import { format } from "date-fns";

export default async function PeoplePage() {
  const session = await getSession();
  if (!session) redirect("/login");

  const isHr = roleAtLeast(session.role, "hr_admin");
  const isManager = roleAtLeast(session.role, "manager");
  const teamIds = isManager
    ? await getTeamMemberIds(session.id, session.organizationId)
    : [];

  const people = await prisma.user.findMany({
    where: isHr
      ? { organizationId: session.organizationId, archivedAt: null }
      : isManager
        ? {
            organizationId: session.organizationId,
            archivedAt: null,
            id: { in: [...teamIds, session.id] },
          }
        : { id: session.id },
    include: {
      manager: { select: { name: true } },
      contract: true,
    },
    orderBy: { name: "asc" },
  });

  return (
    <AppShell active="/people">
      <div className="page-header">
        <div>
          <h1>People</h1>
          <p>
            {isHr
              ? "Everyone in this organisation — open a person for full details."
              : isManager
                ? "Your team — open anyone for their details page."
                : "Your profile and contract."}
          </p>
        </div>
      </div>

      <div className="card">
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Name</th>
                <th>Type</th>
                <th>Role</th>
                <th>Manager</th>
                <th>FTE</th>
                <th>Pro-rata holiday</th>
                <th>Start</th>
              </tr>
            </thead>
            <tbody>
              {people.map((p) => (
                <tr key={p.id}>
                  <td>
                    <Link href={`/people/${p.id}`}>
                      <strong>{p.name}</strong>
                    </Link>
                    <div className="muted">{p.email}</div>
                    {p.jobTitle ? <div className="muted">{p.jobTitle}</div> : null}
                  </td>
                  <td>
                    <span className="badge">
                      {p.isEmployee ? "Employee" : "Software user"}
                    </span>
                  </td>
                  <td>{USER_ROLE_LABELS[p.role as UserRole]}</td>
                  <td>{p.manager?.name ?? "—"}</td>
                  <td>{p.isEmployee ? p.fte : "—"}</td>
                  <td>{p.isEmployee ? p.contract?.proRataHolidayDays ?? "—" : "—"}</td>
                  <td>
                    {p.isEmployee && p.startDate
                      ? format(p.startDate, "dd MMM yyyy")
                      : "—"}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </AppShell>
  );
}
