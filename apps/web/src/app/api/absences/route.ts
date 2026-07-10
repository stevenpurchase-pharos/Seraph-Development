import { NextResponse } from "next/server";
import { getSession } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { getTeamMemberIds } from "@/lib/team";
import { roleAtLeast } from "@pharos-hr/shared";

export async function POST(request: Request) {
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = await request.json();
  const type = String(body.type ?? "");
  const startDate = new Date(String(body.startDate));
  const endDate = new Date(String(body.endDate));
  const days = Number(body.days);
  const reason = body.reason ? String(body.reason) : null;

  if (!type || Number.isNaN(startDate.getTime()) || Number.isNaN(endDate.getTime()) || !(days > 0)) {
    return NextResponse.json({ error: "Invalid absence details" }, { status: 400 });
  }

  const created = await prisma.absenceRequest.create({
    data: {
      organizationId: session.organizationId,
      employeeId: session.id,
      type: type as "annual_leave",
      startDate,
      endDate,
      days,
      reason,
      status: "pending",
    },
  });

  return NextResponse.json({ absence: created });
}

export async function GET() {
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const isHr = roleAtLeast(session.role, "hr_admin");
  const isManager = roleAtLeast(session.role, "manager");
  const teamIds = isManager
    ? await getTeamMemberIds(session.id, session.organizationId)
    : [];

  const absences = await prisma.absenceRequest.findMany({
    where: {
      organizationId: session.organizationId,
      ...(isHr
        ? {}
        : isManager
          ? { employeeId: { in: [...teamIds, session.id] } }
          : { employeeId: session.id }),
    },
    include: { employee: { select: { id: true, name: true, email: true } } },
    orderBy: { createdAt: "desc" },
  });

  return NextResponse.json({ absences });
}
