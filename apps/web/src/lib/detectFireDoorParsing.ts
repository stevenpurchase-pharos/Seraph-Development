import type { FireDoorCategory } from "@pharos/shared";

export type DetectedDoor = {
  planX: number;
  planY: number;
  doorType: FireDoorCategory;
  label: string;
  confidence: number;
};

export type OcrToken = {
  text: string;
  bbox: { x0: number; y0: number; x1: number; y1: number };
  confidence: number;
};

const DOOR_TEXT = /\bFD[\s-]*60\b|\bFD[\s-]*30\b|\bFIRE\s*DOOR\b|\bEXIT\s*(?:DOOR|DR)?\b/i;

function classifyDoorLabel(text: string, context: string): FireDoorCategory {
  const combined = `${text} ${context}`.toUpperCase();

  if (/\bEXIT\b/.test(combined)) return "exit_door";
  if (/FLAT/.test(combined) && /FD[\s-]*60|FD60/.test(combined)) return "flat_fd60";
  if (/COMMON|COM/.test(combined) && /FD[\s-]*60|FD60/.test(combined)) return "common_fd60";
  if (/FD[\s-]*60|FD60/.test(combined)) return "common_fd60";
  if (/FLAT/.test(combined) && /FD[\s-]*30|FD30/.test(combined)) return "flat_fd30";
  if (/COMMON|COM/.test(combined) && /FD[\s-]*30|FD30/.test(combined)) return "common_fd30";
  if (/FD[\s-]*30|FD30/.test(combined)) return "common_fd30";

  return "common_fd60";
}

export function mergeNearbyDetections(
  detections: DetectedDoor[],
  minDistance = 4
): DetectedDoor[] {
  const merged: DetectedDoor[] = [];

  for (const detection of detections) {
    const existing = merged.find(
      (item) =>
        Math.hypot(item.planX - detection.planX, item.planY - detection.planY) < minDistance
    );
    if (!existing || detection.confidence > existing.confidence) {
      if (existing) merged.splice(merged.indexOf(existing), 1);
      merged.push(detection);
    }
  }

  return merged;
}

export function collectOcrTokens(data: unknown): OcrToken[] {
  const page = data as {
    words?: OcrToken[];
    blocks?: Array<{
      paragraphs?: Array<{
        lines?: Array<{
          words?: OcrToken[];
          text?: string;
          bbox?: OcrToken["bbox"];
          confidence?: number;
        }>;
      }>;
    }>;
  };

  if (page.words?.length) return page.words;

  const tokens: OcrToken[] = [];
  for (const block of page.blocks ?? []) {
    for (const paragraph of block.paragraphs ?? []) {
      for (const line of paragraph.lines ?? []) {
        if (line.words?.length) {
          tokens.push(...line.words);
          continue;
        }
        if (line.text && line.bbox) {
          tokens.push({
            text: line.text,
            bbox: line.bbox,
            confidence: line.confidence ?? 0,
          });
        }
      }
    }
  }

  return tokens;
}

export function detectionsFromOcrTokens(
  words: OcrToken[],
  imageWidth: number,
  imageHeight: number
): DetectedDoor[] {
  const detections: DetectedDoor[] = [];

  for (let i = 0; i < words.length; i++) {
    const word = words[i];
    const text = word.text?.trim() ?? "";
    if (!text || !DOOR_TEXT.test(text)) continue;

    const bbox = word.bbox;
    const centerX = ((bbox.x0 + bbox.x1) / 2 / imageWidth) * 100;
    const centerY = ((bbox.y0 + bbox.y1) / 2 / imageHeight) * 100;

    const nearby = words
      .slice(Math.max(0, i - 3), Math.min(words.length, i + 4))
      .map((token) => token.text)
      .join(" ");

    detections.push({
      planX: Math.min(100, Math.max(0, centerX)),
      planY: Math.min(100, Math.max(0, centerY)),
      doorType: classifyDoorLabel(text, nearby),
      label: text,
      confidence: word.confidence / 100,
    });
  }

  return mergeNearbyDetections(detections);
}
