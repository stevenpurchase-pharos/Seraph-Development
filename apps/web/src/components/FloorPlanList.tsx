"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  FloorPlanEditor,
  type FloorPlanEditorPlan,
} from "@/components/FloorPlanEditor";
import type { FireDoorCategory } from "@pharos/shared";

export type FloorPlanSummary = {
  id: string;
  name: string;
  floorLevel: string;
  imagePath: string;
  sortOrder: number;
  scanStatus: string | null;
  fireDoors: {
    id: string;
    doorRef: string;
    planX: number | null;
    planY: number | null;
    doorCategory: FireDoorCategory | null;
  }[];
  doorSuggestions: {
    id: string;
    planX: number;
    planY: number;
    doorType: FireDoorCategory;
    label: string | null;
  }[];
};

const HOLD_MS = 200;
const DRAG_START_PX = 8;

function sortPlans(plans: FloorPlanSummary[]) {
  return [...plans].sort(
    (a, b) => a.sortOrder - b.sortOrder || a.name.localeCompare(b.name)
  );
}

export function FloorPlanList({
  buildingId,
  floorPlans,
}: {
  buildingId: string;
  floorPlans: FloorPlanSummary[];
}) {
  const router = useRouter();
  const [items, setItems] = useState(() => sortPlans(floorPlans));
  const [editorPlan, setEditorPlan] = useState<FloorPlanEditorPlan | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [draggingId, setDraggingId] = useState<string | null>(null);
  const [dropIndex, setDropIndex] = useState<number | null>(null);

  const listRef = useRef<HTMLDivElement>(null);
  const holdTimerRef = useRef<number | null>(null);
  const dragRef = useRef<{
    planId: string;
    pointerId: number;
    startX: number;
    startY: number;
    fromIndex: number;
    dragging: boolean;
    moved: boolean;
  } | null>(null);

  useEffect(() => {
    setItems(sortPlans(floorPlans));
  }, [floorPlans]);

  useEffect(() => {
    return () => {
      if (holdTimerRef.current != null) window.clearTimeout(holdTimerRef.current);
    };
  }, []);

  if (items.length === 0) {
    return null;
  }

  function toEditorPlan(plan: FloorPlanSummary): FloorPlanEditorPlan {
    return {
      id: plan.id,
      name: plan.name,
      floorLevel: plan.floorLevel,
      imagePath: plan.imagePath,
      scanStatus: plan.scanStatus,
      fireDoors: plan.fireDoors
        .filter((door) => door.planX != null && door.planY != null)
        .map((door) => ({
          id: door.id,
          doorRef: door.doorRef,
          planX: door.planX as number,
          planY: door.planY as number,
          doorCategory: door.doorCategory,
        })),
      doorSuggestions: plan.doorSuggestions,
    };
  }

  async function saveOrder(ordered: FloorPlanSummary[]) {
    const res = await fetch("/api/floor-plans/reorder", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        buildingId,
        orderedIds: ordered.map((plan) => plan.id),
      }),
    });

    if (!res.ok) {
      const data = await res.json();
      throw new Error(data.error ?? "Failed to save order");
    }

    router.refresh();
  }

  function reorderItems(fromIndex: number, toIndex: number) {
    if (fromIndex === toIndex) return;

    setItems((prev) => {
      const next = [...prev];
      const [moved] = next.splice(fromIndex, 1);
      next.splice(toIndex, 0, moved);
      saveOrder(next).catch((err) => {
        setError(err instanceof Error ? err.message : "Failed to save order");
        setItems(sortPlans(floorPlans));
      });
      return next;
    });
  }

  function clearHoldTimer() {
    if (holdTimerRef.current != null) {
      window.clearTimeout(holdTimerRef.current);
      holdTimerRef.current = null;
    }
  }

  function beginDrag(planId: string) {
    const drag = dragRef.current;
    if (!drag || drag.dragging) return;
    drag.dragging = true;
    setDraggingId(planId);
  }

  function resolveDropIndex(clientX: number, clientY: number): number | null {
    const drag = dragRef.current;
    if (!drag?.dragging || !listRef.current) return null;

    const cards = listRef.current.querySelectorAll<HTMLElement>("[data-plan-index]");
    for (const card of cards) {
      if (card.dataset.planId === drag.planId) continue;
      const rect = card.getBoundingClientRect();
      if (
        clientX >= rect.left &&
        clientX <= rect.right &&
        clientY >= rect.top &&
        clientY <= rect.bottom
      ) {
        const index = Number(card.dataset.planIndex);
        return Number.isNaN(index) ? null : index;
      }
    }

    return null;
  }

  function handlePointerDown(
    e: React.PointerEvent<HTMLElement>,
    plan: FloorPlanSummary,
    index: number
  ) {
    if ((e.target as HTMLElement).closest("button")) return;

    clearHoldTimer();
    dragRef.current = {
      planId: plan.id,
      pointerId: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      fromIndex: index,
      dragging: false,
      moved: false,
    };

    holdTimerRef.current = window.setTimeout(() => {
      beginDrag(plan.id);
    }, HOLD_MS);

    e.currentTarget.setPointerCapture(e.pointerId);
  }

  function handlePointerMove(e: React.PointerEvent<HTMLElement>) {
    const drag = dragRef.current;
    if (!drag || drag.pointerId !== e.pointerId) return;

    const distance = Math.hypot(e.clientX - drag.startX, e.clientY - drag.startY);
    if (distance > DRAG_START_PX) {
      drag.moved = true;
      if (!drag.dragging) {
        clearHoldTimer();
        beginDrag(drag.planId);
      }
    }

    if (!drag.dragging) return;

    const targetIndex = resolveDropIndex(e.clientX, e.clientY);
    setDropIndex(targetIndex);
  }

  function handlePointerUp(
    e: React.PointerEvent<HTMLElement>,
    plan: FloorPlanSummary
  ) {
    clearHoldTimer();
    const drag = dragRef.current;
    dragRef.current = null;

    if (drag?.dragging) {
      const toIndex = resolveDropIndex(e.clientX, e.clientY) ?? dropIndex;
      if (toIndex != null && drag.fromIndex !== toIndex) {
        reorderItems(drag.fromIndex, toIndex);
      }
    } else if (drag && !drag.moved) {
      setEditorPlan(toEditorPlan(plan));
    }

    setDraggingId(null);
    setDropIndex(null);

    try {
      e.currentTarget.releasePointerCapture(e.pointerId);
    } catch {
      // Pointer may already be released.
    }
  }

  function handlePointerCancel() {
    clearHoldTimer();
    dragRef.current = null;
    setDraggingId(null);
    setDropIndex(null);
  }

  async function handleDelete(plan: FloorPlanSummary) {
    if (!confirm(`Delete "${plan.name}" (${plan.floorLevel})?`)) return;

    setError("");
    setDeletingId(plan.id);

    try {
      const res = await fetch(`/api/floor-plans/${plan.id}`, { method: "DELETE" });
      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.error ?? "Delete failed");
      }
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Delete failed");
    } finally {
      setDeletingId(null);
    }
  }

  return (
    <>
      {error && <div className="alert alert-error">{error}</div>}

      <p className="form-hint" style={{ marginBottom: "1rem" }}>
        Click a plan to mark doors. Click, hold, and drag a card to reorder.
      </p>

      <div className="floor-plan-list" ref={listRef}>
        {items.map((plan, index) => (
          <article
            key={plan.id}
            data-plan-index={index}
            data-plan-id={plan.id}
            className={`floor-plan-item${
              draggingId === plan.id ? " floor-plan-item-dragging" : ""
            }${dropIndex === index ? " floor-plan-item-drop-target" : ""}`}
            onPointerDown={(e) => handlePointerDown(e, plan, index)}
            onPointerMove={handlePointerMove}
            onPointerUp={(e) => handlePointerUp(e, plan)}
            onPointerCancel={handlePointerCancel}
          >
            <div className="floor-plan-thumb">
              <img src={plan.imagePath} alt={plan.name} draggable={false} />
              <span className="plan-page-zoom-hint">Click to mark doors</span>
              {plan.scanStatus === "scanning" || plan.scanStatus === "pending" ? (
                <span className="floor-plan-scan-badge">Scanning…</span>
              ) : null}
              {plan.doorSuggestions.length > 0 ? (
                <span className="floor-plan-suggest-badge">
                  {plan.doorSuggestions.length} suggestion
                  {plan.doorSuggestions.length === 1 ? "" : "s"}
                </span>
              ) : null}
            </div>
            <div className="floor-plan-meta">
              <div>
                <strong>{plan.name}</strong>
                <span>{plan.floorLevel}</span>
              </div>
              <button
                type="button"
                className="btn btn-secondary floor-plan-delete"
                onClick={() => handleDelete(plan)}
                disabled={deletingId === plan.id}
              >
                {deletingId === plan.id ? "Deleting…" : "Delete"}
              </button>
            </div>
          </article>
        ))}
      </div>

      {editorPlan && (
        <FloorPlanEditor plan={editorPlan} onClose={() => setEditorPlan(null)} />
      )}
    </>
  );
}
