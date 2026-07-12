import Link from "next/link";
import { getSession } from "@/lib/auth";
import { getOrgBranding, brandingCssVars } from "@/lib/branding";
import {
  canManageDepartments,
  canManagePayroll,
  roleAtLeast,
} from "@pharos-hr/shared";

export async function AppShell({
  children,
  active,
}: {
  children: React.ReactNode;
  active: string;
}) {
  const session = await getSession();
  if (!session) return null;

  const branding = await getOrgBranding(session.organizationId);
  if (!branding) return null;

  const profileHref = `/people/${session.id}`;
  const links = [
    { href: "/dashboard", label: "Dashboard" },
    { href: "/people", label: "People" },
    { href: profileHref, label: "My profile" },
    { href: "/organogram", label: "Organogram" },
    { href: "/absences", label: "Absences" },
    { href: "/toil", label: "Overtime & TOIL" },
    ...(canManagePayroll(session.role)
      ? [{ href: "/payroll", label: "Payroll" }]
      : []),
    ...(roleAtLeast(session.role, "hr_admin")
      ? [{ href: "/settings/branding", label: "Branding" }]
      : []),
    ...(canManageDepartments(session.role)
      ? [{ href: "/settings/departments", label: "Departments" }]
      : []),
    ...(canManagePayroll(session.role)
      ? [{ href: "/settings/payroll-groups", label: "Payroll groups" }]
      : []),
  ];

  const initial = branding.brandName.slice(0, 1).toUpperCase();
  const legalLine = branding.tradingAs
    ? `${branding.legalName} t/a ${branding.tradingAs}`
    : branding.legalName;

  return (
    <div className="shell" style={brandingCssVars(branding)}>
      <aside className="sidebar">
        <div className="brand-block">
          <div className="brand-mark">{initial}</div>
          <div className="brand-name">{branding.brandName}</div>
          <div className="brand-legal">{legalLine}</div>
        </div>
        <nav className="nav-links">
          {links.map((link) => {
            const isActive =
              active === link.href ||
              (link.href === "/people" &&
                active.startsWith("/people/") &&
                active !== profileHref);
            return (
              <Link
                key={link.href}
                href={link.href}
                className={isActive ? "active" : undefined}
              >
                {link.label}
              </Link>
            );
          })}
        </nav>
        <div className="sidebar-foot">
          <div>{session.name}</div>
          <div className="muted" style={{ color: "rgba(255,255,255,0.7)" }}>
            {session.email}
          </div>
          <form action="/api/auth/logout" method="POST" style={{ marginTop: "0.75rem" }}>
            <button className="btn secondary" type="submit" style={{ width: "100%" }}>
              Sign out
            </button>
          </form>
        </div>
      </aside>
      <main className="main">{children}</main>
    </div>
  );
}
