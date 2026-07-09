"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  FIRE_DOOR_CATEGORIES,
  FIRE_DOOR_CATEGORY_COLORS,
  FIRE_DOOR_CATEGORY_LABELS,
  type FireDoorCategory,
} from "@pharos/shared";
import { runPlanDoorDetection } from "@/lib/runPlanDoorDetection";
import { EditablePlanDoorMarker } from "@/components/EditablePlanDoorMarker";

export type PlanDoorMarker = {
  id: string;
  doorRef: string;
  planX: number;
  planY: number;
  doorCategory: FireDoorCategory | null;
};

export type PlanSuggestionMarker = {
  id: string;
  planX: number;
  planY: number;
  doorType: FireDoorCategory;
  label: string | null;
};

export type FloorPlanEditorPlan = {
  id: string;
  name: string;
  floorLevel: string;
  imagePath: string;
  scanStatus: string | null;
  fireDoors: PlanDoorMarker[];
  doorSuggestions: PlanSuggestionMarker[];
};

export function FloorPlanEditor({
  plan: initialPlan,
  onClose,
}: {
  plan: FloorPlanEditorPlan;
  onClose: () => void;
}) {
  const router = useRouter();
  const imageWrapRef = useRef<HTMLDivElement>(null);
  const [selectedType, setSelectedType] = useState<FireDoorCategory>("common_fd60");
  const [doors, setDoors] = useState(initialPlan.fireDoors);
  const [suggestions, setSuggestions] = useState(initialPlan.doorSuggestions);
  const [scanStatus, setScanStatus] = useState(initialPlan.scanStatus);
  const [error, setError] = useState("");
  const [placing, setPlacing] = useState(false);

  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") onClose();
    }
    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", onKeyDown);
    return () => {
      document.body.style.overflow = "";
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [onClose]);

  useEffect(() => {
    if (initialPlan.scanStatus != null) return;

    void runPlanDoorDetection(initialPlan.id, initialPlan.imagePath).then(() => {
      setScanStatus("scanning");
    });
  }, [initialPlan.id, initialPlan.imagePath, initialPlan.scanStatus]);

  useEffect(() => {
    if (scanStatus !== "scanning" && scanStatus !== "pending") return;

    const interval = window.setInterval(async () => {
      const res = await fetch(`/api/floor-plans/${initialPlan.id}`);
      if (!res.ok) return;
      const data = await res.json();
      const updated = data.floorPlan;
      setScanStatus(updated.scanStatus);
      setSuggestions(updated.doorSuggestions ?? []);
      setDoors(updated.fireDoors ?? []);
    }, 3000);

    return () => window.clearInterval(interval);
  }, [scanStatus, initialPlan.id]);

  async function handlePlanClick(e: React.MouseEvent<HTMLDivElement>) {
    if ((e.target as HTMLElement).closest(".plan-marker")) return;

    const wrap = imageWrapRef.current;
    if (!wrap || placing) return;

    const rect = wrap.getBoundingClientRect();
    const planX = ((e.clientX - rect.left) / rect.width) * 100;
    const planY = ((e.clientY - rect.top) / rect.height) * 100;

    setError("");
    setPlacing(true);

    try {
      const res = await fetch(`/api/floor-plans/${initialPlan.id}/place-door`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ planX, planY, doorCategory: selectedType }),
      });

      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.error ?? "Failed to place door");
      }

      const { door } = await res.json();
      setDoors((prev) => [
        ...prev,
        {
          id: door.id,
          doorRef: door.doorRef,
          planX: door.planX,
          planY: door.planY,
          doorCategory: door.doorCategory,
        },
      ]);
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to place door");
    } finally {
      setPlacing(false);
    }
  }

  async function handleMoveDoor(id: string, planX: number, planY: number) {
    const res = await fetch(`/api/doors/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ planX, planY }),
    });

    if (!res.ok) {
      const data = await res.json();
      throw new Error(data.error ?? "Failed to move door");
    }

    setDoors((prev) =>
      prev.map((door) => (door.id === id ? { ...door, planX, planY } : door))
    );
    router.refresh();
  }

  async function handleDeleteDoor(id: string) {
    const res = await fetch(`/api/doors/${id}`, { method: "DELETE" });
    if (!res.ok) {
      const data = await res.json();
      throw new Error(data.error ?? "Failed to delete door");
    }

    setDoors((prev) => prev.filter((door) => door.id !== id));
    router.refresh();
  }

  async function handleSuggestionAction(id: string, action: "accept" | "dismiss") {
    setError("");
    const res = await fetch(`/api/floor-plans/suggestions/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action }),
    });

    if (!res.ok) {
      const data = await res.json();
      setError(data.error ?? "Action failed");
      return;
    }

    setSuggestions((prev) => prev.filter((item) => item.id !== id));

    if (action === "accept") {
      const data = await res.json();
      if (data.door) {
        setDoors((prev) => [
          ...prev,
          {
            id: data.door.id,
            doorRef: data.door.doorRef,
            planX: data.door.planX,
            planY: data.door.planY,
            doorCategory: data.door.doorCategory,
          },
        ]);
      }
    }

    router.refresh();
  }

  const scanMessage =
    scanStatus === "scanning" || scanStatus === "pending"
      ? "Scanning plan for fire door labels…"
      : scanStatus === "complete" && suggestions.length > 0
        ? `${suggestions.length} suggested door${suggestions.length === 1 ? "" : "s"} found`
        : scanStatus === "complete"
          ? "Scan complete"
          : scanStatus === "failed"
            ? "Automatic scan could not complete — you can still mark doors manually"
            : null;

  return (
    <div className="plan-editor-overlay" role="dialog" aria-modal="true">
      <div className="plan-editor">
        <div className="plan-editor-header">
          <div>
            <h2>{initialPlan.name}</h2>
            <p>{initialPlan.floorLevel}</p>
          </div>
          <button type="button" className="btn btn-secondary" onClick={onClose}>
            Close
          </button>
        </div>

        {error && <div className="alert alert-error">{error}</div>}

        <div className="plan-editor-toolbar">
          <span className="plan-editor-toolbar-label">Door type to place:</span>
          <div className="door-type-options">
            {FIRE_DOOR_CATEGORIES.map((type) => (
              <button
                key={type}
                type="button"
                className={`door-type-chip${selectedType === type ? " active" : ""}`}
                onClick={() => setSelectedType(type)}
                style={
                  selectedType === type
                    ? {
                        backgroundColor: FIRE_DOOR_CATEGORY_COLORS[type],
                        borderColor: FIRE_DOOR_CATEGORY_COLORS[type],
                      }
                    : { borderColor: FIRE_DOOR_CATEGORY_COLORS[type] }
                }
              >
                {FIRE_DOOR_CATEGORY_LABELS[type]}
              </button>
            ))}
          </div>
        </div>

        {scanMessage && <p className="form-hint plan-editor-scan">{scanMessage}</p>}

        <p className="form-hint plan-editor-hint">
          Select a door type, then click the plan to place it. Drag markers to reposition —
          hover for the reference and delete option.
        </p>

        <div
          ref={imageWrapRef}
          className="plan-editor-canvas"
          onClick={handlePlanClick}
          role="presentation"
        >
          <img src={initialPlan.imagePath} alt={initialPlan.name} draggable={false} />
          {doors.map((door) => (
            <EditablePlanDoorMarker
              key={door.id}
              door={door}
              canvasRef={imageWrapRef}
              onMove={async (id, planX, planY) => {
                try {
                  await handleMoveDoor(id, planX, planY);
                } catch (err) {
                  setError(err instanceof Error ? err.message : "Failed to move door");
                  throw err;
                }
              }}
              onDelete={async (id) => {
                try {
                  await handleDeleteDoor(id);
                } catch (err) {
                  setError(err instanceof Error ? err.message : "Failed to delete door");
                }
              }}
            />
          ))}
          {suggestions.map((suggestion) => (
            <div
              key={suggestion.id}
              className="plan-marker plan-marker-suggestion"
              style={{ left: `${suggestion.planX}%`, top: `${suggestion.planY}%` }}
              data-category={suggestion.doorType}
              onClick={(e) => e.stopPropagation()}
            >
              <span
                className="plan-marker-dot plan-marker-dot-suggestion"
                style={{
                  backgroundColor: FIRE_DOOR_CATEGORY_COLORS[suggestion.doorType],
                }}
              />
              <div className="plan-marker-tooltip">
                <span>{suggestion.label ?? FIRE_DOOR_CATEGORY_LABELS[suggestion.doorType]}</span>
                <div className="plan-marker-actions">
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      handleSuggestionAction(suggestion.id, "accept");
                    }}
                  >
                    Accept
                  </button>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      handleSuggestionAction(suggestion.id, "dismiss");
                    }}
                  >
                    Dismiss
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
