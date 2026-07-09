import { NextRequest, NextResponse } from "next/server";
import { getSession } from "@/lib/auth";
import {
  hasStreetAddressProvider,
  lookupAddressesByPostcode,
} from "@/lib/addressLookup";

export async function GET(request: NextRequest) {
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const postcode = request.nextUrl.searchParams.get("postcode")?.trim();
  if (!postcode) {
    return NextResponse.json({ error: "Postcode is required" }, { status: 400 });
  }

  const result = await lookupAddressesByPostcode(postcode);
  if (!result) {
    return NextResponse.json({ error: "Postcode not found" }, { status: 404 });
  }

  if (result.addresses.length === 0 && result.manualEntryRequired) {
    const hasProvider = hasStreetAddressProvider();
    return NextResponse.json({
      ...result,
      message: hasProvider
        ? "No addresses returned for this postcode. Check your address API key or enter the address manually below."
        : "Postcode recognised. Add PLACEY_API_KEY (free at placey.io — 20 lookups/day) for a street list, or enter the address manually below.",
    });
  }

  return NextResponse.json(result);
}
