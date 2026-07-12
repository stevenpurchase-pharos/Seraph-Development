import { SignJWT, jwtVerify } from "jose";
import { cookies } from "next/headers";
import { prisma } from "./db";
import type { UserRole } from "@pharos-hr/shared";
import { roleAtLeast } from "@pharos-hr/shared";

function resolveJwtSecret(): Uint8Array {
  const secret = process.env.JWT_SECRET?.trim();
  // Cloud Run sets K_SERVICE on the running revision. Skip strict checks during
  // `next build` / local Docker image builds.
  const requireStrong =
    Boolean(process.env.K_SERVICE) ||
    process.env.REQUIRE_JWT_SECRET === "1";

  if (requireStrong) {
    if (!secret || secret.length < 32) {
      throw new Error(
        "JWT_SECRET must be set to a strong value (32+ chars) in production"
      );
    }
    if (
      secret === "change-me-in-production" ||
      secret === "pharos-hr-dev-secret-change-in-production" ||
      secret.startsWith("build-time-placeholder")
    ) {
      throw new Error(
        "JWT_SECRET must not use a development/build placeholder in production"
      );
    }
  }
  return new TextEncoder().encode(
    secret || "pharos-hr-dev-secret-change-in-production"
  );
}

const JWT_SECRET = resolveJwtSecret();

export interface SessionUser {
  id: string;
  email: string;
  name: string;
  role: UserRole;
  organizationId: string;
}

export async function createSession(user: SessionUser): Promise<string> {
  return new SignJWT({ ...user })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime("7d")
    .sign(JWT_SECRET);
}

export async function getSession(): Promise<SessionUser | null> {
  const cookieStore = await cookies();
  const token = cookieStore.get("pharos_hr_session")?.value;
  if (!token) return null;

  try {
    const { payload } = await jwtVerify(token, JWT_SECRET);
    const session: SessionUser = {
      id: payload.id as string,
      email: payload.email as string,
      name: payload.name as string,
      role: payload.role as UserRole,
      organizationId: payload.organizationId as string,
    };

    const user = await prisma.user.findUnique({
      where: { id: session.id },
      select: { archivedAt: true },
    });
    if (!user || user.archivedAt) return null;
    return session;
  } catch {
    return null;
  }
}

export async function requireSession(minRole?: UserRole): Promise<SessionUser> {
  const session = await getSession();
  if (!session) throw new Error("Unauthorized");
  if (minRole && !roleAtLeast(session.role, minRole)) {
    throw new Error("Forbidden");
  }
  return session;
}

export async function setSessionCookie(token: string) {
  const cookieStore = await cookies();
  cookieStore.set("pharos_hr_session", token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: 60 * 60 * 24 * 7,
  });
}

export async function clearSessionCookie() {
  const cookieStore = await cookies();
  cookieStore.delete("pharos_hr_session");
}

export type AuthResult =
  | { ok: true; user: SessionUser }
  | { ok: false; reason: "invalid" | "archived" };

export async function authenticateUser(
  email: string,
  password: string
): Promise<AuthResult> {
  const bcrypt = await import("bcryptjs");
  const user = await prisma.user.findUnique({ where: { email } });
  if (!user) return { ok: false, reason: "invalid" };
  if (user.archivedAt) return { ok: false, reason: "archived" };

  const valid = await bcrypt.compare(password, user.passwordHash);
  if (!valid) return { ok: false, reason: "invalid" };

  return {
    ok: true,
    user: {
      id: user.id,
      email: user.email,
      name: user.name,
      role: user.role as UserRole,
      organizationId: user.organizationId,
    },
  };
}
