import { NextResponse } from "next/server";
import { getSession } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { getTeamMemberIds } from "@/lib/team";
import { roleAtLeast } from "@pharos-hr/shared";

async function canManageToil(
  session: { id: string; role: string; organizationId: string },
  employeeId: string
) {
  if (roleAtLeast(session.role as "hr_admin", "hr_admin")) return true;
  if (!roleAtLeast(session.role as "manager", "manager")) return false;
  const team = await getTeamMemberIds(session.id, session.organizationId);
  return team.includes(employeeId);
}

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await context.params;
  const body = await request.json();
  const action = String(body.action ?? "");

  const entry = await prisma.toilEntry.findFirst({
    where: { id, organizationId: session.organizationId },
  });
  if (!entry) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  const isOwner = entry.employeeId === session.id;
  const isManagerOf = await canManageToil(session, entry.employeeId);

  // Employee removes their own pending overtime claim
  if (action === "remove") {
    if (!isOwner || entry.status !== "pending" || entry.entryType !== "claim") {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }
    const updated = await prisma.toilEntry.update({
      where: { id },
      data: {
        status: "cancelled",
        decidedById: session.id,
        decidedAt: new Date(),
      },
    });
    return NextResponse.json({ entry: updated });
  }

  // Manager approves overtime as paid or TOIL
  if (action === "approve_paid" || action === "approve_toil") {
    if (!isManagerOf || entry.employeeId === session.id) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }
    if (entry.status !== "pending" || entry.entryType !== "claim") {
      return NextResponse.json(
        { error: "Only pending overtime claims can be approved" },
        { status: 400 }
      );
    }
    const updated = await prisma.toilEntry.update({
      where: { id },
      data: {
        status: "approved",
        outcome: action === "approve_paid" ? "paid" : "toil",
        decidedById: session.id,
        decidedAt: new Date(),
      },
    });
    return NextResponse.json({ entry: updated });
  }

  // Manager rejects overtime claim
  if (action === "reject") {
    if (!isManagerOf || entry.employeeId === session.id) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }
    if (entry.status !== "pending" || entry.entryType !== "claim") {
      return NextResponse.json(
        { error: "Only pending overtime claims can be rejected" },
        { status: 400 }
      );
    }
    const updated = await prisma.toilEntry.update({
      where: { id },
      data: {
        status: "rejected",
        decidedById: session.id,
        decidedAt: new Date(),
      },
    });
    return NextResponse.json({ entry: updated });
  }

  return NextResponse.json({ error: "Invalid action" }, { status: 400 });
}
