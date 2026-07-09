"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { ROLE_LABELS, type UserRole } from "@pharos/shared";
import type { DevAccount } from "@/lib/dev-accounts";

export function DevUserSwitcher({
  accounts,
  currentEmail,
}: {
  accounts: DevAccount[];
  currentEmail: string;
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState<string | null>(null);

  async function switchTo(email: string) {
    if (email === currentEmail) {
      setOpen(false);
      return;
    }
    setLoading(email);
    try {
      const res = await fetch("/api/auth/dev-login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email }),
      });
      if (res.ok) {
        setOpen(false);
        router.push("/dashboard");
        router.refresh();
      }
    } finally {
      setLoading(null);
    }
  }

  return (
    <div className="dev-switcher">
      <button
        type="button"
        className="btn btn-secondary btn-sm dev-switcher-trigger"
        onClick={() => setOpen((v) => !v)}
      >
        Dev switch
      </button>
      {open && (
        <>
          <div className="dev-switcher-backdrop" onClick={() => setOpen(false)} />
          <div className="dev-switcher-menu">
            <p className="dev-switcher-heading">Switch demo user</p>
            {accounts.map((account) => (
              <button
                key={account.email}
                type="button"
                className={`dev-switcher-item${
                  account.email === currentEmail ? " is-current" : ""
                }`}
                disabled={loading !== null}
                onClick={() => switchTo(account.email)}
              >
                <span>{account.label}</span>
                <span className="badge badge-role badge-role-dev">
                  {ROLE_LABELS[account.role as UserRole]}
                </span>
                {loading === account.email && (
                  <span className="dev-switcher-loading">…</span>
                )}
              </button>
            ))}
          </div>
        </>
      )}
    </div>
  );
}
