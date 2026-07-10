import { prisma } from "./db";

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
