export type BuildingMapData = {
  lat: number;
  lng: number;
  outline: [number, number][] | null;
};

type NominatimResult = {
  lat: string;
  lon: string;
};

type OverpassNode = { lat: number; lon: number };
type OverpassWay = {
  type: "way";
  geometry?: OverpassNode[];
};

type OverpassResponse = {
  elements?: OverpassWay[];
};

function buildAddressQuery(parts: {
  addressLine1: string;
  addressLine2?: string | null;
  city: string;
  postcode: string;
  country?: string;
}): string {
  return [
    parts.addressLine1,
    parts.addressLine2,
    parts.city,
    parts.postcode,
    parts.country ?? "England",
  ]
    .filter(Boolean)
    .join(", ");
}

async function geocodeAddress(query: string): Promise<{ lat: number; lng: number } | null> {
  const url = new URL("https://nominatim.openstreetmap.org/search");
  url.searchParams.set("q", query);
  url.searchParams.set("format", "json");
  url.searchParams.set("limit", "1");

  const res = await fetch(url.toString(), {
    headers: { "User-Agent": "PharosFireDoors/1.0 (fire door inspection app)" },
    next: { revalidate: 86400 },
  });

  if (!res.ok) return null;

  const results = (await res.json()) as NominatimResult[];
  if (!results[0]) return null;

  return {
    lat: parseFloat(results[0].lat),
    lng: parseFloat(results[0].lon),
  };
}

async function fetchBuildingOutline(
  lat: number,
  lng: number
): Promise<[number, number][] | null> {
  const query = `
    [out:json][timeout:10];
    way(around:25,${lat},${lng})["building"];
    out geom;
  `;

  const res = await fetch("https://overpass-api.de/api/interpreter", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: `data=${encodeURIComponent(query)}`,
    next: { revalidate: 86400 },
  });

  if (!res.ok) return null;

  const data = (await res.json()) as OverpassResponse;
  const ways = data.elements?.filter((el) => el.geometry && el.geometry.length > 2) ?? [];
  if (ways.length === 0) return null;

  let closest = ways[0];
  let closestDistance = Infinity;

  for (const way of ways) {
    const geometry = way.geometry!;
    const centroidLat = geometry.reduce((sum, node) => sum + node.lat, 0) / geometry.length;
    const centroidLng = geometry.reduce((sum, node) => sum + node.lon, 0) / geometry.length;
    const distance = Math.hypot(centroidLat - lat, centroidLng - lng);
    if (distance < closestDistance) {
      closestDistance = distance;
      closest = way;
    }
  }

  return closest.geometry!.map((node) => [node.lat, node.lon] as [number, number]);
}

export async function getBuildingMapData(building: {
  addressLine1: string;
  addressLine2?: string | null;
  city: string;
  postcode: string;
  country?: string;
}): Promise<BuildingMapData | null> {
  const query = buildAddressQuery(building);
  const coords = await geocodeAddress(query);
  if (!coords) return null;

  const outline = await fetchBuildingOutline(coords.lat, coords.lng);

  return {
    lat: coords.lat,
    lng: coords.lng,
    outline,
  };
}
