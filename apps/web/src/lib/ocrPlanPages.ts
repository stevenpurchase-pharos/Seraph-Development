import {
  detectAllFloorLevelsFromText,
  pickUnusedFloorLevel,
} from "./detectFloorLevel";
import { cropBlobRegion } from "./ocrImageCrop";

async function recognizeBlob(blob: Blob): Promise<string> {
  const Tesseract = (await import("tesseract.js")).default;
  const worker = await Tesseract.createWorker("eng");
  try {
    const {
      data: { text },
    } = await worker.recognize(blob);
    return text;
  } finally {
    await worker.terminate();
  }
}

async function detectFloorLevelFromBlob(
  blob: Blob,
  usedLevels: Set<string>,
  defaultLevel: string
): Promise<string | null> {
  const titleRegions = [
    await cropBlobRegion(blob, "top", 0.35),
    await cropBlobRegion(blob, "bottom", 0.25),
  ];

  for (const regionBlob of titleRegions) {
    const text = await recognizeBlob(regionBlob);
    const candidates = detectAllFloorLevelsFromText(text);
    const pick = pickUnusedFloorLevel(candidates, usedLevels);
    if (pick) return pick;
  }

  const fullText = await recognizeBlob(blob);
  const fullCandidates = detectAllFloorLevelsFromText(fullText);

  if (
    fullCandidates.includes(defaultLevel) &&
    !usedLevels.has(defaultLevel)
  ) {
    return defaultLevel;
  }

  return pickUnusedFloorLevel(fullCandidates, usedLevels);
}

export async function detectFloorLevelsFromBlobs(
  blobs: Blob[],
  defaultLevels: string[]
): Promise<(string | null)[]> {
  const usedLevels = new Set<string>();
  const levels: (string | null)[] = [];

  for (let i = 0; i < blobs.length; i++) {
    const level = await detectFloorLevelFromBlob(
      blobs[i],
      usedLevels,
      defaultLevels[i] ?? `Level ${i + 1}`
    );
    levels.push(level);
    if (level) usedLevels.add(level);
  }

  return levels;
}
