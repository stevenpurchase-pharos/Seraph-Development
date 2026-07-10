import { NextResponse } from "next/server";
import { getSession } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { getTeamMemberIds } from "@/lib/team";
import { roleAtLeast } from "@pharos-hr/shared";

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  if (!roleAtLeast(session.role, "manager")) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const { id } = await context.params;
  const body = await request.json();
  const status = String(body.status);

  if (status !== "approved" && status !== "rejected") {
    return NextResponse.json({ error: "Invalid status" }, { status: 400 });
  }

  const absence = await prisma.absenceRequest.findFirst({
    where: { id, organizationId: session.organizationId },
  });
  if (!absence) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  const isHr = roleAtLeast(session.role, "hr_admin");
  if (!isHr) {
    const teamIds = await getTeamMemberIds(session.id, session.organizationId);
    if (!teamIds.includes(absence.employeeId)) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }
  }

  if (absence.employeeId === session.id) {
    return NextResponse.json({ error: "Cannot approve your own request" }, { status: 400 });
  }

  const updated = await prisma.absenceRequest.update({
    where: { id },
    data: {
      status,
      decidedById: session.id,
      decidedAt: new Date(),
    },
  });

  return NextResponse.json({ absence: updated });
}
