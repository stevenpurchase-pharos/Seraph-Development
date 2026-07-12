import { redirect } from "next/navigation";
import { AppShell } from "@/components/AppShell";
import { PayrollGroupsManager } from "@/components/PayrollGroupsManager";
import { getSession } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { canManagePayroll } from "@pharos-hr/shared";

export default async function PayrollGroupsSettingsPage() {
  const session = await getSession();
  if (!session) redirect("/login");

  if (!canManagePayroll(session.role)) {
    redirect("/dashboard");
  }

  const groups = await prisma.payrollGroup.findMany({
    where: {
      organizationId: session.organizationId,
      archivedAt: null,
    },
    orderBy: { name: "asc" },
    include: { _count: { select: { users: true } } },
  });

  return (
    <AppShell active="/settings/payroll-groups">
      <div className="page-header">
        <div>
          <h1>Payroll groups</h1>
          <p>
            Set up payroll groups for this company. Assign people to a group on
            their personal details.
          </p>
        </div>
      </div>
      <PayrollGroupsManager
        initialGroups={groups.map((g) => ({
          id: g.id,
          name: g.name,
          code: g.code,
          userCount: g._count.users,
        }))}
      />
    </AppShell>
  );
}
