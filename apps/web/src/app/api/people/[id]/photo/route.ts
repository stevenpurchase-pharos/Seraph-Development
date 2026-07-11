import { NextResponse } from "next/server";
import { getSession } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { canViewPerson } from "@/lib/team";
import { deleteUploadedFile, saveUploadedFile } from "@/lib/uploads";
import { roleAtLeast } from "@pharos-hr/shared";

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await context.params;
  if (!(await canViewPerson(session, id))) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const canEdit =
    session.id === id || roleAtLeast(session.role, "hr_admin");
  if (!canEdit) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const form = await request.formData();
  const file = form.get("photo");
  if (!(file instanceof File) || file.size === 0) {
    return NextResponse.json({ error: "Photo file required" }, { status: 400 });
  }
  if (!file.type.startsWith("image/")) {
    return NextResponse.json({ error: "File must be an image" }, { status: 400 });
  }
  if (file.size > 5 * 1024 * 1024) {
    return NextResponse.json({ error: "Image must be under 5MB" }, { status: 400 });
  }

  const user = await prisma.user.findFirst({
    where: { id, organizationId: session.organizationId },
  });
  if (!user) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  if (user.photoPath) {
    await deleteUploadedFile(user.photoPath);
  }

  const photoPath = await saveUploadedFile(file, `people/${id}`);
  const updated = await prisma.user.update({
    where: { id },
    data: { photoPath },
  });

  return NextResponse.json({ photoPath: updated.photoPath });
}
