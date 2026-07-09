import { NextRequest, NextResponse } from "next/server";

import { getSession, verifyApiToken } from "@/lib/auth";

import { getAccessibleBuildingIds } from "@/lib/building-access";

import { getDashboardStats, getDueReminders } from "@/lib/reminders";



async function getAuthUser(request: NextRequest) {

  return (

    (await getSession()) ?? verifyApiToken(request.headers.get("authorization"))

  );

}



export async function GET(request: NextRequest) {

  const user = await getAuthUser(request);

  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });



  const accessible = await getAccessibleBuildingIds(user);

  const buildingIds =

    accessible === "all"

      ? undefined

      : accessible.length > 0

        ? accessible

        : [];



  const [stats, reminders] = await Promise.all([

    getDashboardStats(user.organizationId, buildingIds),

    getDueReminders(user.organizationId, buildingIds),

  ]);



  return NextResponse.json({ stats, reminders });

}

