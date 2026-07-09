export async function cropBlobRegion(
  blob: Blob,
  region: "top" | "bottom",
  fraction = 0.35
): Promise<Blob> {
  const bitmap = await createImageBitmap(blob);
  const cropHeight = Math.max(1, Math.floor(bitmap.height * fraction));
  const canvas = document.createElement("canvas");
  canvas.width = bitmap.width;
  canvas.height = cropHeight;
  const ctx = canvas.getContext("2d");
  if (!ctx) {
    bitmap.close();
    throw new Error("Could not create canvas context");
  }

  const sourceY = region === "top" ? 0 : bitmap.height - cropHeight;
  ctx.drawImage(
    bitmap,
    0,
    sourceY,
    bitmap.width,
    cropHeight,
    0,
    0,
    bitmap.width,
    cropHeight
  );
  bitmap.close();

  return new Promise((resolve, reject) => {
    canvas.toBlob((result) => {
      if (result) resolve(result);
      else reject(new Error("Failed to crop image"));
    }, "image/png");
  });
}
