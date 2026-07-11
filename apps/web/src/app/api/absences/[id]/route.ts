import { NextResponse } from "next/server";
import { getSession } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { getTeamMemberIds } from "@/lib/team";
import { roleAtLeast } from "@pharos-hr/shared";

async function canManageAbsence(
  session: { id: string; role: string; organizationId: string },
  employeeId: string
): Promise<boolean> {
  if (roleAtLeast(session.role as "manager", "hr_admin")) return true;
  if (!roleAtLeast(session.role as "manager", "manager")) return false;
  const teamIds = await getTeamMemberIds(session.id, session.organizationId);
  return teamIds.includes(employeeId);
}

async function syncLinkedToilBooking(
  absenceId: string,
  status: "approved" | "rejected" | "cancelled",
  decidedById: string
) {
  await prisma.toilEntry.updateMany({
    where: { absenceId, entryType: "booking" },
    data: {
      status,
      decidedById,
      decidedAt: new Date(),
    },
  });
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
  const action = String(body.action ?? body.status ?? "");

  const absence = await prisma.absenceRequest.findFirst({
    where: { id, organizationId: session.organizationId },
  });
  if (!absence) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  const isOwner = absence.employeeId === session.id;
  const isManagerOf = await canManageAbsence(session, absence.employeeId);

  // Employee: remove pending request without approval
  if (action === "remove" || action === "cancel_pending") {
    if (!isOwner) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }
    if (absence.status !== "pending") {
      return NextResponse.json(
        {
          error:
            "Only pending requests can be removed without manager approval. Request cancellation for approved leave instead.",
        },
        { status: 400 }
      );
    }
    const updated = await prisma.absenceRequest.update({
      where: { id },
      data: {
        status: "cancelled",
        decidedById: session.id,
        decidedAt: new Date(),
        decisionNote: "Removed by employee before approval",
      },
    });
    if (absence.type === "toil") {
      await syncLinkedToilBooking(id, "cancelled", session.id);
    }
    return NextResponse.json({ absence: updated });
  }

  // Employee: request cancellation of approved leave
  if (action === "request_cancellation") {
    if (!isOwner) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }
    if (absence.status !== "approved") {
      return NextResponse.json(
        { error: "Only approved requests need manager authorisation to cancel" },
        { status: 400 }
      );
    }
    if (absence.type === "bank_holiday") {
      return NextResponse.json(
        { error: "Bank holiday deductions are managed by your manager on your profile" },
        { status: 400 }
      );
    }
    const updated = await prisma.absenceRequest.update({
      where: { id },
      data: {
        status: "cancellation_pending",
        decisionNote: body.note
          ? String(body.note)
          : "Cancellation requested by employee",
      },
    });
    return NextResponse.json({ absence: updated });
  }

  // Manager: approve / reject original request
  if (action === "approved" || action === "rejected") {
    if (!isManagerOf) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }
    if (absence.employeeId === session.id) {
      return NextResponse.json(
        { error: "Cannot approve your own request" },
        { status: 400 }
      );
    }
    if (absence.status !== "pending") {
      return NextResponse.json(
        { error: "Only pending requests can be approved or rejected" },
        { status: 400 }
      );
    }
    const updated = await prisma.absenceRequest.update({
      where: { id },
      data: {
        status: action,
        decidedById: session.id,
        decidedAt: new Date(),
        decisionNote: body.note ? String(body.note) : null,
      },
    });
    if (absence.type === "toil") {
      await syncLinkedToilBooking(id, action, session.id);
    }
    return NextResponse.json({ absence: updated });
  }

  // Manager: authorise cancellation of approved leave
  if (action === "approve_cancellation") {
    if (!isManagerOf) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }
    if (absence.status !== "cancellation_pending") {
      return NextResponse.json(
        { error: "No cancellation pending for this request" },
        { status: 400 }
      );
    }
    const updated = await prisma.absenceRequest.update({
      where: { id },
      data: {
        status: "cancelled",
        decidedById: session.id,
        decidedAt: new Date(),
        decisionNote: "Cancellation authorised by manager",
      },
    });
    if (absence.type === "toil") {
      await syncLinkedToilBooking(id, "cancelled", session.id);
    }
    return NextResponse.json({ absence: updated });
  }

  // Manager: decline cancellation — leave stays approved
  if (action === "reject_cancellation") {
    if (!isManagerOf) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }
    if (absence.status !== "cancellation_pending") {
      return NextResponse.json(
        { error: "No cancellation pending for this request" },
        { status: 400 }
      );
    }
    const updated = await prisma.absenceRequest.update({
      where: { id },
      data: {
        status: "approved",
        decidedById: session.id,
        decidedAt: new Date(),
        decisionNote: body.note
          ? String(body.note)
          : "Cancellation declined — leave remains approved",
      },
    });
    return NextResponse.json({ absence: updated });
  }

  return NextResponse.json({ error: "Invalid action" }, { status: 400 });
}
