import { NextRequest, NextResponse } from "next/server";

import { getSession, verifyApiToken } from "@/lib/auth";

import { prisma } from "@/lib/db";

import { detectJurisdictionFromAddress } from "@pharos/shared";

import { toPrismaJurisdiction } from "@/lib/reminders";

import {

  getAccessibleBuildingIds,

  buildingWhereForUser,

  userCanAccessBuilding,

} from "@/lib/building-access";



async function getAuthUser(request: NextRequest) {

  return (

    (await getSession()) ?? verifyApiToken(request.headers.get("authorization"))

  );

}



export async function GET(request: NextRequest) {

  const user = await getAuthUser(request);

  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });



  const accessible = await getAccessibleBuildingIds(user);

  const buildings = await prisma.building.findMany({

    where: buildingWhereForUser(user.organizationId, accessible),

    include: {

      fireDoors: {

        include: {

          inspections: { orderBy: { completedAt: "desc" }, take: 1 },

        },

      },

      floorPlans: true,

      _count: { select: { fireDoors: true } },

    },

    orderBy: { name: "asc" },

  });



  return NextResponse.json({ buildings });

}



export async function POST(request: NextRequest) {

  const user = await getAuthUser(request);

  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });



  if (user.role !== "admin") {

    return NextResponse.json({ error: "Forbidden" }, { status: 403 });

  }



  const body = await request.json();

  const {

    name,

    addressLine1,

    addressLine2,

    city,

    county,

    postcode,

    country,

    jurisdictionOverride,

    jurisdiction,

  } = body;



  const address = {

    line1: addressLine1,

    line2: addressLine2,

    city,

    county,

    postcode,

    country: country ?? "England",

  };



  const resolved = jurisdictionOverride

    ? jurisdiction

    : detectJurisdictionFromAddress(address);



  const building = await prisma.building.create({

    data: {

      name,

      addressLine1,

      addressLine2,

      city,

      county,

      postcode,

      country: country ?? "England",

      jurisdiction: toPrismaJurisdiction(resolved),

      jurisdictionOverride: !!jurisdictionOverride,

      organizationId: user.organizationId,

    },

  });



  return NextResponse.json({ building }, { status: 201 });

}

