import Link from "next/link";
import { redirect } from "next/navigation";
import { format } from "date-fns";
import { getSession } from "@/lib/auth";
import { getAccessibleBuildingIds } from "@/lib/building-access";
import { prisma } from "@/lib/db";
import { Nav } from "@/components/Nav";

export default async function InspectionsPage() {
  const session = await getSession();
  if (!session) redirect("/login");

  const accessible = await getAccessibleBuildingIds(session);
  const buildingIds =
    accessible === "all"
      ? undefined
      : accessible.length > 0
        ? accessible
        : [];

  const inspections = await prisma.inspection.findMany({
    where: {
      fireDoor: {
        building: {
          organizationId: session.organizationId,
          ...(buildingIds ? { id: { in: buildingIds } } : {}),
        },
      },
    },
    include: {
      fireDoor: { include: { building: true } },
      inspector: true,
    },
    orderBy: { completedAt: "desc" },
    take: 100,
  });

  return (
    <>
      <Nav user={session} />
      <main className="container">
        <div className="page-header">
          <h1>Inspections</h1>
          <p>Full inspection log accessible to senior staff and third parties</p>
        </div>

        <section className="card">
          {inspections.length === 0 ? (
            <div className="empty-state">
              No inspections recorded. Use the mobile app to carry out onsite inspections.
            </div>
          ) : (
            <table>
              <thead>
                <tr>
                  <th>Date</th>
                  <th>Door</th>
                  <th>Building</th>
                  <th>Inspector</th>
                  <th>Outcome</th>
                  <th>Jurisdiction</th>
                  <th>GPS</th>
                </tr>
              </thead>
              <tbody>
                {inspections.map((insp) => (
                  <tr key={insp.id}>
                    <td>
                      {insp.completedAt
                        ? format(insp.completedAt, "dd MMM yyyy HH:mm")
                        : "—"}
                    </td>
                    <td>
                      <Link href={`/doors/${insp.fireDoorId}`}>
                        {insp.fireDoor.doorRef}
                      </Link>
                    </td>
                    <td>{insp.fireDoor.building.name}</td>
                    <td>{insp.inspector.name}</td>
                    <td>
                      <span
                        className={`badge ${
                          insp.outcome === "pass"
                            ? "badge-success"
                            : insp.outcome === "fail"
                              ? "badge-danger"
                              : "badge-warning"
                        }`}
                      >
                        {insp.outcome}
                      </span>
                    </td>
                    <td style={{ textTransform: "capitalize" }}>{insp.jurisdiction}</td>
                    <td style={{ fontSize: "0.8125rem", color: "var(--text-muted)" }}>
                      {insp.latitude
                        ? `${insp.latitude.toFixed(4)}, ${insp.longitude?.toFixed(4)}`
                        : "—"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </section>
      </main>
    </>
  );
}
