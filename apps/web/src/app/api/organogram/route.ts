import { NextResponse } from "next/server";
import { getSession } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { canViewPerson, getTeamMemberIds } from "@/lib/team";
import { canEditOrganogram, roleAtLeast } from "@pharos-hr/shared";

/**
 * Move a person in the organogram by setting their manager.
 * Pass managerId: null to make them a top-level node.
 */
export async function PATCH(request: Request) {
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (!canEditOrganogram(session.role)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const body = await request.json();
  const personId = String(body.personId ?? "");
  const managerId =
    body.managerId === null || body.managerId === ""
      ? null
      : String(body.managerId ?? "");

  if (!personId) {
    return NextResponse.json({ error: "personId is required" }, { status: 400 });
  }
  if (managerId === personId) {
    return NextResponse.json(
      { error: "Someone cannot report to themselves" },
      { status: 400 }
    );
  }

  const person = await prisma.user.findFirst({
    where: {
      id: personId,
      organizationId: session.organizationId,
      archivedAt: null,
      isEmployee: true,
    },
  });
  if (!person) {
    return NextResponse.json({ error: "Person not found" }, { status: 404 });
  }

  if (managerId) {
    const manager = await prisma.user.findFirst({
      where: {
        id: managerId,
        organizationId: session.organizationId,
        archivedAt: null,
        isEmployee: true,
      },
    });
    if (!manager) {
      return NextResponse.json({ error: "Manager not found" }, { status: 404 });
    }

    // Prevent cycles: walking up from proposed manager must not hit personId
    let cursor: string | null = managerId;
    const seen = new Set<string>();
    while (cursor) {
      if (cursor === personId) {
        return NextResponse.json(
          { error: "That move would create a reporting loop" },
          { status: 400 }
        );
      }
      if (seen.has(cursor)) break;
      seen.add(cursor);
      const row: { managerId: string | null } | null =
        await prisma.user.findUnique({
          where: { id: cursor },
          select: { managerId: true },
        });
      cursor = row?.managerId ?? null;
    }
  }

  // Senior managers may only rearrange their own reporting tree
  if (
    session.role === "senior_manager" &&
    !roleAtLeast(session.role, "hr_admin")
  ) {
    const teamIds = await getTeamMemberIds(
      session.id,
      session.organizationId
    );
    const allowed = new Set([session.id, ...teamIds]);
    if (!allowed.has(personId)) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }
    if (managerId && !allowed.has(managerId)) {
      return NextResponse.json(
        { error: "Manager must be in your reporting tree" },
        { status: 403 }
      );
    }
  } else if (!(await canViewPerson(session, personId))) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const updated = await prisma.user.update({
    where: { id: personId },
    data: { managerId },
    select: {
      id: true,
      name: true,
      managerId: true,
    },
  });

  return NextResponse.json({ person: updated });
}
