import { NextResponse } from "next/server";
import { getSession } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { canViewPerson } from "@/lib/team";
import { roleAtLeast } from "@pharos-hr/shared";

export async function PUT(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  if (!roleAtLeast(session.role, "hr_admin")) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const { id } = await context.params;
  if (!(await canViewPerson(session, id))) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const user = await prisma.user.findFirst({
    where: { id, organizationId: session.organizationId, archivedAt: null },
  });
  if (!user) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  const body = await request.json();
  const name = String(body.name ?? "").trim();
  const email = String(body.email ?? "").trim().toLowerCase();
  const jobTitle = String(body.jobTitle ?? "").trim() || null;
  const managerProvided = Object.prototype.hasOwnProperty.call(
    body,
    "managerId"
  );
  const managerIdRaw = managerProvided
    ? String(body.managerId ?? "").trim()
    : null;
  const managerId = managerProvided ? managerIdRaw || null : undefined;

  if (!name) {
    return NextResponse.json({ error: "Name is required" }, { status: 400 });
  }
  if (!email || !email.includes("@")) {
    return NextResponse.json({ error: "Valid email is required" }, { status: 400 });
  }

  if (managerProvided && managerId) {
    if (managerId === id) {
      return NextResponse.json(
        { error: "A person cannot manage themselves" },
        { status: 400 }
      );
    }
    const manager = await prisma.user.findFirst({
      where: {
        id: managerId,
        organizationId: session.organizationId,
        archivedAt: null,
        isEmployee: true,
      },
      select: { id: true },
    });
    if (!manager) {
      return NextResponse.json({ error: "Manager not found" }, { status: 400 });
    }

    // Prevent cycles: manager chain must not include this person
    let cursor: string | null = managerId;
    const seen = new Set<string>();
    while (cursor) {
      if (cursor === id) {
        return NextResponse.json(
          { error: "That manager would create a reporting loop" },
          { status: 400 }
        );
      }
      if (seen.has(cursor)) break;
      seen.add(cursor);
      const next: { managerId: string | null } | null =
        await prisma.user.findUnique({
          where: { id: cursor },
          select: { managerId: true },
        });
      cursor = next?.managerId ?? null;
    }
  }

  if (email !== user.email) {
    const taken = await prisma.user.findFirst({
      where: { email, NOT: { id } },
      select: { id: true },
    });
    if (taken) {
      return NextResponse.json(
        { error: "That email is already in use" },
        { status: 400 }
      );
    }
  }

  const updated = await prisma.user.update({
    where: { id },
    data: {
      name,
      email,
      jobTitle,
      ...(managerProvided ? { managerId } : {}),
    },
  });

  return NextResponse.json({ user: updated });
}
