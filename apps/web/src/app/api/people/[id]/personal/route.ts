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

const PERSONAL_STRING_FIELDS = [
  "personalEmail",
  "workEmail",
  "personalMobile",
  "workPhone",
  "addressLine1",
  "addressLine2",
  "addressCity",
  "addressCounty",
  "addressPostcode",
  "principalPlaceOfWork",
] as const;

function hasOwn(body: Record<string, unknown>, key: string) {
  return Object.prototype.hasOwnProperty.call(body, key);
}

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

  const body = (await request.json()) as Record<string, unknown>;
  const data: Record<string, unknown> = {};

  if (canEditPersonal) {
    for (const field of [
      "dateOfBirth",
      "continuousEmploymentStart",
      "startDate",
    ] as const) {
      if (!hasOwn(body, field)) continue;
      const parsed = optionalDate(body[field]);
      if (body[field] && !parsed) {
        return NextResponse.json(
          { error: `Invalid ${field}` },
          { status: 400 }
        );
      }
      data[field] = parsed;
    }

    if (hasOwn(body, "gender")) {
      const genderRaw = String(body.gender ?? "").trim();
      if (!genderRaw) {
        data.gender = null;
      } else if (!GENDERS.includes(genderRaw as Gender)) {
        return NextResponse.json({ error: "Invalid gender" }, { status: 400 });
      } else {
        data.gender = genderRaw as Gender;
      }
    }

    for (const field of PERSONAL_STRING_FIELDS) {
      if (!hasOwn(body, field)) continue;
      data[field] = optionalString(body[field]);
    }
  }

  if (canEditPayrollGroup && hasOwn(body, "payrollGroupId")) {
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

  if (canEditDepartment && hasOwn(body, "departmentId")) {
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

  if (Object.keys(data).length === 0) {
    return NextResponse.json({ error: "Nothing to update" }, { status: 400 });
  }

  const updated = await prisma.user.update({
    where: { id },
    data,
  });

  return NextResponse.json({ user: updated });
}
