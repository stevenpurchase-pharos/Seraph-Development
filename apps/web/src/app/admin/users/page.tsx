import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { Nav } from "@/components/Nav";
import { UserManagementPanel } from "@/components/UserManagementPanel";
import { userListSelect } from "@/lib/users";
import type { ManagedUser } from "@/components/UserList";

export default async function AdminUsersPage() {
  const session = await getSession();
  if (!session) redirect("/login");
  if (session.role !== "admin") redirect("/dashboard");

  const [users, buildings] = await Promise.all([
    prisma.user.findMany({
      where: { organizationId: session.organizationId },
      select: userListSelect,
      orderBy: { name: "asc" },
    }),
    prisma.building.findMany({
      where: { organizationId: session.organizationId },
      select: { id: true, name: true, city: true, postcode: true },
      orderBy: { name: "asc" },
    }),
  ]);

  const serializedUsers: ManagedUser[] = users.map((u) => ({
    ...u,
    role: u.role as ManagedUser["role"],
    archivedAt: u.archivedAt?.toISOString() ?? null,
  }));

  return (
    <>
      <Nav user={session} />
      <main className="container">
        <div className="page-header">
          <h1>User management</h1>
          <p>Create, edit, and archive users across your organisation</p>
        </div>

        <UserManagementPanel
          users={serializedUsers}
          buildings={buildings}
          currentAdminId={session.id}
        />
      </main>
    </>
  );
}
