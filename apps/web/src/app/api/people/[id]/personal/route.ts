import { NextResponse } from "next/server";
import { getSession } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { canViewPerson } from "@/lib/team";
import {
  canManageDepartments,
  canManagePayroll,
  parseLocalDate,
  roleAtLeast,
  type Gender,
} from "@pharos-hr/shared";

const GENDERS: Gender[] = [
  "female",
  "male",
  "non_binary",
  "prefer_not_to_say",
  "other",
];

function optionalString(value: unknown): string | null {
  const text = String(value ?? "").trim();
  return text || null;
}

function optionalDate(value: unknown) {
  const text = String(value ?? "").trim();
  if (!text) return null;
  return parseLocalDate(text);
}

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

  const canEditPersonal =
    session.id === id || roleAtLeast(session.role, "hr_admin");
  const canEditPayrollGroup = canManagePayroll(session.role);
  const canEditDepartment = canManageDepartments(session.role);
  if (!canEditPersonal && !canEditPayrollGroup && !canEditDepartment) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const user = await prisma.user.findFirst({
    where: { id, organizationId: session.organizationId },
  });
  if (!user) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  const body = await request.json();
  const data: Record<string, unknown> = {};

  if (canEditPersonal) {
    const dateOfBirth = optionalDate(body.dateOfBirth);
    const continuousEmploymentStart = optionalDate(
      body.continuousEmploymentStart
    );
    const startDate = optionalDate(body.startDate);

    if (body.dateOfBirth && !dateOfBirth) {
      return NextResponse.json(
        { error: "Invalid date of birth" },
        { status: 400 }
      );
    }
    if (body.continuousEmploymentStart && !continuousEmploymentStart) {
      return NextResponse.json(
        { error: "Invalid continuous employment start date" },
        { status: 400 }
      );
    }
    if (body.startDate && !startDate) {
      return NextResponse.json(
        { error: "Invalid contract start date" },
        { status: 400 }
      );
    }

    const genderRaw = String(body.gender ?? "").trim();
    let gender: Gender | null = null;
    if (genderRaw) {
      if (!GENDERS.includes(genderRaw as Gender)) {
        return NextResponse.json({ error: "Invalid gender" }, { status: 400 });
      }
      gender = genderRaw as Gender;
    }

    Object.assign(data, {
      dateOfBirth,
      continuousEmploymentStart,
      startDate,
      gender,
      personalEmail: optionalString(body.personalEmail),
      workEmail: optionalString(body.workEmail),
      personalMobile: optionalString(body.personalMobile),
      workPhone: optionalString(body.workPhone),
      addressLine1: optionalString(body.addressLine1),
      addressLine2: optionalString(body.addressLine2),
      addressCity: optionalString(body.addressCity),
      addressCounty: optionalString(body.addressCounty),
      addressPostcode: optionalString(body.addressPostcode),
      principalPlaceOfWork: optionalString(body.principalPlaceOfWork),
    });
  }

  if (canEditPayrollGroup) {
    const payrollGroupId = optionalString(body.payrollGroupId);
    if (payrollGroupId) {
      const group = await prisma.payrollGroup.findFirst({
        where: {
          id: payrollGroupId,
          organizationId: session.organizationId,
          archivedAt: null,
        },
      });
      if (!group) {
        return NextResponse.json(
          { error: "Payroll group not found" },
          { status: 400 }
        );
      }
    }
    data.payrollGroupId = payrollGroupId;
  }

  if (canEditDepartment) {
    const departmentId = optionalString(body.departmentId);
    if (departmentId) {
      const department = await prisma.department.findFirst({
        where: {
          id: departmentId,
          organizationId: session.organizationId,
          archivedAt: null,
        },
      });
      if (!department) {
        return NextResponse.json(
          { error: "Department not found" },
          { status: 400 }
        );
      }
    }
    data.departmentId = departmentId;
  }

  const updated = await prisma.user.update({
    where: { id },
    data,
  });

  return NextResponse.json({ user: updated });
}
