import { redirect } from "next/navigation";
import { AppShell } from "@/components/AppShell";
import { BrandingForm } from "@/components/BrandingForm";
import { getSession } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { roleAtLeast } from "@pharos-hr/shared";

export default async function BrandingSettingsPage() {
  const session = await getSession();
  if (!session) redirect("/login");

  if (!roleAtLeast(session.role, "hr_admin")) {
    redirect("/dashboard");
  }

  const org = await prisma.organization.findUniqueOrThrow({
    where: { id: session.organizationId },
  });

  return (
    <AppShell active="/settings/branding">
      <div className="page-header">
        <div>
          <h1>Branding</h1>
          <p>Import this company’s brand for a white-label experience.</p>
        </div>
      </div>
      <BrandingForm
        initial={{
          legalName: org.legalName,
          tradingAs: org.tradingAs ?? "",
          brandName: org.brandName,
          primaryColor: org.primaryColor,
          accentColor: org.accentColor,
          leaveYearStartMonth: org.leaveYearStartMonth,
          leaveYearStartDay: org.leaveYearStartDay,
          defaultFullTimeDays: org.defaultFullTimeDays,
          duvetDaysEnabled: org.duvetDaysEnabled,
          duvetDaysPerYear: org.duvetDaysPerYear,
          lastPayrollAt: org.lastPayrollAt
            ? org.lastPayrollAt.toISOString().slice(0, 10)
            : "",
        }}
      />
    </AppShell>
  );
}
