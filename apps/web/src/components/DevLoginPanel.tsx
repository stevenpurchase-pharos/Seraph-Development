"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { ROLE_LABELS, type UserRole } from "@pharos/shared";
import type { DevAccount } from "@/lib/dev-accounts";

export function DevLoginPanel() {
  const router = useRouter();
  const [accounts, setAccounts] = useState<DevAccount[]>([]);
  const [ready, setReady] = useState(false);
  const [signingIn, setSigningIn] = useState<string | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    fetch("/api/auth/dev-login")
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (data?.accounts) setAccounts(data.accounts);
      })
      .catch(() => {})
      .finally(() => setReady(true));
  }, []);

  async function switchTo(email: string) {
    setError("");
    setSigningIn(email);
    try {
      const res = await fetch("/api/auth/dev-login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "Could not sign in");
        return;
      }
      router.push("/dashboard");
      router.refresh();
    } catch {
      setError("Network error");
    } finally {
      setSigningIn(null);
    }
  }

  if (!ready || accounts.length === 0) {
    return null;
  }

  return (
    <div className="dev-login-panel">
      <p className="dev-login-title">Developer quick login</p>
      <p className="dev-login-desc">
        Switch between demo roles to test access and workflows. Development only.
      </p>
      {error && <div className="alert alert-error">{error}</div>}
      <div className="dev-login-grid">
        {accounts.map((account) => (
          <button
            key={account.email}
            type="button"
            className="dev-login-card"
            disabled={signingIn !== null}
            onClick={() => switchTo(account.email)}
          >
            <span className="dev-login-card-label">{account.label}</span>
            <span className="badge badge-role badge-role-dev">
              {ROLE_LABELS[account.role as UserRole]}
            </span>
            <span className="dev-login-card-desc">{account.description}</span>
            {signingIn === account.email && (
              <span className="dev-login-loading">Signing in…</span>
            )}
          </button>
        ))}
      </div>
    </div>
  );
}
