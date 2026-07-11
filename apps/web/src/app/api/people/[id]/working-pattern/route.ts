import { NextResponse } from "next/server";
import { getSession } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { syncBankHolidayDeductions } from "@/lib/bankHolidays";
import { canViewPerson } from "@/lib/team";
import {
  defaultWorkDaysForPattern,
  formatWorkDaysMask,
  roleAtLeast,
  type WorkingPatternType,
} from "@pharos-hr/shared";

export async function PUT(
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

  const canEdit =
    session.id === id || roleAtLeast(session.role, "hr_admin");
  if (!canEdit) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const user = await prisma.user.findFirst({
    where: { id, organizationId: session.organizationId, isEmployee: true },
  });
  if (!user) {
    return NextResponse.json({ error: "Employee not found" }, { status: 404 });
  }

  const body = await request.json();
  const type = String(body.type ?? "") as WorkingPatternType;
  if (
    !["monday_friday", "compressed_week", "hourly", "custom"].includes(type)
  ) {
    return NextResponse.json(
      { error: "Invalid working pattern type" },
      { status: 400 }
    );
  }

  let workDays: boolean[] = Array.isArray(body.workDays)
    ? body.workDays.map(Boolean)
    : defaultWorkDaysForPattern(type, body.compressedDayOff ?? 5);

  let compressedDayOff: number | null =
    body.compressedDayOff != null ? Number(body.compressedDayOff) : null;

  if (type === "monday_friday") {
    workDays = defaultWorkDaysForPattern("monday_friday");
    compressedDayOff = null;
  } else if (type === "compressed_week") {
    if (
      compressedDayOff == null ||
      compressedDayOff < 1 ||
      compressedDayOff > 5
    ) {
      return NextResponse.json(
        { error: "Choose a weekday off for the compressed week" },
        { status: 400 }
      );
    }
    workDays = defaultWorkDaysForPattern("compressed_week", compressedDayOff);
  } else {
    // hourly or custom — fully customisable days
    compressedDayOff = null;
    if (!workDays.some(Boolean)) {
      return NextResponse.json(
        { error: "Select at least one working day" },
        { status: 400 }
      );
    }
  }

  const hoursPerDay =
    body.hoursPerDay != null && body.hoursPerDay !== ""
      ? Number(body.hoursPerDay)
      : null;
  const hoursPerWeek =
    body.hoursPerWeek != null && body.hoursPerWeek !== ""
      ? Number(body.hoursPerWeek)
      : null;

  if (!hoursPerWeek || hoursPerWeek <= 0) {
    return NextResponse.json(
      { error: "Enter hours worked per week" },
      { status: 400 }
    );
  }

  const worksBankHolidays = Boolean(body.worksBankHolidays);

  const updated = await prisma.user.update({
    where: { id },
    data: {
      workingPatternType: type,
      workDaysMask: formatWorkDaysMask(workDays),
      compressedDayOff,
      hoursPerDay: hoursPerDay && hoursPerDay > 0 ? hoursPerDay : null,
      hoursPerWeek,
      workPatternNotes: body.notes ? String(body.notes) : null,
      worksBankHolidays,
    },
  });

  const summary =
    type === "monday_friday"
      ? "Monday–Friday"
      : type === "compressed_week"
        ? "Compressed week"
        : type === "custom"
          ? "Custom"
          : "Hourly";
  await prisma.employeeContract.updateMany({
    where: { userId: id },
    data: { workingPattern: summary },
  });

  await syncBankHolidayDeductions(id);

  return NextResponse.json({ user: updated });
}
