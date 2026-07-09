import Link from "next/link";

import { redirect } from "next/navigation";

import { getSession } from "@/lib/auth";

import { getAccessibleBuildingIds, isOrgWideRole } from "@/lib/building-access";

import { getDashboardStats, getDueReminders } from "@/lib/reminders";

import { format } from "date-fns";

import { Nav } from "@/components/Nav";



export default async function DashboardPage() {

  const session = await getSession();

  if (!session) redirect("/login");



  const accessible = await getAccessibleBuildingIds(session);

  const buildingIds =

    accessible === "all"

      ? undefined

      : accessible.length > 0

        ? accessible

        : [];



  const [stats, reminders] = await Promise.all([

    getDashboardStats(session.organizationId, buildingIds),

    getDueReminders(session.organizationId, buildingIds),

  ]);



  const pageTitle = isOrgWideRole(session.role) ? "Dashboard" : "My properties";

  const pageDesc = isOrgWideRole(session.role)

    ? "Compliance overview by building across your portfolio"

    : "Your assigned buildings and compliance status";



  return (

    <>

      <Nav user={session} />

      <main className="container">

        <div className="page-header">

          <h1>{pageTitle}</h1>

          <p>{pageDesc}</p>

        </div>



        <div className="grid-4" style={{ marginBottom: "2rem" }}>

          <div className="stat-card">

            <div className="value">{stats.totalDoors}</div>

            <div className="label">Total fire doors</div>

          </div>

          <div className="stat-card">

            <div className="value" style={{ color: "var(--success)" }}>

              {stats.passed}

            </div>

            <div className="label">Passed (latest inspection)</div>

          </div>

          <div className="stat-card">

            <div className="value" style={{ color: "var(--danger)" }}>

              {stats.failed}

            </div>

            <div className="label">Failed (latest inspection)</div>

          </div>

          <div className="stat-card">

            <div className="value" style={{ color: "var(--warning)" }}>

              {stats.outOfCompliance}

            </div>

            <div className="label">Out of compliance</div>

          </div>

        </div>



        <section className="card" style={{ marginBottom: "2rem" }}>

          <h2 style={{ marginBottom: "1rem", fontSize: "1.125rem" }}>

            {isOrgWideRole(session.role) ? "Building summaries" : "Your buildings"}

          </h2>

          {stats.buildingSummaries.length === 0 ? (

            <div className="empty-state">

              {isOrgWideRole(session.role) ? (

                <>

                  No buildings yet.{" "}

                  <Link href="/buildings">Add a building</Link> to get started.

                </>

              ) : (

                "No buildings assigned to your account yet. Contact your administrator."

              )}

            </div>

          ) : (

            <table>

              <thead>

                <tr>

                  <th>Building</th>

                  <th>Block manager</th>

                  <th>Assistant</th>

                  <th>Doors</th>

                  <th>Passed</th>

                  <th>Failed</th>

                  <th>Out of compliance</th>

                </tr>

              </thead>

              <tbody>

                {stats.buildingSummaries.map((b) => (

                  <tr key={b.buildingId}>

                    <td>

                      <Link href={`/buildings/${b.buildingId}`}>

                        {b.buildingName}

                      </Link>

                    </td>

                    <td>{b.blockManagerName ?? "—"}</td>

                    <td>{b.blockManagementAssistantName ?? "—"}</td>

                    <td>{b.totalDoors}</td>

                    <td>

                      <span className="badge badge-success">{b.passed}</span>

                    </td>

                    <td>

                      <span className="badge badge-danger">{b.failed}</span>

                    </td>

                    <td>

                      <span className="badge badge-warning">

                        {b.outOfCompliance}

                      </span>

                    </td>

                  </tr>

                ))}

              </tbody>

            </table>

          )}

        </section>



        {reminders.length > 0 && (

          <section className="card" style={{ marginBottom: "2rem" }}>

            <h2 style={{ marginBottom: "1rem", fontSize: "1.125rem" }}>

              Renewal reminders

            </h2>

            <table>

              <thead>

                <tr>

                  <th>Door</th>

                  <th>Building</th>

                  <th>Due date</th>

                  <th>Status</th>

                </tr>

              </thead>

              <tbody>

                {reminders.map((r) => (

                  <tr key={r.id}>

                    <td>{r.fireDoor.doorRef}</td>

                    <td>{r.fireDoor.building.name}</td>

                    <td>{format(r.dueAt, "dd MMM yyyy")}</td>

                    <td>

                      <span className="badge badge-warning">Reminder due</span>

                    </td>

                  </tr>

                ))}

              </tbody>

            </table>

          </section>

        )}



        <section className="card">

          <h2 style={{ marginBottom: "1rem", fontSize: "1.125rem" }}>

            Recent inspections

          </h2>

          {stats.recentInspections.length === 0 ? (

            <div className="empty-state">No inspections recorded yet.</div>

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

                </tr>

              </thead>

              <tbody>

                {stats.recentInspections.map((insp) => (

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

                        {insp.outcome ?? "pending"}

                      </span>

                    </td>

                    <td style={{ textTransform: "capitalize" }}>

                      {insp.jurisdiction}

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

