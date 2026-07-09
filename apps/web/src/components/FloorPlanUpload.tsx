"use client";

import { useCallback, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { extractPlanPages, type ExtractedPlanPage } from "@/lib/extractPlanPages";
import { detectFloorLevelsFromBlobs } from "@/lib/ocrPlanPages";
import { runPlanDoorDetection } from "@/lib/runPlanDoorDetection";
import { PlanImageLightbox } from "@/components/PlanImageLightbox";

type PlanPage = ExtractedPlanPage & {
  name: string;
  floorLevel: string;
  floorLevelFromOcr: boolean;
};

type LightboxImage = {
  src: string;
  alt: string;
};

const FLOOR_LEVELS = [
  "Basement",
  "Ground floor",
  "First floor",
  "Second floor",
  "Third floor",
  "Fourth floor",
  "Fifth floor",
];

function defaultFloorLevel(index: number): string {
  return FLOOR_LEVELS[index] ?? `Level ${index + 1}`;
}

function defaultName(baseName: string, pageNumber: number, total: number): string {
  if (total === 1) return baseName || "Floor plan";
  return `${baseName} – page ${pageNumber}`;
}

function planNameFromLevel(level: string): string {
  return `${level} plan`;
}

function revokePreviews(pages: PlanPage[]) {
  pages.forEach((p) => URL.revokeObjectURL(p.previewUrl));
}

function applyOcrLevels(
  pages: Omit<PlanPage, "floorLevelFromOcr">[],
  detected: (string | null)[]
): PlanPage[] {
  return pages.map((page, index) => {
    const ocrLevel = detected[index];
    if (!ocrLevel) {
      return { ...page, floorLevelFromOcr: false };
    }

    return {
      ...page,
      floorLevel: ocrLevel,
      name: planNameFromLevel(ocrLevel),
      floorLevelFromOcr: true,
    };
  });
}

function PlanPreview({
  src,
  alt,
  pageNumber,
  onZoom,
}: {
  src: string;
  alt: string;
  pageNumber?: number;
  onZoom: () => void;
}) {
  return (
    <button
      type="button"
      className="plan-page-preview"
      onClick={onZoom}
      aria-label={`Zoom ${alt}`}
    >
      <img src={src} alt={alt} />
      {pageNumber !== undefined && (
        <span className="plan-page-badge">Page {pageNumber}</span>
      )}
      <span className="plan-page-zoom-hint">Click to zoom</span>
    </button>
  );
}

export function FloorPlanUpload({ buildingId }: { buildingId: string }) {
  const router = useRouter();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [parsing, setParsing] = useState(false);
  const [ocrRunning, setOcrRunning] = useState(false);
  const [multiPages, setMultiPages] = useState<PlanPage[] | null>(null);
  const [singlePage, setSinglePage] = useState<PlanPage | null>(null);
  const [lightbox, setLightbox] = useState<LightboxImage | null>(null);
  const [dragIndex, setDragIndex] = useState<number | null>(null);
  const [dropIndex, setDropIndex] = useState<number | null>(null);

  const resetFileInput = useCallback(() => {
    if (fileInputRef.current) fileInputRef.current.value = "";
  }, []);

  const clearSelection = useCallback(() => {
    if (multiPages) revokePreviews(multiPages);
    if (singlePage) revokePreviews([singlePage]);
    setMultiPages(null);
    setSinglePage(null);
    setLightbox(null);
    resetFileInput();
  }, [multiPages, singlePage, resetFileInput]);

  async function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;

    setError("");
    setParsing(true);
    setOcrRunning(false);
    if (multiPages) revokePreviews(multiPages);
    if (singlePage) revokePreviews([singlePage]);
    setMultiPages(null);
    setSinglePage(null);
    setLightbox(null);

    try {
      const extracted = await extractPlanPages(file);
      const baseName = file.name.replace(/\.[^.]+$/, "").replace(/[-_]/g, " ");
      const enriched = extracted.map((page, index) => ({
        ...page,
        name: defaultName(baseName, page.pageNumber, extracted.length),
        floorLevel: defaultFloorLevel(index),
      }));

      setParsing(false);
      setOcrRunning(true);

      let withOcr: PlanPage[];
      try {
        const defaultLevels = enriched.map((_, index) => defaultFloorLevel(index));
        const detected = await detectFloorLevelsFromBlobs(
          enriched.map((p) => p.blob),
          defaultLevels
        );
        withOcr = applyOcrLevels(enriched, detected);
      } catch {
        withOcr = enriched.map((page) => ({ ...page, floorLevelFromOcr: false }));
      }

      if (withOcr.length > 1) {
        setMultiPages(withOcr);
      } else {
        setSinglePage(withOcr[0]);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not read file");
      resetFileInput();
    } finally {
      setParsing(false);
      setOcrRunning(false);
    }
  }

  async function uploadPages(pages: PlanPage[]) {
    setError("");
    setLoading(true);

    try {
      for (const page of pages) {
        const form = new FormData();
        form.set("buildingId", buildingId);
        form.set("name", page.name.trim());
        form.set("floorLevel", page.floorLevel.trim());
        form.set(
          "file",
          new File([page.blob], page.fileName, {
            type: page.blob.type || "image/png",
          })
        );

        const res = await fetch("/api/floor-plans", {
          method: "POST",
          body: form,
        });

        if (!res.ok) {
          const data = await res.json();
          throw new Error(data.error ?? `Upload failed for page ${page.pageNumber}`);
        }

        const { floorPlan } = await res.json();
        void runPlanDoorDetection(floorPlan.id, floorPlan.imagePath, page.blob);
      }

      revokePreviews(pages);
      setMultiPages(null);
      setSinglePage(null);
      setLightbox(null);
      resetFileInput();
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Upload failed");
    } finally {
      setLoading(false);
    }
  }

  async function handleSingleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!singlePage) return;

    const form = new FormData(e.currentTarget);
    await uploadPages([
      {
        ...singlePage,
        name: (form.get("name") as string) ?? singlePage.name,
        floorLevel: (form.get("floorLevel") as string) ?? singlePage.floorLevel,
      },
    ]);
  }

  async function handleMultiSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!multiPages) return;
    await uploadPages(multiPages);
  }

  function updateMultiPage(
    pageNumber: number,
    field: "name" | "floorLevel",
    value: string
  ) {
    setMultiPages(
      (prev) =>
        prev?.map((p) => {
          if (p.pageNumber !== pageNumber) return p;
          const updated = { ...p, [field]: value };
          if (field === "floorLevel") updated.floorLevelFromOcr = false;
          return updated;
        }) ?? null
    );
  }

  function reorderMultiPages(fromIndex: number, toIndex: number) {
    setMultiPages((prev) => {
      if (!prev) return null;
      const next = [...prev];
      const [moved] = next.splice(fromIndex, 1);
      next.splice(toIndex, 0, moved);
      return next;
    });
  }

  const statusMessage = parsing
    ? "Reading file…"
    : ocrRunning
      ? "Detecting floor levels from plan text…"
      : null;

  return (
    <>
      {error && <div className="alert alert-error">{error}</div>}

      <div className="form-group">
        <label htmlFor="fp-file">Plan file (PNG, JPG, PDF)</label>
        <input
          ref={fileInputRef}
          id="fp-file"
          name="file"
          type="file"
          accept="image/*,.pdf,application/pdf"
          onChange={handleFileChange}
          disabled={parsing || ocrRunning || loading}
        />
        {statusMessage && (
          <p className="form-hint" style={{ marginTop: "0.5rem" }}>
            {statusMessage}
          </p>
        )}
      </div>

      {singlePage && (
        <form onSubmit={handleSingleSubmit}>
          <PlanPreview
            src={singlePage.previewUrl}
            alt="Plan preview"
            onZoom={() =>
              setLightbox({ src: singlePage.previewUrl, alt: "Plan preview" })
            }
          />
          <div className="form-group">
            <label htmlFor="fp-name">Plan name</label>
            <input
              id="fp-name"
              name="name"
              required
              key={`name-${singlePage.previewUrl}`}
              defaultValue={singlePage.name}
              placeholder="Ground floor plan"
            />
          </div>
          <div className="form-group">
            <label htmlFor="fp-level">Floor level</label>
            <input
              id="fp-level"
              name="floorLevel"
              required
              key={`level-${singlePage.previewUrl}`}
              defaultValue={singlePage.floorLevel}
              placeholder="Ground floor"
            />
            {singlePage.floorLevelFromOcr && (
              <p className="form-hint">Detected from plan text via OCR</p>
            )}
          </div>
          <div style={{ display: "flex", gap: "0.75rem" }}>
            <button type="submit" className="btn btn-primary" disabled={loading}>
              {loading ? "Uploading…" : "Upload plan"}
            </button>
            <button
              type="button"
              className="btn btn-secondary"
              onClick={clearSelection}
              disabled={loading}
            >
              Cancel
            </button>
          </div>
        </form>
      )}

      {multiPages && (
        <div
          className="modal-overlay"
          role="dialog"
          aria-modal="true"
          aria-labelledby="multi-page-title"
        >
          <div className="modal">
            <div className="modal-header">
              <div>
                <h2 id="multi-page-title">Multiple pages detected</h2>
                <p>
                  This file has {multiPages.length} pages. Drag cards to set the order,
                  click a preview to zoom in, then name each plan and confirm its floor
                  level.
                </p>
              </div>
              <button
                type="button"
                className="btn btn-secondary"
                onClick={clearSelection}
                disabled={loading}
                aria-label="Close"
              >
                Cancel
              </button>
            </div>

            <form onSubmit={handleMultiSubmit}>
              <div className="plan-page-grid">
                {multiPages.map((page, index) => (
                  <div
                    key={page.pageNumber}
                    className={`plan-page-card${
                      dragIndex === index ? " plan-page-card-dragging" : ""
                    }${dropIndex === index ? " plan-page-card-drop-target" : ""}`}
                    onDragOver={(e) => {
                      e.preventDefault();
                      setDropIndex(index);
                    }}
                    onDragLeave={() => {
                      if (dropIndex === index) setDropIndex(null);
                    }}
                    onDrop={(e) => {
                      e.preventDefault();
                      if (dragIndex !== null && dragIndex !== index) {
                        reorderMultiPages(dragIndex, index);
                      }
                      setDragIndex(null);
                      setDropIndex(null);
                    }}
                  >
                    <div
                      className="plan-page-drag-handle"
                      draggable
                      onDragStart={() => setDragIndex(index)}
                      onDragEnd={() => {
                        setDragIndex(null);
                        setDropIndex(null);
                      }}
                    >
                      ⋮⋮ Drag to reorder
                    </div>
                    <PlanPreview
                      src={page.previewUrl}
                      alt={`Page ${page.pageNumber} preview`}
                      pageNumber={page.pageNumber}
                      onZoom={() =>
                        setLightbox({
                          src: page.previewUrl,
                          alt: `Page ${page.pageNumber}`,
                        })
                      }
                    />
                    <div className="form-group">
                      <label htmlFor={`name-${page.pageNumber}`}>Plan name</label>
                      <input
                        id={`name-${page.pageNumber}`}
                        value={page.name}
                        onChange={(e) =>
                          updateMultiPage(page.pageNumber, "name", e.target.value)
                        }
                        required
                      />
                    </div>
                    <div className="form-group" style={{ marginBottom: 0 }}>
                      <label htmlFor={`level-${page.pageNumber}`}>Floor level</label>
                      <input
                        id={`level-${page.pageNumber}`}
                        value={page.floorLevel}
                        onChange={(e) =>
                          updateMultiPage(page.pageNumber, "floorLevel", e.target.value)
                        }
                        required
                      />
                      {page.floorLevelFromOcr && (
                        <p className="form-hint">Detected from plan text via OCR</p>
                      )}
                    </div>
                  </div>
                ))}
              </div>

              <div className="modal-footer">
                <button type="submit" className="btn btn-primary" disabled={loading}>
                  {loading ? "Uploading…" : `Upload ${multiPages.length} plans`}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {lightbox && (
        <PlanImageLightbox
          src={lightbox.src}
          alt={lightbox.alt}
          onClose={() => setLightbox(null)}
        />
      )}
    </>
  );
}
