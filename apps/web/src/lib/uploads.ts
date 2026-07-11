import { writeFile, mkdir, unlink, readFile } from "fs/promises";
import path from "path";
import { randomUUID } from "crypto";

export const UPLOAD_DIR = path.join(process.cwd(), "uploads");

export function resolveUploadPath(imagePath: string): string | null {
  if (!imagePath.startsWith("/uploads/")) return null;
  const relative = imagePath.slice("/uploads/".length);
  const filePath = path.normalize(path.join(UPLOAD_DIR, relative));
  if (!path.resolve(filePath).startsWith(path.resolve(UPLOAD_DIR))) return null;
  return filePath;
}

export async function deleteUploadedFile(imagePath: string): Promise<void> {
  const filePath = resolveUploadPath(imagePath);
  if (!filePath) return;
  await unlink(filePath).catch(() => undefined);
}

export async function saveUploadedFile(
  file: File,
  subfolder: string
): Promise<string> {
  const bytes = await file.arrayBuffer();
  const buffer = Buffer.from(bytes);
  const ext = path.extname(file.name) || ".jpg";
  const filename = `${randomUUID()}${ext}`;
  const dir = path.join(UPLOAD_DIR, subfolder);
  await mkdir(dir, { recursive: true });
  const filePath = path.join(dir, filename);
  await writeFile(filePath, buffer);
  return `/uploads/${subfolder}/${filename}`;
}

export async function readUploadedFile(
  imagePath: string
): Promise<{ buffer: Buffer; contentType: string } | null> {
  const filePath = resolveUploadPath(imagePath);
  if (!filePath) return null;
  try {
    const buffer = await readFile(filePath);
    const ext = path.extname(filePath).toLowerCase();
    const contentType =
      ext === ".png"
        ? "image/png"
        : ext === ".webp"
          ? "image/webp"
          : ext === ".gif"
            ? "image/gif"
            : "image/jpeg";
    return { buffer, contentType };
  } catch {
    return null;
  }
}
