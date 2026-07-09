"use client";

import { useEffect, useRef, useState } from "react";
import type { BuildingMapData } from "@/lib/buildingMap";

type LeafletMap = {
  remove: () => void;
  fitBounds: (bounds: unknown, options?: { padding?: [number, number] }) => void;
  setView: (center: [number, number], zoom: number) => void;
};

type LeafletLayer = {
  addTo: (map: LeafletMap) => LeafletLayer;
};

type LeafletLib = {
  map: (element: HTMLElement, options: Record<string, unknown>) => LeafletMap;
  tileLayer: (url: string, options: Record<string, unknown>) => LeafletLayer;
  polygon: (
    latlngs: [number, number][],
    options: Record<string, unknown>
  ) => LeafletLayer;
  circleMarker: (
    latlng: [number, number],
    options: Record<string, unknown>
  ) => LeafletLayer;
  latLngBounds: (latlngs: [number, number][]) => unknown;
};

declare global {
  interface Window {
    L?: LeafletLib;
  }
}

function loadLeaflet(): Promise<LeafletLib> {
  if (window.L) return Promise.resolve(window.L);

  return new Promise((resolve, reject) => {
    if (!document.querySelector('link[data-leaflet-css]')) {
      const link = document.createElement("link");
      link.rel = "stylesheet";
      link.href = "https://unpkg.com/leaflet@1.9.4/dist/leaflet.css";
      link.setAttribute("data-leaflet-css", "true");
      document.head.appendChild(link);
    }

    const existing = document.querySelector('script[data-leaflet-js]');
    if (existing) {
      existing.addEventListener("load", () => {
        if (window.L) resolve(window.L);
        else reject(new Error("Leaflet failed to load"));
      });
      return;
    }

    const script = document.createElement("script");
    script.src = "https://unpkg.com/leaflet@1.9.4/dist/leaflet.js";
    script.setAttribute("data-leaflet-js", "true");
    script.onload = () => {
      if (window.L) resolve(window.L);
      else reject(new Error("Leaflet failed to load"));
    };
    script.onerror = () => reject(new Error("Leaflet failed to load"));
    document.head.appendChild(script);
  });
}

export function BuildingMapOverview({
  buildingName,
  address,
  mapData,
}: {
  buildingName: string;
  address: string;
  mapData: BuildingMapData | null;
}) {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<LeafletMap | null>(null);
  const [loadError, setLoadError] = useState("");

  useEffect(() => {
    if (!mapData || !containerRef.current) return;

    let cancelled = false;

    loadLeaflet()
      .then((L) => {
        if (cancelled || !containerRef.current) return;

        if (mapRef.current) {
          mapRef.current.remove();
          mapRef.current = null;
        }

        const map = L.map(containerRef.current, {
          zoomControl: true,
          scrollWheelZoom: true,
        });

        L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
          attribution:
            '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
          maxZoom: 20,
        }).addTo(map);

        if (mapData.outline && mapData.outline.length > 2) {
          L.polygon(mapData.outline, {
            color: "#3b82f6",
            weight: 2,
            fillColor: "#3b82f6",
            fillOpacity: 0.25,
          }).addTo(map);

          map.fitBounds(L.latLngBounds(mapData.outline), { padding: [24, 24] });
        } else {
          L.circleMarker([mapData.lat, mapData.lng], {
            radius: 8,
            color: "#3b82f6",
            weight: 2,
            fillColor: "#3b82f6",
            fillOpacity: 0.85,
          }).addTo(map);

          map.setView([mapData.lat, mapData.lng], 18);
        }

        mapRef.current = map;
      })
      .catch(() => {
        if (!cancelled) setLoadError("Could not load map tiles.");
      });

    return () => {
      cancelled = true;
      if (mapRef.current) {
        mapRef.current.remove();
        mapRef.current = null;
      }
    };
  }, [mapData]);

  return (
    <section className="card building-map-panel">
      <h2 style={{ marginBottom: "0.75rem", fontSize: "1.125rem" }}>Building location</h2>
      <p className="form-hint" style={{ marginBottom: "1rem" }}>
        {buildingName} · {address}
      </p>

      {!mapData ? (
        <div className="building-map-fallback">
          <p className="form-hint">
            Could not locate this address on the map. Check the building address is correct.
          </p>
        </div>
      ) : loadError ? (
        <div className="building-map-fallback">
          <p className="form-hint">{loadError}</p>
        </div>
      ) : (
        <div ref={containerRef} className="building-map-canvas" aria-label="Building map" />
      )}
    </section>
  );
}
