import Link from "next/link";
import { redirect, notFound } from "next/navigation";
import { getSession } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { userCanAccessBuilding } from "@/lib/building-access";
import { deriveIdentificationMethods } from "@/lib/identification-methods";
import {
  getJurisdictionConfig,
  IDENTIFICATION_METHOD_LABELS,
  PRIMARY_TESTING_MODE_LABELS,
} from "@pharos/shared";
import { getBuildingMapData } from "@/lib/buildingMap";
import { getBuildingComplianceSummary } from "@/lib/reminders";
import { Nav } from "@/components/Nav";
import { DoorForm } from "@/components/DoorForm";
import { BuildingMapOverview } from "@/components/BuildingMapOverview";
import { BuildingPhotoPanel } from "@/components/BuildingPhotoPanel";
import { FloorPlanUpload } from "@/components/FloorPlanUpload";
import { FloorPlanList } from "@/components/FloorPlanList";
import { BuildingStaffPanel } from "@/components/BuildingStaffPanel";

export default async function BuildingDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const session = await getSession();
  if (!session) redirect("/login");

  const { id } = await params;
  const building = await prisma.building.findFirst({
    where: { id, organizationId: session.organizationId },
    include: {
      blockManager: { select: { id: true, name: true } },
      blockManagementAssistant: { select: { id: true, name: true } },
      fireDoors: {
        include: {
          inspections: { orderBy: { completedAt: "desc" }, take: 1 },
        },
      },
      floorPlans: {
        orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }],
        include: {
          fireDoors: {
            select: {
              id: true,
              doorRef: true,
              planX: true,
              planY: true,
              doorCategory: true,
            },
          },
          doorSuggestions: {
            where: { status: "pending" },
            select: {
              id: true,
              planX: true,
              planY: true,
              doorType: true,
              label: true,
            },
          },
        },
      },
    },
  });

  if (!building) notFound();

  if (!(await userCanAccessBuilding(session, id))) {
    notFound();
  }

  const identificationMethods = deriveIdentificationMethods(building.fireDoors);

  const [config, mapData, summary, blockManagers, assistants] = await Promise.all([
    Promise.resolve(getJurisdictionConfig(building.jurisdiction)),
    getBuildingMapData(building),
    getBuildingComplianceSummary(id, session.organizationId),
    session.role === "admin"
      ? prisma.user.findMany({
          where: { organizationId: session.organizationId, role: "block_manager" },
          select: { id: true, name: true },
          orderBy: { name: "asc" },
        })
      : Promise.resolve([]),
    session.role === "admin"
      ? prisma.user.findMany({
          where: {
            organizationId: session.organizationId,
            role: "block_management_assistant",
          },
          select: { id: true, name: true },
          orderBy: { name: "asc" },
        })
      : Promise.resolve([]),
  ]);

  const address = `${building.addressLine1}, ${building.city}, ${building.postcode}`;

  return (
    <>
      <Nav user={session} />
      <main className="container">
        <div className="page-header building-page-header">
          <div className="building-page-header-main">
            <p style={{ marginBottom: "0.5rem" }}>
              <Link href="/buildings">← Buildings</Link>
            </p>
            <h1>{building.name}</h1>
            <p>
              {building.addressLine1}, {building.city}, {building.postcode} ·{" "}
              {config.label} ({config.legislation})
            </p>
          </div>
          <BuildingStaffPanel
            buildingId={building.id}
            blockManager={building.blockManager}
            blockManagementAssistant={building.blockManagementAssistant}
            blockManagers={blockManagers}
            assistants={assistants}
            isAdmin={session.role === "admin"}
          />
        </div>

        {summary && (
          <div className="grid-4" style={{ marginBottom: "2rem" }}>
            <div className="stat-card">
              <div className="value">{summary.totalDoors}</div>
              <div className="label">Fire doors</div>
            </div>
            <div className="stat-card">
              <div className="value" style={{ color: "var(--success)" }}>
                {summary.passed}
              </div>
              <div className="label">Passed</div>
            </div>
            <div className="stat-card">
              <div className="value" style={{ color: "var(--danger)" }}>
                {summary.failed}
              </div>
              <div className="label">Failed</div>
            </div>
            <div className="stat-card">
              <div className="value" style={{ color: "var(--warning)" }}>
                {summary.outOfCompliance}
              </div>
              <div className="label">Out of compliance</div>
            </div>
          </div>
        )}

        <div className="alert alert-info" style={{ marginBottom: "2rem" }}>
          {config.summary} Inspections required every{" "}
          {config.inspectionFrequencyMonths} months. Reminders sent{" "}
          {config.reminderLeadDays} days before due. Testing mode:{" "}
          {PRIMARY_TESTING_MODE_LABELS[building.primaryTestingMode]}.
        </div>

        <section className="card" style={{ marginBottom: "2rem" }}>
          <h2 style={{ marginBottom: "1rem", fontSize: "1.125rem" }}>
            Door identification methods
          </h2>
          <p style={{ color: "var(--text-muted)", marginBottom: "1rem" }}>
            Use the mobile app to start an inspection. These are the identification
            methods configured for doors at this building.
          </p>
          <div style={{ display: "flex", flexWrap: "wrap", gap: "0.5rem" }}>
            {identificationMethods.map((method) => (
              <span key={method} className="badge badge-info">
                {IDENTIFICATION_METHOD_LABELS[method]}
              </span>
            ))}
          </div>
        </section>

        <div className="building-overview-grid">
          <BuildingPhotoPanel
            buildingId={building.id}
            photoPath={building.photoPath}
            photoSource={building.photoSource}
            mapData={mapData}
          />
          <BuildingMapOverview
            buildingName={building.name}
            address={address}
            mapData={mapData}
          />
        </div>

        <section className="card">
          <h2 style={{ marginBottom: "1rem", fontSize: "1.125rem" }}>
            Fire doors ({building.fireDoors.length})
          </h2>
          {building.fireDoors.length === 0 ? (
            <div className="empty-state">No fire doors registered.</div>
          ) : (
            <table>
              <thead>
                <tr>
                  <th>Ref</th>
                  <th>Location</th>
                  <th>ID method</th>
                  <th>Last inspection</th>
                  <th></th>
                </tr>
              </thead>
              <tbody>
                {building.fireDoors.map((door) => (
                  <tr key={door.id}>
                    <td>{door.doorRef}</td>
                    <td>{door.locationDescription}</td>
                    <td style={{ textTransform: "capitalize" }}>
                      {door.identificationMethod.replace("_", " ")}
                    </td>
                    <td>
                      {door.inspections[0]?.completedAt
                        ? new Date(door.inspections[0].completedAt).toLocaleDateString("en-GB")
                        : "Never"}
                    </td>
                    <td>
                      <Link href={`/doors/${door.id}`}>View</Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </section>

        <section className="card" style={{ marginTop: "1.5rem" }}>
          <h2 style={{ marginBottom: "1rem", fontSize: "1.125rem" }}>
            Register fire door
          </h2>
          <DoorForm buildingId={building.id} floorPlans={building.floorPlans} />
        </section>

        <section className="card" style={{ marginTop: "1.5rem" }}>
          <h2 style={{ marginBottom: "1rem", fontSize: "1.125rem" }}>
            Floor plans ({building.floorPlans.length})
          </h2>

          <FloorPlanList buildingId={building.id} floorPlans={building.floorPlans} />

          {building.floorPlans.length === 0 && (
            <div className="empty-state" style={{ padding: "2rem 1rem" }}>
              No floor plans uploaded yet.
            </div>
          )}

          <div
            className={
              building.floorPlans.length > 0 ? "floor-plan-upload-section" : undefined
            }
          >
            {building.floorPlans.length > 0 && (
              <h3 style={{ marginBottom: "1rem", fontSize: "1rem" }}>Upload another plan</h3>
            )}
            <FloorPlanUpload buildingId={building.id} />
          </div>
        </section>
      </main>
    </>
  );
}
