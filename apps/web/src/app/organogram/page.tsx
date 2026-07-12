import { redirect } from "next/navigation";
import Link from "next/link";
import { AppShell } from "@/components/AppShell";
import { OrganogramBoard } from "@/components/OrganogramBoard";
import { getSession } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { getTeamMemberIds } from "@/lib/team";
import { canEditOrganogram, roleAtLeast } from "@pharos-hr/shared";

export default async function OrganogramPage({
  searchParams,
}: {
  searchParams: Promise<{ department?: string }>;
}) {
  const session = await getSession();
  if (!session) redirect("/login");

  const params = await searchParams;
  const departmentFilter = params.department ?? "all";

  const isHr = roleAtLeast(session.role, "hr_admin");
  const isManager = roleAtLeast(session.role, "manager");
  const canEdit = canEditOrganogram(session.role);
  const teamIds = isManager
    ? await getTeamMemberIds(session.id, session.organizationId)
    : [];

  const departments = await prisma.department.findMany({
    where: {
      organizationId: session.organizationId,
      archivedAt: null,
    },
    orderBy: { name: "asc" },
  });

  const people = await prisma.user.findMany({
    where: {
      organizationId: session.organizationId,
      archivedAt: null,
      isEmployee: true,
      ...(isHr
        ? {}
        : isManager
          ? { id: { in: [...teamIds, session.id] } }
          : { id: session.id }),
      ...(departmentFilter === "unassigned"
        ? { departmentId: null }
        : departmentFilter !== "all"
          ? { departmentId: departmentFilter }
          : {}),
    },
    select: {
      id: true,
      name: true,
      jobTitle: true,
      photoPath: true,
      principalPlaceOfWork: true,
      managerId: true,
      departmentId: true,
      department: { select: { name: true } },
    },
    orderBy: { name: "asc" },
  });

  const departmentLabel =
    departmentFilter === "all"
      ? "All departments"
      : departmentFilter === "unassigned"
        ? "No department"
        : (departments.find((d) => d.id === departmentFilter)?.name ??
          "Department");

  // When filtering to one department, only show manager links within that set
  const visibleIds = new Set(people.map((p) => p.id));
  const boardPeople = people.map((p) => ({
    id: p.id,
    name: p.name,
    jobTitle: p.jobTitle,
    photoPath: p.photoPath,
    principalPlaceOfWork: p.principalPlaceOfWork,
    managerId:
      p.managerId && visibleIds.has(p.managerId) ? p.managerId : null,
    departmentId: p.departmentId,
    departmentName: p.department?.name ?? null,
  }));

  return (
    <AppShell active="/organogram">
      <div className="page-header">
        <div>
          <h1>Organogram</h1>
          <p>
            Company structure by department. Cards show photo, name, job title,
            and where people are based.
            {canEdit
              ? " Click a card to open their profile, or drag to change reporting lines."
              : " Click a card to open their profile."}
          </p>
        </div>
      </div>

      <div className="btn-row" style={{ marginBottom: "1.25rem" }}>
        <Link
          className={`btn secondary${departmentFilter === "all" ? " active-filter" : ""}`}
          href="/organogram"
        >
          All
        </Link>
        {departments.map((d) => (
          <Link
            key={d.id}
            className={`btn secondary${departmentFilter === d.id ? " active-filter" : ""}`}
            href={`/organogram?department=${d.id}`}
          >
            {d.name}
          </Link>
        ))}
        <Link
          className={`btn secondary${departmentFilter === "unassigned" ? " active-filter" : ""}`}
          href="/organogram?department=unassigned"
        >
          Unassigned
        </Link>
      </div>

      <div className="card">
        <OrganogramBoard
          people={boardPeople}
          canEdit={canEdit}
          departmentLabel={departmentLabel}
        />
      </div>
    </AppShell>
  );
}
