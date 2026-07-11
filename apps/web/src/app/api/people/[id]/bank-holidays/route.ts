import { NextResponse } from "next/server";
import { getSession } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { syncBankHolidayDeductions } from "@/lib/bankHolidays";
import { canViewPerson, getTeamMemberIds } from "@/lib/team";
import {
  parseLocalDate,
  roleAtLeast,
  toDateKey,
  UK_BANK_HOLIDAYS,
} from "@pharos-hr/shared";

async function canManage(
  session: { id: string; role: string; organizationId: string },
  employeeId: string
) {
  if (roleAtLeast(session.role as "hr_admin", "hr_admin")) return true;
  if (!roleAtLeast(session.role as "manager", "manager")) return false;
  const team = await getTeamMemberIds(session.id, session.organizationId);
  return team.includes(employeeId);
}

/** Remove bank-holiday deduction because the employee worked that day. */
export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await context.params;
  if (!(await canViewPerson(session, id))) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }
  if (!(await canManage(session, id))) {
    return NextResponse.json(
      { error: "Only a manager can remove a bank holiday deduction" },
      { status: 403 }
    );
  }

  const body = await request.json();
  const dateStr = String(body.date ?? "");
  const holiday = UK_BANK_HOLIDAYS.find((h) => h.date === dateStr);
  const date = parseLocalDate(dateStr);
  if (!holiday || !date) {
    return NextResponse.json({ error: "Unknown bank holiday" }, { status: 400 });
  }

  const user = await prisma.user.findFirst({
    where: { id, organizationId: session.organizationId, isEmployee: true },
  });
  if (!user) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }
  if (user.worksBankHolidays) {
    return NextResponse.json(
      { error: "This employee already works bank holidays — nothing to remove" },
      { status: 400 }
    );
  }

  await prisma.bankHolidayOverride.upsert({
    where: {
      userId_holidayDate: {
        userId: id,
        holidayDate: date,
      },
    },
    create: {
      userId: id,
      holidayDate: date,
      holidayName: holiday.name,
      note: body.note ? String(body.note) : "Worked this bank holiday",
      createdById: session.id,
    },
    update: {
      holidayName: holiday.name,
      note: body.note ? String(body.note) : "Worked this bank holiday",
      createdById: session.id,
    },
  });

  await syncBankHolidayDeductions(id);
  return NextResponse.json({ ok: true, date: toDateKey(date) });
}

/** Reinstate auto deduction (undo “worked this bank holiday”). */
export async function DELETE(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await context.params;
  if (!(await canManage(session, id))) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const body = await request.json();
  const date = parseLocalDate(String(body.date ?? ""));
  if (!date) {
    return NextResponse.json({ error: "Invalid date" }, { status: 400 });
  }

  await prisma.bankHolidayOverride.deleteMany({
    where: { userId: id, holidayDate: date },
  });
  await syncBankHolidayDeductions(id);
  return NextResponse.json({ ok: true });
}
