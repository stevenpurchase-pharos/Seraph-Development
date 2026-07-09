import Link from "next/link";
import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth";
import { prisma } from "@/lib/db";
import {
  getAccessibleBuildingIds,
  buildingWhereForUser,
} from "@/lib/building-access";
import { getJurisdictionConfig } from "@pharos/shared";
import { Nav } from "@/components/Nav";
import { BuildingForm } from "@/components/BuildingForm";

export default async function BuildingsPage() {
  const session = await getSession();
  if (!session) redirect("/login");

  const accessible = await getAccessibleBuildingIds(session);
  const buildings = await prisma.building.findMany({
    where: buildingWhereForUser(session.organizationId, accessible),
    include: { _count: { select: { fireDoors: true, floorPlans: true } } },
    orderBy: { name: "asc" },
  });

  return (
    <>
      <Nav user={session} />
      <main className="container">
        <div className="page-header">
          <h1>Buildings</h1>
          <p>Manage buildings and jurisdiction settings</p>
        </div>

        <div className="grid-2">
          {session.role === "admin" && (
            <section className="card">
              <h2 style={{ marginBottom: "1rem", fontSize: "1.125rem" }}>
                Add building
              </h2>
              <BuildingForm />
            </section>
          )}

          <section className="card" style={session.role !== "admin" ? { gridColumn: "1 / -1" } : undefined}>
            <h2 style={{ marginBottom: "1rem", fontSize: "1.125rem" }}>
              Your buildings ({buildings.length})
            </h2>
            {buildings.length === 0 ? (
              <div className="empty-state">No buildings yet.</div>
            ) : (
              <table>
                <thead>
                  <tr>
                    <th>Name</th>
                    <th>Address</th>
                    <th>Jurisdiction</th>
                    <th>Doors</th>
                  </tr>
                </thead>
                <tbody>
                  {buildings.map((b) => {
                    const config = getJurisdictionConfig(b.jurisdiction);
                    return (
                      <tr key={b.id}>
                        <td>
                          <Link href={`/buildings/${b.id}`}>{b.name}</Link>
                        </td>
                        <td>
                          {b.addressLine1}, {b.city}, {b.postcode}
                        </td>
                        <td>
                          <span className="badge badge-info">{config.label}</span>
                          {b.jurisdictionOverride && (
                            <span style={{ fontSize: "0.75rem", color: "var(--text-muted)", marginLeft: "0.5rem" }}>
                              (manual)
                            </span>
                          )}
                        </td>
                        <td>{b._count.fireDoors}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            )}
          </section>
        </div>
      </main>
    </>
  );
}
