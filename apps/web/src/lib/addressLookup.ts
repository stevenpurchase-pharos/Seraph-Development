export type AddressSuggestion = {
  id: string;
  label: string;
  addressLine1: string;
  addressLine2?: string;
  city: string;
  county?: string;
  postcode: string;
  country: string;
};

export type AddressLookupResult = {
  postcode: string;
  addresses: AddressSuggestion[];
  area?: {
    city?: string;
    county?: string;
    country: string;
  };
  /** Postcode validated but no street list — user should enter address manually. */
  manualEntryRequired?: boolean;
};

type PostcodesIoResponse = {
  status: number;
  result?: {
    postcode: string;
    admin_district?: string;
    admin_county?: string | null;
    parish?: string;
    region?: string;
    country?: string;
  };
};

type NominatimAddress = {
  house_number?: string;
  road?: string;
  building?: string;
  suburb?: string;
  neighbourhood?: string;
  hamlet?: string;
  town?: string;
  city?: string;
  village?: string;
  county?: string;
  state?: string;
  postcode?: string;
  country?: string;
};

type NominatimResult = {
  place_id: number;
  display_name: string;
  type?: string;
  class?: string;
  address?: NominatimAddress;
};

type GetAddressExpanded = {
  line_1?: string;
  line_2?: string;
  line_3?: string;
  line_4?: string;
  town_or_city?: string;
  county?: string;
  country?: string;
  formatted_address?: string[];
};

type GetAddressResponse = {
  addresses?: string[] | GetAddressExpanded[];
  latitude?: number;
  longitude?: number;
  postcode?: string;
};

type IdealPostcodesAddress = {
  line_1?: string;
  line_2?: string;
  line_3?: string;
  post_town?: string;
  county?: string;
  postcode?: string;
  country?: string;
};

type IdealPostcodesResponse = {
  result?: IdealPostcodesAddress[];
  code?: number;
  message?: string;
};

type PlaceyAddress = {
  line_1?: string;
  line_2?: string;
  line_3?: string;
  town?: string;
  county?: string;
  postcode?: string;
  country?: string;
};

type PlaceyLookupResponse = {
  status?: string;
  result?: PlaceyAddress[];
  error?: { code?: string; message?: string };
};

const NOMINATIM_HEADERS = {
  "User-Agent": "PharosFireDoors/1.0 (fire door inspection app)",
};

const IDEAL_POSTCODES_COMPAT_BASE =
  process.env.ADDRESS_LOOKUP_BASE_URL ?? "https://ga.ideal-postcodes.co.uk";

export function normalizeUkPostcode(postcode: string): string {
  const compact = postcode.replace(/\s+/g, "").toUpperCase();
  if (compact.length <= 3) return compact;
  return `${compact.slice(0, -3)} ${compact.slice(-3)}`;
}

function compactPostcode(postcode: string): string {
  return postcode.replace(/\s+/g, "").toUpperCase();
}

function countryFromLookup(value?: string): string {
  if (!value) return "England";
  const lower = value.toLowerCase();
  if (lower.includes("wales")) return "Wales";
  return "England";
}

export function resolvePlaceyApiKey(): string | undefined {
  return process.env.PLACEY_API_KEY?.trim() || undefined;
}

export function resolveAddressApiKey(): string | undefined {
  return (
    process.env.IDEAL_POSTCODES_API_KEY?.trim() ||
    process.env.GETADDRESS_API_KEY?.trim() ||
    undefined
  );
}

export function hasStreetAddressProvider(): boolean {
  return !!(resolvePlaceyApiKey() || resolveAddressApiKey());
}

async function validatePostcode(postcode: string): Promise<PostcodesIoResponse["result"]> {
  const encoded = encodeURIComponent(compactPostcode(postcode));
  const res = await fetch(`https://api.postcodes.io/postcodes/${encoded}`, {
    cache: "no-store",
  });

  if (!res.ok) return undefined;

  const data = (await res.json()) as PostcodesIoResponse;
  return data.result;
}

function parseNominatimResult(result: NominatimResult, postcode: string): AddressSuggestion | null {
  const addr = result.address;
  if (!addr) return null;

  const line1Parts = [addr.house_number, addr.road ?? addr.building].filter(Boolean);
  if (line1Parts.length === 0 && result.class !== "building") return null;

  const addressLine1 =
    line1Parts.length > 0 ? line1Parts.join(" ") : result.display_name.split(",")[0]?.trim() ?? "";

  if (!addressLine1) return null;

  const city =
    addr.city ?? addr.town ?? addr.village ?? addr.hamlet ?? addr.suburb ?? addr.neighbourhood ?? "";
  const county = addr.county ?? addr.state;
  const country = countryFromLookup(addr.country);

  const labelParts = [addressLine1, addr.suburb, city, county, postcode].filter(Boolean);

  return {
    id: String(result.place_id),
    label: labelParts.join(", "),
    addressLine1,
    addressLine2: addr.suburb && addr.suburb !== city ? addr.suburb : undefined,
    city: city || "",
    county: county || undefined,
    postcode,
    country,
  };
}

async function fetchFromNominatim(postcode: string): Promise<AddressSuggestion[]> {
  const url = new URL("https://nominatim.openstreetmap.org/search");
  url.searchParams.set("postalcode", compactPostcode(postcode));
  url.searchParams.set("countrycodes", "gb");
  url.searchParams.set("format", "json");
  url.searchParams.set("addressdetails", "1");
  url.searchParams.set("limit", "50");

  const res = await fetch(url.toString(), {
    headers: NOMINATIM_HEADERS,
    cache: "no-store",
  });
  if (!res.ok) return [];

  const results = (await res.json()) as NominatimResult[];
  const seen = new Set<string>();
  const addresses: AddressSuggestion[] = [];

  for (const result of results) {
    const parsed = parseNominatimResult(result, postcode);
    if (!parsed) continue;

    const key = parsed.label.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    addresses.push(parsed);
  }

  return addresses.sort((a, b) => a.label.localeCompare(b.label));
}

function mapGetAddressEntries(
  entries: GetAddressResponse["addresses"],
  formattedPostcode: string
): AddressSuggestion[] {
  if (!entries?.length) return [];

  return entries
    .map((entry, index) => {
      if (typeof entry === "string") {
        const parts = entry.split(",").map((part) => part.trim());
        const [line1 = "", line2 = "", line3 = "", line4 = ""] = parts;

        return {
          id: `provider-${index}`,
          label: [line1, line2, line3, line4, formattedPostcode].filter(Boolean).join(", "),
          addressLine1: line1,
          addressLine2: line2 || undefined,
          city: line3 || line4,
          county: line4 && line3 ? line4 : undefined,
          postcode: formattedPostcode,
          country: "England",
        };
      }

      const addressLine1 = entry.line_1?.trim() ?? "";
      const addressLine2 = entry.line_2?.trim() || undefined;
      const city = entry.town_or_city?.trim() ?? "";
      const county = entry.county?.trim() || undefined;
      const country = countryFromLookup(entry.country);

      const labelParts = [addressLine1, addressLine2, city, county, formattedPostcode].filter(
        Boolean
      );

      return {
        id: `provider-${index}`,
        label: labelParts.join(", "),
        addressLine1,
        addressLine2,
        city,
        county,
        postcode: formattedPostcode,
        country,
      };
    })
    .filter((address) => address.addressLine1);
}

async function fetchFromIdealPostcodesNative(
  postcode: string,
  apiKey: string
): Promise<AddressSuggestion[]> {
  const encoded = encodeURIComponent(compactPostcode(postcode));
  const res = await fetch(
    `https://api.ideal-postcodes.co.uk/v1/postcodes/${encoded}?api_key=${encodeURIComponent(apiKey)}`,
    { cache: "no-store" }
  );

  if (!res.ok) return [];

  const data = (await res.json()) as IdealPostcodesResponse;
  if (!data.result?.length) return [];

  return data.result
    .map((entry, index) => {
      const addressLine1 = entry.line_1?.trim() ?? "";
      const addressLine2 = entry.line_2?.trim() || undefined;
      const city = entry.post_town?.trim() ?? entry.line_3?.trim() ?? "";
      const county = entry.county?.trim() || undefined;
      const formattedPostcode = entry.postcode ?? postcode;
      const country = countryFromLookup(entry.country);

      const labelParts = [addressLine1, addressLine2, city, county, formattedPostcode].filter(
        Boolean
      );

      return {
        id: `ideal-${index}`,
        label: labelParts.join(", "),
        addressLine1,
        addressLine2,
        city,
        county,
        postcode: formattedPostcode,
        country,
      };
    })
    .filter((address) => address.addressLine1);
}

/** Free tier: 20 lookups/day — https://placey.io */
async function fetchFromPlacey(postcode: string, apiKey: string): Promise<AddressSuggestion[]> {
  const encoded = encodeURIComponent(compactPostcode(postcode));
  const res = await fetch(`https://api.placey.io/v1/lookup?postcode=${encoded}`, {
    headers: { Authorization: `Bearer ${apiKey}` },
    cache: "no-store",
  });

  if (!res.ok) return [];

  const data = (await res.json()) as PlaceyLookupResponse;
  if (data.status !== "success" || !data.result?.length) return [];

  return data.result
    .map((entry, index) => {
      const addressLine1 = entry.line_1?.trim() ?? "";
      const addressLine2 = entry.line_2?.trim() || undefined;
      const city = entry.town?.trim() ?? entry.line_3?.trim() ?? "";
      const county = entry.county?.trim() || undefined;
      const formattedPostcode = entry.postcode ?? postcode;
      const country = countryFromLookup(entry.country);

      const labelParts = [addressLine1, addressLine2, city, county, formattedPostcode].filter(
        Boolean
      );

      return {
        id: `placey-${index}`,
        label: labelParts.join(", "),
        addressLine1,
        addressLine2,
        city,
        county,
        postcode: formattedPostcode,
        country,
      };
    })
    .filter((address) => address.addressLine1);
}

/** getAddress.io shut down Feb 2026 — use Ideal Postcodes compatibility layer. */
async function fetchFromAddressCompatibilityLayer(
  postcode: string,
  apiKey: string
): Promise<AddressSuggestion[]> {
  const encoded = encodeURIComponent(compactPostcode(postcode));
  const base = IDEAL_POSTCODES_COMPAT_BASE.replace(/\/$/, "");
  const res = await fetch(
    `${base}/find/${encoded}?api-key=${encodeURIComponent(apiKey)}&expand=true`,
    { cache: "no-store" }
  );

  if (!res.ok) return [];

  const data = (await res.json()) as GetAddressResponse;
  const formattedPostcode = data.postcode ?? postcode;
  return mapGetAddressEntries(data.addresses, formattedPostcode);
}

export async function lookupAddressesByPostcode(
  postcode: string
): Promise<AddressLookupResult | null> {
  const trimmed = postcode.trim();
  if (!trimmed) return null;

  const validated = await validatePostcode(trimmed);
  if (!validated) return null;

  const formattedPostcode = validated.postcode;
  const area = {
    city: validated.admin_district ?? validated.parish ?? validated.region,
    county: validated.admin_county ?? undefined,
    country: countryFromLookup(validated.country ?? validated.region),
  };

  const placeyKey = resolvePlaceyApiKey();
  const paidKey = resolveAddressApiKey();
  let addresses: AddressSuggestion[] = [];

  if (placeyKey) {
    addresses = await fetchFromPlacey(formattedPostcode, placeyKey);
  }

  if (addresses.length === 0 && paidKey) {
    addresses = await fetchFromIdealPostcodesNative(formattedPostcode, paidKey);
    if (addresses.length === 0) {
      addresses = await fetchFromAddressCompatibilityLayer(formattedPostcode, paidKey);
    }
  }

  if (addresses.length === 0) {
    addresses = await fetchFromNominatim(formattedPostcode);
  }

  return {
    postcode: formattedPostcode,
    addresses,
    area,
    manualEntryRequired: addresses.length === 0,
  };
}
