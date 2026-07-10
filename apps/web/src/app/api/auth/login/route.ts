import { NextResponse } from "next/server";
import {
  authenticateUser,
  createSession,
  setSessionCookie,
} from "@/lib/auth";

export async function POST(request: Request) {
  const body = await request.json();
  const email = String(body.email ?? "").trim().toLowerCase();
  const password = String(body.password ?? "");

  if (!email || !password) {
    return NextResponse.json({ error: "Email and password required" }, { status: 400 });
  }

  const result = await authenticateUser(email, password);
  if (!result.ok) {
    return NextResponse.json(
      { error: result.reason === "archived" ? "Account archived" : "Invalid credentials" },
      { status: 401 }
    );
  }

  const token = await createSession(result.user);
  await setSessionCookie(token);
  return NextResponse.json({ user: result.user });
}
