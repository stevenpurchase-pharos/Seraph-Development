import { NextResponse } from "next/server";
import { getSession } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { canManagePayroll } from "@pharos-hr/shared";

export async function GET() {
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const groups = await prisma.payrollGroup.findMany({
    where: {
      organizationId: session.organizationId,
      archivedAt: null,
    },
    orderBy: { name: "asc" },
    include: { _count: { select: { users: true } } },
  });

  return NextResponse.json({
    groups: groups.map((g) => ({
      id: g.id,
      name: g.name,
      code: g.code,
      userCount: g._count.users,
    })),
  });
}

export async function POST(request: Request) {
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (!canManagePayroll(session.role)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const body = await request.json();
  const name = String(body.name ?? "").trim();
  const code = String(body.code ?? "").trim() || null;
  if (!name) {
    return NextResponse.json({ error: "Name is required" }, { status: 400 });
  }

  try {
    const created = await prisma.payrollGroup.create({
      data: {
        organizationId: session.organizationId,
        name,
        code,
      },
    });
    return NextResponse.json({ group: created });
  } catch {
    return NextResponse.json(
      { error: "A payroll group with that name already exists" },
      { status: 409 }
    );
  }
}
