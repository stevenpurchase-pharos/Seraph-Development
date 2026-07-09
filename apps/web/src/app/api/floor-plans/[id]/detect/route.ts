import { NextRequest, NextResponse } from "next/server";
import { getSession, verifyApiToken } from "@/lib/auth";
import { prisma } from "@/lib/db";
import type { FireDoorCategory } from "@pharos/shared";
import { FIRE_DOOR_CATEGORIES } from "@pharos/shared";

async function getAuthUser(request: NextRequest) {
  return (
    (await getSession()) ?? verifyApiToken(request.headers.get("authorization"))
  );
}

type SuggestionInput = {
  planX: number;
  planY: number;
  doorType: FireDoorCategory;
  label: string;
  confidence: number;
};

async function getAuthorizedPlan(id: string, organizationId: string) {
  return prisma.floorPlan.findFirst({
    where: {
      id,
      building: { organizationId },
    },
  });
}

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const user = await getAuthUser(request);
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { id } = await params;
  const floorPlan = await getAuthorizedPlan(id, user.organizationId);

  if (!floorPlan) {
    return NextResponse.json({ error: "Floor plan not found" }, { status: 404 });
  }

  const body = await request.json().catch(() => ({}));
  const phase = body.phase as string | undefined;

  if (phase === "start") {
    await prisma.floorPlan.update({
      where: { id },
      data: { scanStatus: "scanning" },
    });
    return NextResponse.json({ ok: true });
  }

  if (phase === "failed") {
    await prisma.floorPlan.update({
      where: { id },
      data: { scanStatus: "failed" },
    });
    return NextResponse.json({ ok: true });
  }

  const suggestions = body.suggestions as SuggestionInput[] | undefined;
  if (!Array.isArray(suggestions)) {
    return NextResponse.json(
      { error: "suggestions array or phase required" },
      { status: 400 }
    );
  }

  const validSuggestions = suggestions.filter(
    (item) =>
      typeof item.planX === "number" &&
      typeof item.planY === "number" &&
      FIRE_DOOR_CATEGORIES.includes(item.doorType)
  );

  const imageWidth =
    typeof body.imageWidth === "number" ? body.imageWidth : floorPlan.width;
  const imageHeight =
    typeof body.imageHeight === "number" ? body.imageHeight : floorPlan.height;

  await prisma.$transaction([
    prisma.fireDoorSuggestion.deleteMany({
      where: { floorPlanId: id, status: "pending" },
    }),
    ...validSuggestions.map((detection) =>
      prisma.fireDoorSuggestion.create({
        data: {
          floorPlanId: id,
          buildingId: floorPlan.buildingId,
          planX: detection.planX,
          planY: detection.planY,
          doorType: detection.doorType,
          label: detection.label,
          confidence: detection.confidence,
        },
      })
    ),
    prisma.floorPlan.update({
      where: { id },
      data: {
        scanStatus: "complete",
        width: imageWidth,
        height: imageHeight,
      },
    }),
  ]);

  return NextResponse.json({ suggestionsFound: validSuggestions.length });
}
