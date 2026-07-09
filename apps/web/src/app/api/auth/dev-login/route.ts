import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import {
  createSession,
  setSessionCookie,
  createApiToken,
  type SessionUser,
} from "@/lib/auth";
import { corsResponse, corsOptions } from "@/lib/cors";
import { DEV_ACCOUNTS, isDevLoginEnabled } from "@/lib/dev-accounts";
import type { UserRole } from "@pharos/shared";

export async function OPTIONS(request: NextRequest) {
  return corsOptions(request);
}

export async function GET(request: NextRequest) {
  if (!isDevLoginEnabled()) {
    return corsResponse(request, NextResponse.json({ error: "Not found" }, { status: 404 }));
  }

  return corsResponse(request, NextResponse.json({ accounts: DEV_ACCOUNTS }));
}

export async function POST(request: NextRequest) {
  if (!isDevLoginEnabled()) {
    return corsResponse(request, NextResponse.json({ error: "Not found" }, { status: 404 }));
  }

  try {
    const { email } = await request.json();
    if (!email) {
      return corsResponse(
        request,
        NextResponse.json({ error: "Email required" }, { status: 400 })
      );
    }

    const user = await prisma.user.findUnique({ where: { email } });
    if (!user || user.archivedAt) {
      return corsResponse(
        request,
        NextResponse.json({ error: "Demo account not found" }, { status: 404 })
      );
    }

    const sessionUser: SessionUser = {
      id: user.id,
      email: user.email,
      name: user.name,
      role: user.role as UserRole,
      organizationId: user.organizationId,
    };

    const token = await createSession(sessionUser);
    await setSessionCookie(token);
    const apiToken = await createApiToken(sessionUser);

    return corsResponse(
      request,
      NextResponse.json({ user: sessionUser, token: apiToken })
    );
  } catch (error) {
    console.error("Dev login error:", error);
    return corsResponse(
      request,
      NextResponse.json({ error: "Dev login failed" }, { status: 500 })
    );
  }
}
