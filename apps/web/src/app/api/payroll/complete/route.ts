import { NextResponse } from "next/server";
import { getSession } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { monthEndFromPayrollMonth } from "@/lib/payrollRun";
import { canManagePayroll } from "@pharos-hr/shared";

export async function POST(request: Request) {
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (!canManagePayroll(session.role)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const body = await request.json();
  const month = String(body.month ?? "").trim();
  const end = monthEndFromPayrollMonth(month);
  if (!end) {
    return NextResponse.json(
      { error: "Invalid month (use YYYY-MM)" },
      { status: 400 }
    );
  }

  const org = await prisma.organization.update({
    where: { id: session.organizationId },
    data: { lastPayrollAt: end },
    select: { lastPayrollAt: true },
  });

  return NextResponse.json({
    lastPayrollAt: org.lastPayrollAt?.toISOString() ?? null,
    month,
  });
}
