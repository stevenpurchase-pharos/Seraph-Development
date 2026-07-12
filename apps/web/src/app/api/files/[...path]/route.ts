import { NextResponse } from "next/server";
import { getSession } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { readUploadedFile, toAppFilePath } from "@/lib/uploads";

/**
 * Authenticated file proxy for people photos (local disk or GCS).
 * Path shape: /api/files/people/<userId>/<filename>
 */
export async function GET(
  _request: Request,
  context: { params: Promise<{ path: string[] }> }
) {
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { path: parts } = await context.params;
  if (!parts?.length || parts.some((p) => p.includes(".."))) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  if (parts[0] !== "people" || !parts[1]) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const personId = parts[1];
  const person = await prisma.user.findFirst({
    where: {
      id: personId,
      organizationId: session.organizationId,
      archivedAt: null,
    },
    select: { id: true },
  });
  if (!person) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const key = parts.join("/");
  const file =
    (await readUploadedFile(toAppFilePath(key))) ??
    (await readUploadedFile(`/uploads/${key}`));

  if (!file) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  return new NextResponse(new Uint8Array(file.buffer), {
    headers: {
      "Content-Type": file.contentType,
      "Cache-Control": "private, max-age=3600",
    },
  });
}
