import { redirect } from "next/navigation";
import { AppShell } from "@/components/AppShell";
import { DepartmentsManager } from "@/components/DepartmentsManager";
import { getSession } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { canManageDepartments } from "@pharos-hr/shared";

export default async function DepartmentsSettingsPage() {
  const session = await getSession();
  if (!session) redirect("/login");

  if (!canManageDepartments(session.role)) {
    redirect("/dashboard");
  }

  const departments = await prisma.department.findMany({
    where: {
      organizationId: session.organizationId,
      archivedAt: null,
    },
    orderBy: { name: "asc" },
    include: { _count: { select: { users: true } } },
  });

  return (
    <AppShell active="/settings/departments">
      <div className="page-header">
        <div>
          <h1>Departments</h1>
          <p>
            Organise people into departments. Each department has its own
            organogram view.
          </p>
        </div>
      </div>
      <DepartmentsManager
        initialDepartments={departments.map((d) => ({
          id: d.id,
          name: d.name,
          code: d.code,
          userCount: d._count.users,
        }))}
      />
    </AppShell>
  );
}
