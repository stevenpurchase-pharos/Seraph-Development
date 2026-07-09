import { SignJWT, jwtVerify } from "jose";
import { cookies } from "next/headers";
import { prisma } from "./db";
import type { UserRole } from "@pharos/shared";

const JWT_SECRET = new TextEncoder().encode(
  process.env.JWT_SECRET ?? "pharos-dev-secret-change-in-production"
);

export interface SessionUser {
  id: string;
  email: string;
  name: string;
  role: UserRole;
  organizationId: string;
}

export async function createSession(user: SessionUser): Promise<string> {
  return new SignJWT({
    id: user.id,
    email: user.email,
    name: user.name,
    role: user.role,
    organizationId: user.organizationId,
  })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime("7d")
    .sign(JWT_SECRET);
}

export type AuthResult =
  | { ok: true; user: SessionUser }
  | { ok: false; reason: "invalid" | "archived" };

export async function isUserActive(userId: string): Promise<boolean> {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { archivedAt: true },
  });
  return !!user && !user.archivedAt;
}

export async function getSession(): Promise<SessionUser | null> {
  const cookieStore = await cookies();
  const token = cookieStore.get("pharos_session")?.value;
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

    if (!(await isUserActive(session.id))) return null;
    return session;
  } catch {
    return null;
  }
}

export async function requireSession(minRole?: UserRole): Promise<SessionUser> {
  const session = await getSession();
  if (!session) {
    throw new Error("Unauthorized");
  }

  if (minRole) {
    const hierarchy: UserRole[] = [
      "third_party",
      "onsite_staff",
      "block_management_assistant",
      "block_manager",
      "inspector",
      "senior_staff",
      "line_manager",
      "admin",
    ];
    const userLevel = hierarchy.indexOf(session.role);
    const requiredLevel = hierarchy.indexOf(minRole);
    if (userLevel < requiredLevel) {
      throw new Error("Forbidden");
    }
  }

  return session;
}

export async function setSessionCookie(token: string) {
  const cookieStore = await cookies();
  cookieStore.set("pharos_session", token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: 60 * 60 * 24 * 7,
  });
}

export async function clearSessionCookie() {
  const cookieStore = await cookies();
  cookieStore.delete("pharos_session");
}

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

export async function verifyApiToken(
  authHeader: string | null
): Promise<SessionUser | null> {
  if (!authHeader?.startsWith("Bearer ")) return null;
  const token = authHeader.slice(7);
  try {
    const parts = token.split(".");
    if (parts.length !== 3) return null;
    const payload = JSON.parse(
      Buffer.from(parts[1], "base64url").toString()
    );
    if (payload.exp * 1000 < Date.now()) return null;

    const session: SessionUser = {
      id: payload.id,
      email: payload.email,
      name: payload.name,
      role: payload.role,
      organizationId: payload.organizationId,
    };

    if (!(await isUserActive(session.id))) return null;
    return session;
  } catch {
    return null;
  }
}

export async function createApiToken(user: SessionUser): Promise<string> {
  return createSession(user);
}
