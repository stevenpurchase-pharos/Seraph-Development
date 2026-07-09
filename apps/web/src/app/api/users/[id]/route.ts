import { NextRequest, NextResponse } from "next/server";

import bcrypt from "bcryptjs";

import { getSession, verifyApiToken } from "@/lib/auth";

import { prisma } from "@/lib/db";

import type { UserRole } from "@pharos/shared";

import {

  ASSIGNABLE_ROLES,

  assignUserToBuilding,

  assignUserToBuildings,

  clearUserBuildingAssignments,

  roleNeedsBuilding,

  roleNeedsBuildingAssignments,

  userListSelect,

} from "@/lib/users";



async function getAuthUser(request: NextRequest) {

  return (

    (await getSession()) ?? verifyApiToken(request.headers.get("authorization"))

  );

}



function requireAdmin(user: { role: string }) {

  if (user.role !== "admin") {

    return NextResponse.json({ error: "Forbidden" }, { status: 403 });

  }

  return null;

}



async function getOrgUser(id: string, organizationId: string) {

  return prisma.user.findFirst({

    where: { id, organizationId },

    include: { _count: { select: { inspections: true } } },

  });

}



export async function PATCH(

  request: NextRequest,

  { params }: { params: Promise<{ id: string }> }

) {

  const admin = await getAuthUser(request);

  if (!admin) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });



  const forbidden = requireAdmin(admin);

  if (forbidden) return forbidden;



  const { id } = await params;

  const target = await getOrgUser(id, admin.organizationId);

  if (!target) {

    return NextResponse.json({ error: "User not found" }, { status: 404 });

  }



  const body = await request.json();

  const {

    name,

    email,

    role,

    password,

    buildingId,

    buildingIds,

    jobTitle,

    lineManagerId,

    archived,

  } = body;



  if (archived === true && id === admin.id) {

    return NextResponse.json(

      { error: "You cannot archive your own account" },

      { status: 400 }

    );

  }



  if (role !== undefined && !ASSIGNABLE_ROLES.includes(role)) {

    return NextResponse.json({ error: "Invalid role" }, { status: 400 });

  }



  const nextRole = (role ?? target.role) as UserRole;

  const resolvedBuildingIds: string[] | undefined =

    buildingIds !== undefined

      ? buildingIds

      : buildingId !== undefined

        ? buildingId

          ? [buildingId]

          : []

        : undefined;



  if (

    role !== undefined &&

    roleNeedsBuilding(nextRole) &&

    resolvedBuildingIds === undefined

  ) {

    return NextResponse.json(

      { error: "Building assignment is required for this role" },

      { status: 400 }

    );

  }



  if (email && email !== target.email) {

    const existing = await prisma.user.findUnique({ where: { email } });

    if (existing && existing.id !== id) {

      return NextResponse.json({ error: "Email already registered" }, { status: 409 });

    }

  }



  if (resolvedBuildingIds) {

    for (const bid of resolvedBuildingIds) {

      const building = await prisma.building.findFirst({

        where: { id: bid, organizationId: admin.organizationId },

      });

      if (!building) {

        return NextResponse.json({ error: "Building not found" }, { status: 404 });

      }

    }

  }



  const updated = await prisma.$transaction(async (tx) => {

    const data: {

      name?: string;

      email?: string;

      role?: UserRole;

      passwordHash?: string;

      jobTitle?: string | null;

      lineManagerId?: string | null;

      archivedAt?: Date | null;

    } = {};



    if (name !== undefined) data.name = name;

    if (email !== undefined) data.email = email;

    if (role !== undefined) data.role = role;

    if (jobTitle !== undefined) data.jobTitle = jobTitle || null;

    if (lineManagerId !== undefined) data.lineManagerId = lineManagerId || null;

    if (password) data.passwordHash = await bcrypt.hash(password, 12);



    if (archived === true) {

      data.archivedAt = new Date();

      await clearUserBuildingAssignments(tx, id);

    } else if (archived === false) {

      data.archivedAt = null;

    }



    const user = await tx.user.update({

      where: { id },

      data,

    });



    if (

      (role !== undefined || resolvedBuildingIds !== undefined) &&

      archived !== true

    ) {

      await clearUserBuildingAssignments(tx, id);



      const effectiveRole = (role ?? user.role) as UserRole;

      const ids = resolvedBuildingIds ?? [];



      if (roleNeedsBuilding(effectiveRole) && ids[0]) {

        await assignUserToBuilding(tx, id, effectiveRole, ids[0], {

          jobTitle: jobTitle ?? user.jobTitle,

        });

      } else if (ids.length > 0) {

        await assignUserToBuildings(tx, id, effectiveRole, ids, {

          jobTitle: jobTitle ?? user.jobTitle,

        });

      }

    }



    return tx.user.findUnique({

      where: { id },

      select: userListSelect,

    });

  });



  return NextResponse.json({ user: updated });

}



export async function DELETE(

  request: NextRequest,

  { params }: { params: Promise<{ id: string }> }

) {

  const admin = await getAuthUser(request);

  if (!admin) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });



  const forbidden = requireAdmin(admin);

  if (forbidden) return forbidden;



  const { id } = await params;



  if (id === admin.id) {

    return NextResponse.json(

      { error: "You cannot delete your own account" },

      { status: 400 }

    );

  }



  const body = await request.json();

  const { adminPassword } = body;



  if (!adminPassword) {

    return NextResponse.json(

      { error: "Your administrator password is required to delete a user" },

      { status: 400 }

    );

  }



  const adminRecord = await prisma.user.findUnique({ where: { id: admin.id } });

  if (!adminRecord) {

    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  }



  const valid = await bcrypt.compare(adminPassword, adminRecord.passwordHash);

  if (!valid) {

    return NextResponse.json(

      { error: "Incorrect administrator password" },

      { status: 403 }

    );

  }



  const target = await getOrgUser(id, admin.organizationId);

  if (!target) {

    return NextResponse.json({ error: "User not found" }, { status: 404 });

  }



  if (target._count.inspections > 0) {

    return NextResponse.json(

      {

        error:

          "This user cannot be deleted because they have inspection records. Archive the account instead.",

      },

      { status: 400 }

    );

  }



  await prisma.$transaction(async (tx) => {

    await clearUserBuildingAssignments(tx, id);

    await tx.user.delete({ where: { id } });

  });



  return NextResponse.json({ ok: true });

}

