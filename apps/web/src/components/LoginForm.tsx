"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

const demos = [
  { email: "admin@pharos.demo", label: "Pharos — Org admin" },
  { email: "senior@pharos.demo", label: "Pharos — Senior manager" },
  { email: "manager@pharos.demo", label: "Pharos — Manager" },
  { email: "employee@pharos.demo", label: "Pharos — Employee" },
  { email: "hr@pharos.demo", label: "Pharos — HR admin" },
  { email: "payroll@pharos.demo", label: "Pharos — Payroll" },
  { email: "compressed@pharos.demo", label: "Pharos — Compressed week" },
  { email: "software@pharos.demo", label: "Pharos — Software user only" },
  { email: "admin@northline.demo", label: "Northline — Org admin (white-label)" },
];

export function LoginForm() {
  const router = useRouter();
  const [email, setEmail] = useState("admin@pharos.demo");
  const [password, setPassword] = useState("demo1234");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function submit(nextEmail = email, nextPassword = password) {
    setError("");
    setLoading(true);
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: nextEmail, password: nextPassword }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "Sign-in failed");
        return;
      }
      router.push("/dashboard");
      router.refresh();
    } catch {
      setError("Network error");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void submit();
        }}
      >
        <label htmlFor="email">Email</label>
        <input
          id="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          autoComplete="username"
        />
        <label htmlFor="password">Password</label>
        <input
          id="password"
          type="password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          autoComplete="current-password"
        />
        {error ? <div className="error">{error}</div> : null}
        <button className="btn" type="submit" disabled={loading} style={{ width: "100%" }}>
          {loading ? "Signing in…" : "Sign in"}
        </button>
      </form>

      <p className="muted" style={{ marginTop: "1.25rem" }}>
        Demo password: <strong>demo1234</strong>
      </p>
      <div className="btn-row" style={{ marginTop: "0.75rem" }}>
        {demos.map((d) => (
          <button
            key={d.email}
            type="button"
            className="btn secondary"
            disabled={loading}
            onClick={() => {
              setEmail(d.email);
              setPassword("demo1234");
              void submit(d.email, "demo1234");
            }}
          >
            {d.label}
          </button>
        ))}
      </div>
    </div>
  );
}
