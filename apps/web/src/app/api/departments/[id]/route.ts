import { NextResponse } from "next/server";
import { getSession } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { canManageDepartments } from "@pharos-hr/shared";

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (!canManageDepartments(session.role)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const { id } = await context.params;
  const body = await request.json();
  const action = String(body.action ?? "");

  const department = await prisma.department.findFirst({
    where: { id, organizationId: session.organizationId },
  });
  if (!department) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  if (action === "archive") {
    const updated = await prisma.department.update({
      where: { id },
      data: { archivedAt: new Date() },
    });
    await prisma.user.updateMany({
      where: { departmentId: id },
      data: { departmentId: null },
    });
    return NextResponse.json({ department: updated });
  }

  return NextResponse.json({ error: "Invalid action" }, { status: 400 });
}
