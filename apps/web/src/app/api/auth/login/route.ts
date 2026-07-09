import { NextRequest, NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { prisma } from "@/lib/db";
import {
  authenticateUser,
  createSession,
  setSessionCookie,
  createApiToken,
} from "@/lib/auth";
import { corsResponse, corsOptions } from "@/lib/cors";

export async function OPTIONS(request: NextRequest) {
  return corsOptions(request);
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { email, password } = body;

    if (!email || !password) {
      return corsResponse(
        request,
        NextResponse.json({ error: "Email and password required" }, { status: 400 })
      );
    }

    const user = await authenticateUser(email, password);
    if (!user.ok) {
      const message =
        user.reason === "archived"
          ? "This account has been archived and cannot sign in."
          : "Invalid credentials";
      return corsResponse(
        request,
        NextResponse.json({ error: message }, { status: 401 })
      );
    }

    const token = await createSession(user.user);
    await setSessionCookie(token);

    const apiToken = await createApiToken(user.user);

    return corsResponse(
      request,
      NextResponse.json({ user: user.user, token: apiToken })
    );
  } catch (error) {
    console.error("Login error:", error);
    return corsResponse(
      request,
      NextResponse.json({ error: "Login failed" }, { status: 500 })
    );
  }
}
export async function PUT(request: NextRequest) {
  try {
    const body = await request.json();
    const { email, password, name, organizationName } = body;

    if (!email || !password || !name || !organizationName) {
      return NextResponse.json({ error: "All fields required" }, { status: 400 });
    }

    const existing = await prisma.user.findUnique({ where: { email } });
    if (existing) {
      return NextResponse.json({ error: "Email already registered" }, { status: 409 });
    }

    const passwordHash = await bcrypt.hash(password, 12);
    const org = await prisma.organization.create({
      data: { name: organizationName },
    });

    const user = await prisma.user.create({
      data: {
        email,
        passwordHash,
        name,
        role: "admin",
        organizationId: org.id,
      },
    });

    const sessionUser = {
      id: user.id,
      email: user.email,
      name: user.name,
      role: user.role as "admin",
      organizationId: org.id,
    };

    const token = await createSession(sessionUser);
    await setSessionCookie(token);

    return corsResponse(
      request,
      NextResponse.json({ user: sessionUser, token })
    );
  } catch (error) {
    console.error("Register error:", error);
    return corsResponse(
      request,
      NextResponse.json({ error: "Registration failed" }, { status: 500 })
    );
  }
}