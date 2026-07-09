"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import type { BuildingMapData } from "@/lib/buildingMap";

type PhotoSource = "streetview" | "upload";

type StreetViewConfig = {
  embedUrl: string;
  externalUrl: string;
  hasApiKey: boolean;
};

export function BuildingPhotoPanel({
  buildingId,
  photoPath,
  photoSource,
  mapData,
}: {
  buildingId: string;
  photoPath: string | null;
  photoSource: string | null;
  mapData: BuildingMapData | null;
}) {
  const router = useRouter();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [tab, setTab] = useState<PhotoSource>(
    photoSource === "upload" ? "upload" : "streetview"
  );
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [streetView, setStreetView] = useState<StreetViewConfig | null>(null);
  const [streetViewLoading, setStreetViewLoading] = useState(false);

  const activeSource = photoSource as PhotoSource | null;
  const hasSavedUpload = activeSource === "upload" && !!photoPath;
  const hasSavedStreetView = activeSource === "streetview";

  const displayMode = hasSavedUpload
    ? "upload"
    : hasSavedStreetView
      ? "streetview"
      : tab === "streetview" && mapData
        ? "streetview"
        : "fallback";

  useEffect(() => {
    if (!mapData) {
      setStreetView(null);
      return;
    }

    let cancelled = false;
    setStreetViewLoading(true);

    fetch(`/api/buildings/${buildingId}/street-view`)
      .then(async (res) => {
        if (!res.ok) {
          const data = await res.json();
          throw new Error(data.error ?? "Could not load Street View");
        }
        return res.json() as Promise<StreetViewConfig>;
      })
      .then((data) => {
        if (!cancelled) setStreetView(data);
      })
      .catch((err) => {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : "Could not load Street View");
        }
      })
      .finally(() => {
        if (!cancelled) setStreetViewLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [buildingId, mapData]);

  async function saveStreetView() {
    if (!mapData) return;

    setLoading(true);
    setError("");

    try {
      const res = await fetch(`/api/buildings/${buildingId}/photo`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ source: "streetview" }),
      });

      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.error ?? "Could not save Street View photo");
      }

      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save Street View photo");
    } finally {
      setLoading(false);
    }
  }

  async function handleUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;

    setLoading(true);
    setError("");

    try {
      const form = new FormData();
      form.set("file", file);

      const res = await fetch(`/api/buildings/${buildingId}/photo`, {
        method: "POST",
        body: form,
      });

      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.error ?? "Upload failed");
      }

      if (fileInputRef.current) fileInputRef.current.value = "";
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Upload failed");
    } finally {
      setLoading(false);
    }
  }

  async function clearPhoto() {
    setLoading(true);
    setError("");

    try {
      const res = await fetch(`/api/buildings/${buildingId}/photo`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ source: "clear" }),
      });

      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.error ?? "Could not remove photo");
      }

      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not remove photo");
    } finally {
      setLoading(false);
    }
  }

  return (
    <section className="card building-photo-panel">
      <h2 style={{ marginBottom: "0.75rem", fontSize: "1.125rem" }}>Building photo</h2>
      <p className="form-hint" style={{ marginBottom: "1rem" }}>
        Use Street View or upload your own photo of the building.
      </p>

      {error && <div className="alert alert-error">{error}</div>}

      <div className="building-photo-display">
        {displayMode === "upload" ? (
          <img src={photoPath!} alt="Building" className="building-photo-image" />
        ) : displayMode === "streetview" && streetView?.embedUrl ? (
          <iframe
            title="Street View"
            src={streetView.embedUrl}
            className="building-photo-iframe"
            loading="lazy"
            referrerPolicy="no-referrer-when-downgrade"
            allowFullScreen
          />
        ) : displayMode === "streetview" && streetViewLoading ? (
          <div className="building-photo-fallback">
            <p className="form-hint">Loading Street View…</p>
          </div>
        ) : (
          <div className="building-photo-fallback">
            <p className="form-hint">
              {mapData
                ? "Choose Street View or upload a photo below."
                : "Upload a photo, or add a valid address to use Street View."}
            </p>
          </div>
        )}
      </div>

      <div className="tabs" style={{ marginTop: "1rem" }}>
        <button
          type="button"
          className={`tab${tab === "streetview" ? " active" : ""}`}
          onClick={() => setTab("streetview")}
        >
          Street View
        </button>
        <button
          type="button"
          className={`tab${tab === "upload" ? " active" : ""}`}
          onClick={() => setTab("upload")}
        >
          Upload
        </button>
      </div>

      {tab === "streetview" && (
        <div style={{ marginTop: "1rem" }}>
          {mapData ? (
            <>
              <p className="form-hint" style={{ marginBottom: "0.75rem" }}>
                Street View uses the building location from the address.
                {!streetView?.hasApiKey && (
                  <>
                    {" "}
                    Add <code>GOOGLE_MAPS_API_KEY</code> to <code>.env</code> for the official
                    Google embed.
                  </>
                )}
              </p>
              <div style={{ display: "flex", flexWrap: "wrap", gap: "0.75rem" }}>
                <button
                  type="button"
                  className="btn btn-primary"
                  onClick={saveStreetView}
                  disabled={loading}
                >
                  {loading ? "Saving…" : "Use Street View photo"}
                </button>
                {streetView?.externalUrl && (
                  <a
                    href={streetView.externalUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="btn btn-secondary"
                  >
                    Open in Google Maps
                  </a>
                )}
              </div>
            </>
          ) : (
            <p className="form-hint">
              Street View is unavailable until the building address can be located on the map.
            </p>
          )}
        </div>
      )}

      {tab === "upload" && (
        <div style={{ marginTop: "1rem" }}>
          <div className="form-group">
            <label htmlFor="building-photo-file">Photo file (PNG, JPG)</label>
            <input
              ref={fileInputRef}
              id="building-photo-file"
              type="file"
              accept="image/*"
              onChange={handleUpload}
              disabled={loading}
            />
          </div>
          {(photoPath || photoSource) && (
            <button
              type="button"
              className="btn btn-secondary"
              onClick={clearPhoto}
              disabled={loading}
            >
              {loading ? "Removing…" : "Remove photo"}
            </button>
          )}
        </div>
      )}
    </section>
  );
}
