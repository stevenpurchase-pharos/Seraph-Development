"use client";

import {
  detectFireDoorsFromBlob,
  getBlobImageSize,
} from "@/lib/detectFireDoorsFromBlob";
import type { DetectedDoor } from "@/lib/detectFireDoorParsing";

async function postDetect(
  floorPlanId: string,
  body: Record<string, unknown>
): Promise<void> {
  await fetch(`/api/floor-plans/${floorPlanId}/detect`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
}

export async function runPlanDoorDetection(
  floorPlanId: string,
  imagePath: string,
  imageBlob?: Blob
): Promise<void> {
  await postDetect(floorPlanId, { phase: "start" });

  try {
    let blob = imageBlob;
    if (!blob) {
      const response = await fetch(imagePath);
      if (!response.ok) throw new Error("Could not load plan image");
      blob = await response.blob();
    }

    const { width, height } = await getBlobImageSize(blob);
    const suggestions: DetectedDoor[] = await detectFireDoorsFromBlob(blob, width, height);

    await postDetect(floorPlanId, {
      suggestions,
      imageWidth: width,
      imageHeight: height,
    });
  } catch {
    await postDetect(floorPlanId, { phase: "failed" });
  }
}
