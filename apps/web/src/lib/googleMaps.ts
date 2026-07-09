export function getGoogleMapsApiKey(): string | null {
  return (
    process.env.GOOGLE_MAPS_API_KEY?.trim() ||
    process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY?.trim() ||
    null
  );
}

export function hasGoogleMapsApiKey(): boolean {
  return getGoogleMapsApiKey() !== null;
}

export function getStreetViewEmbedUrl(
  lat: number,
  lng: number,
  options?: { heading?: number; pitch?: number; fov?: number }
): string | null {
  const apiKey = getGoogleMapsApiKey();
  if (!apiKey) return null;

  const heading = options?.heading ?? 0;
  const pitch = options?.pitch ?? 0;
  const fov = options?.fov ?? 80;

  const url = new URL("https://www.google.com/maps/embed/v1/streetview");
  url.searchParams.set("key", apiKey);
  url.searchParams.set("location", `${lat},${lng}`);
  url.searchParams.set("heading", String(heading));
  url.searchParams.set("pitch", String(pitch));
  url.searchParams.set("fov", String(fov));

  return url.toString();
}

export function getStreetViewFallbackEmbedUrl(lat: number, lng: number): string {
  return `https://maps.google.com/maps?q=&layer=c&cbll=${lat},${lng}&cbp=0,0,,0,0&output=svembed`;
}

export function getStreetViewExternalUrl(lat: number, lng: number): string {
  return `https://www.google.com/maps/@?api=1&map_action=pano&viewpoint=${lat},${lng}`;
}

export function resolveStreetViewEmbedUrl(
  lat: number,
  lng: number,
  options?: { heading?: number; pitch?: number; fov?: number }
): string {
  return getStreetViewEmbedUrl(lat, lng, options) ?? getStreetViewFallbackEmbedUrl(lat, lng);
}
