"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { DevLoginPanel } from "@/components/DevLoginPanel";

export default function LoginPage() {
  const router = useRouter();

  return (
    <div className="login-page">
      <div className="login-layout">
        <div className="login-card card">
          <h1>Pharos Fire Doors</h1>
          <p className="subtitle">
            Quarterly fire door inspections under the Building Safety Act 2022
          </p>

          <LoginForm
            onSuccess={() => {
              router.push("/dashboard");
              router.refresh();
            }}
          />

          <p style={{ marginTop: "1.5rem", fontSize: "0.875rem", color: "var(--text-muted)" }}>
            Demo password for manual sign-in: demo1234
          </p>
        </div>

        <DevLoginPanel />
      </div>
    </div>
  );
}

function LoginForm({ onSuccess }: { onSuccess: () => void }) {
  const [tab, setTab] = useState<"login" | "register">("login");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError("");
    setLoading(true);

    const form = new FormData(e.currentTarget);
    const body = Object.fromEntries(form.entries());

    try {
      const res = await fetch(`/api/auth/${tab}`, {
        method: tab === "login" ? "POST" : "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });

      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "Something went wrong");
        return;
      }

      onSuccess();
    } catch {
      setError("Network error. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <>
      <div className="tabs">
        <button
          type="button"
          className={`tab ${tab === "login" ? "active" : ""}`}
          onClick={() => setTab("login")}
        >
          Sign in
        </button>
        <button
          type="button"
          className={`tab ${tab === "register" ? "active" : ""}`}
          onClick={() => setTab("register")}
        >
          Register
        </button>
      </div>

      {error && <div className="alert alert-error">{error}</div>}

      <form onSubmit={handleSubmit}>
        {tab === "register" && (
          <>
            <div className="form-group">
              <label htmlFor="name">Your name</label>
              <input id="name" name="name" required />
            </div>
            <div className="form-group">
              <label htmlFor="organizationName">Organisation name</label>
              <input id="organizationName" name="organizationName" required />
            </div>
          </>
        )}
        <div className="form-group">
          <label htmlFor="email">Email</label>
          <input id="email" name="email" type="email" required autoComplete="email" />
        </div>
        <div className="form-group">
          <label htmlFor="password">Password</label>
          <input
            id="password"
            name="password"
            type="password"
            required
            autoComplete={tab === "login" ? "current-password" : "new-password"}
          />
        </div>
        <button
          type="submit"
          className="btn btn-primary"
          style={{ width: "100%" }}
          disabled={loading}
        >
          {loading ? "Please wait…" : tab === "login" ? "Sign in" : "Create account"}
        </button>
      </form>
    </>
  );
}
