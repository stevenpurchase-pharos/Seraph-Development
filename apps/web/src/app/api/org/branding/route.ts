import { NextResponse } from "next/server";
import { getSession } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { roleAtLeast } from "@pharos-hr/shared";

export async function PUT(request: Request) {
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (!roleAtLeast(session.role, "hr_admin")) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const body = await request.json();
  const legalName = String(body.legalName ?? "").trim();
  const brandName = String(body.brandName ?? "").trim();
  const tradingAs = String(body.tradingAs ?? "").trim() || null;
  const primaryColor = String(body.primaryColor ?? "#0B3D4A");
  const accentColor = String(body.accentColor ?? "#2EC4B6");
  const leaveYearStartMonth = Number(body.leaveYearStartMonth);
  const leaveYearStartDay = Number(body.leaveYearStartDay);
  const defaultFullTimeDays = Number(body.defaultFullTimeDays);
  const duvetDaysEnabled = Boolean(body.duvetDaysEnabled);
  const duvetDaysPerYear = Number(body.duvetDaysPerYear);
  const lastPayrollRaw = String(body.lastPayrollAt ?? "").trim();
  const lastPayrollAt = lastPayrollRaw
    ? new Date(`${lastPayrollRaw}T12:00:00`)
    : null;

  if (!legalName || !brandName) {
    return NextResponse.json({ error: "Legal name and brand name required" }, { status: 400 });
  }
  if (
    leaveYearStartMonth < 1 ||
    leaveYearStartMonth > 12 ||
    leaveYearStartDay < 1 ||
    leaveYearStartDay > 31
  ) {
    return NextResponse.json({ error: "Invalid leave year dates" }, { status: 400 });
  }
  if (duvetDaysEnabled && !(duvetDaysPerYear >= 0)) {
    return NextResponse.json(
      { error: "Invalid duvet days entitlement" },
      { status: 400 }
    );
  }
  if (lastPayrollRaw && Number.isNaN(lastPayrollAt?.getTime())) {
    return NextResponse.json(
      { error: "Invalid last payroll date" },
      { status: 400 }
    );
  }

  const org = await prisma.organization.update({
    where: { id: session.organizationId },
    data: {
      legalName,
      tradingAs,
      brandName,
      primaryColor,
      accentColor,
      leaveYearStartMonth,
      leaveYearStartDay,
      defaultFullTimeDays: defaultFullTimeDays > 0 ? defaultFullTimeDays : 28,
      duvetDaysEnabled,
      duvetDaysPerYear: duvetDaysEnabled
        ? Math.max(0, duvetDaysPerYear)
        : 0,
      lastPayrollAt,
    },
  });

  return NextResponse.json({ organization: org });
}
