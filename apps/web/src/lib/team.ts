import { prisma } from "./db";
import { roleAtLeast, type UserRole } from "@pharos-hr/shared";
import type { SessionUser } from "./auth";

/** Returns user ids in the manager's reporting tree (direct + nested). */
export async function getTeamMemberIds(
  managerId: string,
  organizationId: string
): Promise<string[]> {
  const all = await prisma.user.findMany({
    where: { organizationId, archivedAt: null },
    select: { id: true, managerId: true },
  });

  const children = new Map<string, string[]>();
  for (const u of all) {
    if (!u.managerId) continue;
    const list = children.get(u.managerId) ?? [];
    list.push(u.id);
    children.set(u.managerId, list);
  }

  const result: string[] = [];
  const stack = [...(children.get(managerId) ?? [])];
  while (stack.length) {
    const id = stack.pop()!;
    result.push(id);
    for (const child of children.get(id) ?? []) stack.push(child);
  }
  return result;
}

/** Whether the viewer may open this person's details page. */
export async function canViewPerson(
  session: SessionUser,
  personId: string
): Promise<boolean> {
  if (session.id === personId) return true;
  if (roleAtLeast(session.role as UserRole, "hr_admin")) return true;
  if (!roleAtLeast(session.role as UserRole, "manager")) return false;

  const teamIds = await getTeamMemberIds(session.id, session.organizationId);
  return teamIds.includes(personId);
}
