import { NextResponse } from "next/server";
import { getSession } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { findOverlappingAbsence } from "@/lib/absences";
import { getExcludedBankHolidayKeys } from "@/lib/bankHolidays";
import { getTeamMemberIds } from "@/lib/team";
import { getToilBalanceHours, roundHours } from "@/lib/toil";
import {
  countWorkingDays,
  parseLocalDate,
  parseWorkDaysMask,
  roleAtLeast,
} from "@pharos-hr/shared";

export async function POST(request: Request) {
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = await request.json();
  const type = String(body.type ?? "");
  const startDate = parseLocalDate(String(body.startDate ?? ""));
  const endDate = parseLocalDate(String(body.endDate ?? ""));
  const reason = body.reason ? String(body.reason) : null;

  if (!type || !startDate || !endDate) {
    return NextResponse.json({ error: "Invalid absence details" }, { status: 400 });
  }
  if (type === "bank_holiday") {
    return NextResponse.json(
      { error: "Bank holidays are managed automatically" },
      { status: 400 }
    );
  }
  if (endDate < startDate) {
    return NextResponse.json(
      { error: "End date must be on or after start date" },
      { status: 400 }
    );
  }

  const user = await prisma.user.findUnique({ where: { id: session.id } });
  if (!user?.isEmployee) {
    return NextResponse.json(
      { error: "Only employee accounts can request absences" },
      { status: 400 }
    );
  }

  const workDays = parseWorkDaysMask(user.workDaysMask);
  const excluded = await getExcludedBankHolidayKeys(session.id);
  const days = countWorkingDays(startDate, endDate, workDays, excluded);
  if (days <= 0) {
    return NextResponse.json(
      { error: "No working days in that date range for your working pattern" },
      { status: 400 }
    );
  }

  const dayHours = user.hoursPerDay && user.hoursPerDay > 0 ? user.hoursPerDay : 7.5;
  const toilHoursNeeded = roundHours(days * dayHours);

  if (type === "toil") {
    const balance = await getToilBalanceHours(session.id);
    if (toilHoursNeeded > balance) {
      return NextResponse.json(
        {
          error: `Not enough TOIL balance. Need ${toilHoursNeeded}h, have ${roundHours(balance)}h.`,
        },
        { status: 400 }
      );
    }
  }

  const overlap = await findOverlappingAbsence({
    employeeId: session.id,
    organizationId: session.organizationId,
    startDate,
    endDate,
  });
  if (overlap) {
    return NextResponse.json(
      {
        error: `Those dates overlap an existing ${overlap.status.replaceAll("_", " ")} request (${overlap.startDate.toISOString().slice(0, 10)} – ${overlap.endDate.toISOString().slice(0, 10)}).`,
      },
      { status: 409 }
    );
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

  if (type === "toil") {
    await prisma.toilEntry.create({
      data: {
        organizationId: session.organizationId,
        employeeId: session.id,
        entryType: "booking",
        hours: toilHoursNeeded,
        note: reason ?? `TOIL time off (${days} day${days === 1 ? "" : "s"})`,
        status: "pending",
        workedAt: startDate,
        absenceId: created.id,
      },
    });
  }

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
