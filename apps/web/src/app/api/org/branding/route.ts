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
    },
  });

  return NextResponse.json({ organization: org });
}
