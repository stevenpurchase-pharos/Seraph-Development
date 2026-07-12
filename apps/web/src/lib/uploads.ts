import { writeFile, mkdir, unlink, readFile } from "fs/promises";
import path from "path";
import { randomUUID } from "crypto";
import { Storage } from "@google-cloud/storage";

export const UPLOAD_DIR = path.join(process.cwd(), "uploads");

const GCS_BUCKET = process.env.GCS_BUCKET?.trim() || "";

function useGcs() {
  return Boolean(GCS_BUCKET);
}

function getStorage() {
  return new Storage(
    process.env.GOOGLE_CLOUD_PROJECT
      ? { projectId: process.env.GOOGLE_CLOUD_PROJECT }
      : undefined
  );
}

function contentTypeForExt(ext: string): string {
  switch (ext.toLowerCase()) {
    case ".png":
      return "image/png";
    case ".webp":
      return "image/webp";
    case ".gif":
      return "image/gif";
    default:
      return "image/jpeg";
  }
}

/** Public app path for a stored object (local disk or GCS via API). */
export function toAppFilePath(storageKey: string): string {
  const key = storageKey.replace(/^\/+/, "");
  return `/api/files/${key}`;
}

export function parseAppFilePath(imagePath: string): string | null {
  if (imagePath.startsWith("/api/files/")) {
    return imagePath.slice("/api/files/".length);
  }
  if (imagePath.startsWith("/uploads/")) {
    return imagePath.slice("/uploads/".length);
  }
  return null;
}

export function resolveUploadPath(imagePath: string): string | null {
  const relative = parseAppFilePath(imagePath);
  if (!relative || relative.includes("..")) return null;
  const filePath = path.normalize(path.join(UPLOAD_DIR, relative));
  if (!path.resolve(filePath).startsWith(path.resolve(UPLOAD_DIR))) return null;
  return filePath;
}

export async function deleteUploadedFile(imagePath: string): Promise<void> {
  const key = parseAppFilePath(imagePath);
  if (!key) return;

  if (useGcs()) {
    await getStorage()
      .bucket(GCS_BUCKET)
      .file(key)
      .delete({ ignoreNotFound: true });
    return;
  }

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
  const key = `${subfolder.replace(/^\/+|\/+$/g, "")}/${filename}`;

  if (useGcs()) {
    const gcsFile = getStorage().bucket(GCS_BUCKET).file(key);
    await gcsFile.save(buffer, {
      contentType: file.type || contentTypeForExt(ext),
      resumable: false,
      metadata: {
        cacheControl: "private, max-age=3600",
      },
    });
    return toAppFilePath(key);
  }

  const dir = path.join(UPLOAD_DIR, subfolder);
  await mkdir(dir, { recursive: true });
  const filePath = path.join(dir, filename);
  await writeFile(filePath, buffer);
  return toAppFilePath(key);
}

export async function readUploadedFile(
  imagePath: string
): Promise<{ buffer: Buffer; contentType: string } | null> {
  const key = parseAppFilePath(imagePath);
  if (!key) return null;

  if (useGcs()) {
    try {
      const [buffer] = await getStorage().bucket(GCS_BUCKET).file(key).download();
      const ext = path.extname(key);
      return { buffer, contentType: contentTypeForExt(ext) };
    } catch {
      return null;
    }
  }

  const filePath = resolveUploadPath(imagePath);
  if (!filePath) return null;
  try {
    const buffer = await readFile(filePath);
    const ext = path.extname(filePath);
    return { buffer, contentType: contentTypeForExt(ext) };
  } catch {
    return null;
  }
}
