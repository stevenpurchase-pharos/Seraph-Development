import { NextResponse } from "next/server";
import { getSession } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { canManagePayroll } from "@pharos-hr/shared";

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (!canManagePayroll(session.role)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const { id } = await context.params;
  const body = await request.json();
  const action = String(body.action ?? "");

  const group = await prisma.payrollGroup.findFirst({
    where: { id, organizationId: session.organizationId },
  });
  if (!group) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  if (action === "archive") {
    const updated = await prisma.payrollGroup.update({
      where: { id },
      data: { archivedAt: new Date() },
    });
    await prisma.user.updateMany({
      where: { payrollGroupId: id },
      data: { payrollGroupId: null },
    });
    return NextResponse.json({ group: updated });
  }

  if (action === "rename") {
    const name = String(body.name ?? "").trim();
    const code =
      body.code === undefined
        ? group.code
        : String(body.code ?? "").trim() || null;
    if (!name) {
      return NextResponse.json({ error: "Name is required" }, { status: 400 });
    }
    try {
      const updated = await prisma.payrollGroup.update({
        where: { id },
        data: { name, code },
      });
      return NextResponse.json({ group: updated });
    } catch {
      return NextResponse.json(
        { error: "A payroll group with that name already exists" },
        { status: 409 }
      );
    }
  }

  return NextResponse.json({ error: "Invalid action" }, { status: 400 });
}
