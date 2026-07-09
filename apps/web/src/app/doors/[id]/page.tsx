import Link from "next/link";
import { redirect, notFound } from "next/navigation";
import { format } from "date-fns";
import { getSession } from "@/lib/auth";
import { userCanAccessBuilding } from "@/lib/building-access";
import { prisma } from "@/lib/db";
import { getJurisdictionConfig } from "@pharos/shared";
import { Nav } from "@/components/Nav";

export default async function DoorDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const session = await getSession();
  if (!session) redirect("/login");

  const { id } = await params;
  const door = await prisma.fireDoor.findFirst({
    where: { id, building: { organizationId: session.organizationId } },
    include: {
      building: true,
      floorPlan: true,
      inspections: {
        orderBy: { completedAt: "desc" },
        include: {
          inspector: true,
          photos: true,
          checkResults: true,
        },
      },
      reminders: { orderBy: { dueAt: "desc" }, take: 5 },
    },
  });

  if (!door) notFound();

  if (!(await userCanAccessBuilding(session, door.buildingId))) {
    notFound();
  }

  const config = getJurisdictionConfig(door.building.jurisdiction);

  return (
    <>
      <Nav user={session} />
      <main className="container">
        <div className="page-header">
          <p style={{ marginBottom: "0.5rem" }}>
            <Link href={`/buildings/${door.buildingId}`}>← {door.building.name}</Link>
          </p>
          <h1>{door.doorRef}</h1>
          <p>{door.locationDescription}</p>
        </div>

        <div className="grid-2" style={{ marginBottom: "2rem" }}>
          <div className="card">
            <h3 style={{ marginBottom: "0.75rem" }}>Door details</h3>
            <p><strong>Building:</strong> {door.building.name}</p>
            <p><strong>ID method:</strong> {door.identificationMethod.replace("_", " ")}</p>
            {door.qrCode && <p><strong>QR code:</strong> {door.qrCode}</p>}
            {door.rfidTag && <p><strong>RFID/NFC:</strong> {door.rfidTag}</p>}
            <p><strong>Jurisdiction:</strong> {config.label}</p>
          </div>
          <div className="card">
            <h3 style={{ marginBottom: "0.75rem" }}>Compliance</h3>
            <p>
              <strong>Frequency:</strong> Every {config.inspectionFrequencyMonths} months
            </p>
            {door.reminders[0] && (
              <p>
                <strong>Next due:</strong>{" "}
                {format(door.reminders[0].dueAt, "dd MMM yyyy")}
              </p>
            )}
          </div>
        </div>

        <section className="card">
          <h2 style={{ marginBottom: "1rem", fontSize: "1.125rem" }}>
            Inspection history ({door.inspections.length})
          </h2>
          {door.inspections.length === 0 ? (
            <div className="empty-state">No inspections yet.</div>
          ) : (
            door.inspections.map((insp) => (
              <div
                key={insp.id}
                style={{
                  borderBottom: "1px solid var(--border)",
                  padding: "1rem 0",
                }}
              >
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                  <div>
                    <strong>
                      {insp.completedAt
                        ? format(insp.completedAt, "dd MMM yyyy HH:mm")
                        : "In progress"}
                    </strong>
                    <span style={{ marginLeft: "1rem", color: "var(--text-muted)" }}>
                      {insp.inspector.name}
                    </span>
                  </div>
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
                </div>
                {insp.latitude && insp.longitude && (
                  <p style={{ fontSize: "0.875rem", color: "var(--text-muted)", marginTop: "0.5rem" }}>
                    GPS: {insp.latitude.toFixed(5)}, {insp.longitude.toFixed(5)}
                    {insp.gpsAccuracy && ` (±${Math.round(insp.gpsAccuracy)}m)`}
                  </p>
                )}
                {insp.notes && (
                  <p style={{ marginTop: "0.5rem", fontSize: "0.9375rem" }}>{insp.notes}</p>
                )}
                {insp.photos.length > 0 && (
                  <div style={{ display: "flex", gap: "0.5rem", marginTop: "0.75rem", flexWrap: "wrap" }}>
                    {insp.photos.map((photo) => (
                      <img
                        key={photo.id}
                        src={photo.filePath}
                        alt={photo.caption ?? "Inspection photo"}
                        style={{ width: 120, height: 90, objectFit: "cover", borderRadius: 4 }}
                      />
                    ))}
                  </div>
                )}
              </div>
            ))
          )}
        </section>
      </main>
    </>
  );
}
