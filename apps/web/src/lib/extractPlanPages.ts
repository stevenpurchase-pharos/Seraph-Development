export type ExtractedPlanPage = {
  pageNumber: number;
  previewUrl: string;
  blob: Blob;
  fileName: string;
};

export async function extractPlanPages(file: File): Promise<ExtractedPlanPage[]> {
  const isPdf =
    file.type === "application/pdf" || file.name.toLowerCase().endsWith(".pdf");

  if (isPdf) {
    return extractPdfPages(file);
  }

  const previewUrl = URL.createObjectURL(file);
  return [
    {
      pageNumber: 1,
      previewUrl,
      blob: file,
      fileName: file.name,
    },
  ];
}

async function extractPdfPages(file: File): Promise<ExtractedPlanPage[]> {
  const pdfjs = await import("pdfjs-dist");
  pdfjs.GlobalWorkerOptions.workerSrc = `https://unpkg.com/pdfjs-dist@${pdfjs.version}/build/pdf.worker.min.mjs`;

  const data = await file.arrayBuffer();
  const pdf = await pdfjs.getDocument({ data }).promise;
  const baseName = file.name.replace(/\.pdf$/i, "");
  const pages: ExtractedPlanPage[] = [];

  for (let i = 1; i <= pdf.numPages; i++) {
    const page = await pdf.getPage(i);
    const viewport = page.getViewport({ scale: 2 });
    const canvas = document.createElement("canvas");
    canvas.width = viewport.width;
    canvas.height = viewport.height;
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("Could not create canvas context");

    await page.render({ canvasContext: ctx, viewport }).promise;

    const blob = await new Promise<Blob>((resolve, reject) => {
      canvas.toBlob((b) => {
        if (b) resolve(b);
        else reject(new Error("Failed to render PDF page"));
      }, "image/png");
    });

    pages.push({
      pageNumber: i,
      previewUrl: URL.createObjectURL(blob),
      blob,
      fileName: `${baseName}-page-${i}.png`,
    });
  }

  return pages;
}
