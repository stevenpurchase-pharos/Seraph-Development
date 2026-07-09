"use client";

import {
  collectOcrTokens,
  detectionsFromOcrTokens,
  type DetectedDoor,
} from "./detectFireDoorParsing";

export async function detectFireDoorsFromBlob(
  blob: Blob,
  imageWidth: number,
  imageHeight: number
): Promise<DetectedDoor[]> {
  const Tesseract = (await import("tesseract.js")).default;
  const worker = await Tesseract.createWorker("eng");

  try {
    const { data } = await worker.recognize(blob);
    const words = collectOcrTokens(data);
    return detectionsFromOcrTokens(words, imageWidth, imageHeight);
  } finally {
    await worker.terminate();
  }
}

export async function getBlobImageSize(
  blob: Blob
): Promise<{ width: number; height: number }> {
  const bitmap = await createImageBitmap(blob);
  const size = { width: bitmap.width, height: bitmap.height };
  bitmap.close();
  return size;
}
