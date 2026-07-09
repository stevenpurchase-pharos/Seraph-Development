"use client";



import { useRouter } from "next/navigation";

import type { SessionUser } from "@/lib/auth";

import { ROLE_LABELS } from "@pharos/shared";

import { DevUserSwitcher } from "@/components/DevUserSwitcher";

import { DEV_ACCOUNTS } from "@/lib/dev-accounts";



export function Nav({

  user,

  devMode = process.env.NODE_ENV === "development" ||
    process.env.NEXT_PUBLIC_ENABLE_DEV_LOGIN === "true",

}: {

  user: SessionUser;

  devMode?: boolean;

}) {

  const router = useRouter();



  async function logout() {

    await fetch("/api/auth/logout", { method: "POST" });

    router.push("/login");

    router.refresh();

  }



  return (

    <nav className="nav">

      <div className="nav-inner">

        <a href="/dashboard" className="nav-brand">

          Pharos Fire Doors

        </a>

        <div className="nav-links">

          <a href="/dashboard">

            {user.role === "admin" ? "Dashboard" : "My properties"}

          </a>

          <a href="/buildings">Buildings</a>

          <a href="/inspections">Inspections</a>

          {user.role === "admin" && <a href="/admin/users">Users</a>}

          {devMode && (

            <DevUserSwitcher accounts={DEV_ACCOUNTS} currentEmail={user.email} />

          )}

          <span style={{ color: "var(--text-muted)", fontSize: "0.875rem" }}>

            {user.name} · {ROLE_LABELS[user.role]}

          </span>

          <button

            onClick={logout}

            className="btn btn-secondary"

            style={{ padding: "0.375rem 0.875rem", fontSize: "0.875rem" }}

          >

            Sign out

          </button>

        </div>

      </div>

    </nav>

  );

}

