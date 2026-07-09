import { NextRequest, NextResponse } from "next/server";

import bcrypt from "bcryptjs";

import { getSession, verifyApiToken } from "@/lib/auth";

import { prisma } from "@/lib/db";

import type { UserRole } from "@pharos/shared";

import {

  ASSIGNABLE_ROLES,

  assignUserToBuilding,

  assignUserToBuildings,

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



export async function GET(request: NextRequest) {

  const user = await getAuthUser(request);

  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });



  const forbidden = requireAdmin(user);

  if (forbidden) return forbidden;



  const users = await prisma.user.findMany({

    where: { organizationId: user.organizationId },

    select: userListSelect,

    orderBy: { name: "asc" },

  });



  return NextResponse.json({ users });

}



export async function POST(request: NextRequest) {

  const user = await getAuthUser(request);

  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });



  const forbidden = requireAdmin(user);

  if (forbidden) return forbidden;



  const body = await request.json();

  const {

    email,

    password,

    name,

    role,

    buildingId,

    buildingIds,

    jobTitle,

    lineManagerId,

  } = body;



  if (!email || !password || !name || !role) {

    return NextResponse.json(

      { error: "Email, password, name, and role are required" },

      { status: 400 }

    );

  }



  if (!ASSIGNABLE_ROLES.includes(role)) {

    return NextResponse.json({ error: "Invalid role" }, { status: 400 });

  }



  const resolvedBuildingIds: string[] =

    buildingIds?.length > 0

      ? buildingIds

      : buildingId

        ? [buildingId]

        : [];



  if (roleNeedsBuilding(role) && resolvedBuildingIds.length === 0) {

    return NextResponse.json(

      { error: "Building assignment is required for block manager and assistant roles" },

      { status: 400 }

    );

  }



  if (roleNeedsBuildingAssignments(role) && resolvedBuildingIds.length === 0) {

    return NextResponse.json(

      { error: "At least one building assignment is required for this role" },

      { status: 400 }

    );

  }



  const existing = await prisma.user.findUnique({ where: { email } });

  if (existing) {

    return NextResponse.json({ error: "Email already registered" }, { status: 409 });

  }



  for (const id of resolvedBuildingIds) {

    const building = await prisma.building.findFirst({

      where: { id, organizationId: user.organizationId },

    });

    if (!building) {

      return NextResponse.json({ error: "Building not found" }, { status: 404 });

    }

  }



  if (lineManagerId) {

    const manager = await prisma.user.findFirst({

      where: {

        id: lineManagerId,

        organizationId: user.organizationId,

        role: { in: ["line_manager", "senior_staff"] },

      },

    });

    if (!manager) {

      return NextResponse.json({ error: "Line manager not found" }, { status: 400 });

    }

  }



  const passwordHash = await bcrypt.hash(password, 12);



  const newUser = await prisma.$transaction(async (tx) => {

    const created = await tx.user.create({

      data: {

        email,

        passwordHash,

        name,

        role,

        jobTitle: jobTitle || null,

        lineManagerId: lineManagerId || null,

        organizationId: user.organizationId,

      },

    });



    if (roleNeedsBuilding(role) && resolvedBuildingIds[0]) {

      await assignUserToBuilding(tx, created.id, role, resolvedBuildingIds[0], {

        jobTitle,

      });

    } else if (resolvedBuildingIds.length > 0) {

      await assignUserToBuildings(tx, created.id, role, resolvedBuildingIds, {

        jobTitle,

      });

    }



    return created;

  });



  return NextResponse.json(

    {

      user: {

        id: newUser.id,

        email: newUser.email,

        name: newUser.name,

        role: newUser.role,

      },

    },

    { status: 201 }

  );

}

