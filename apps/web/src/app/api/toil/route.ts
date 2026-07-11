import { NextResponse } from "next/server";
import { getSession } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { getTeamMemberIds } from "@/lib/team";
import { getToilBalanceHours, roundHours } from "@/lib/toil";
import { parseLocalDate, roleAtLeast } from "@pharos-hr/shared";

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

  const entries = await prisma.toilEntry.findMany({
    where: {
      organizationId: session.organizationId,
      ...(isHr
        ? {}
        : isManager
          ? { employeeId: { in: [...teamIds, session.id] } }
          : { employeeId: session.id }),
    },
    include: {
      employee: { select: { id: true, name: true, email: true } },
      decidedBy: { select: { id: true, name: true } },
    },
    orderBy: { createdAt: "desc" },
  });

  const balanceHours = await getToilBalanceHours(session.id);

  return NextResponse.json({ entries, balanceHours: roundHours(balanceHours) });
}

export async function POST(request: Request) {
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const user = await prisma.user.findUnique({ where: { id: session.id } });
  if (!user?.isEmployee) {
    return NextResponse.json(
      { error: "Only employee accounts can claim overtime" },
      { status: 400 }
    );
  }

  const body = await request.json();
  const hours = roundHours(Number(body.hours));
  const note = String(body.note ?? "").trim();
  const workedAt = parseLocalDate(String(body.workedAt ?? ""));

  if (!(hours > 0) || !note || !workedAt) {
    return NextResponse.json(
      { error: "Date worked, hours, and reason are required" },
      { status: 400 }
    );
  }

  const created = await prisma.toilEntry.create({
    data: {
      organizationId: session.organizationId,
      employeeId: session.id,
      entryType: "claim",
      hours,
      note,
      workedAt,
      status: "pending",
    },
  });

  return NextResponse.json({ entry: created });
}
