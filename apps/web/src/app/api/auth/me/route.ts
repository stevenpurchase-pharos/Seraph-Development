import { NextRequest, NextResponse } from "next/server";
import { getSession, verifyApiToken } from "@/lib/auth";

export async function GET(request: NextRequest) {
  const session =
    (await getSession()) ??
    verifyApiToken(request.headers.get("authorization"));

  if (!session) {
    return NextResponse.json({ user: null }, { status: 401 });
  }

  return NextResponse.json({ user: session });
}
