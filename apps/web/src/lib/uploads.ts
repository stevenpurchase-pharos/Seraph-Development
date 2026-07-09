import { writeFile, mkdir, unlink } from "fs/promises";
import path from "path";
import { v4 as uuidv4 } from "uuid";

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
  const filename = `${uuidv4()}${ext}`;
  const dir = path.join(UPLOAD_DIR, subfolder);
  await mkdir(dir, { recursive: true });
  const filePath = path.join(dir, filename);
  await writeFile(filePath, buffer);
  return `/uploads/${subfolder}/${filename}`;
}

export async function saveBase64Image(
  base64: string,
  subfolder: string
): Promise<string> {
  const matches = base64.match(/^data:image\/(\w+);base64,(.+)$/);
  const ext = matches ? `.${matches[1]}` : ".jpg";
  const data = matches ? matches[2] : base64;
  const buffer = Buffer.from(data, "base64");
  const filename = `${uuidv4()}${ext}`;
  const dir = path.join(UPLOAD_DIR, subfolder);
  await mkdir(dir, { recursive: true });
  const filePath = path.join(dir, filename);
  await writeFile(filePath, buffer);
  return `/uploads/${subfolder}/${filename}`;
}
