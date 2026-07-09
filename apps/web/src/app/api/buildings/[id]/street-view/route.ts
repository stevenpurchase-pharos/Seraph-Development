import { NextRequest, NextResponse } from "next/server";
import { getSession } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { getBuildingMapData } from "@/lib/buildingMap";
import {
  getStreetViewExternalUrl,
  hasGoogleMapsApiKey,
  resolveStreetViewEmbedUrl,
} from "@/lib/googleMaps";

export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await params;
  const building = await prisma.building.findFirst({
    where: { id, organizationId: session.organizationId },
  });

  if (!building) {
    return NextResponse.json({ error: "Building not found" }, { status: 404 });
  }

  const mapData = await getBuildingMapData(building);
  if (!mapData) {
    return NextResponse.json(
      { error: "Building location could not be resolved" },
      { status: 404 }
    );
  }

  return NextResponse.json({
    embedUrl: resolveStreetViewEmbedUrl(mapData.lat, mapData.lng),
    externalUrl: getStreetViewExternalUrl(mapData.lat, mapData.lng),
    hasApiKey: hasGoogleMapsApiKey(),
    lat: mapData.lat,
    lng: mapData.lng,
  });
}
