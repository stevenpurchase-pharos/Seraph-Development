"use client";

import { useRef, useState } from "react";
import {
  FIRE_DOOR_CATEGORY_COLORS,
  FIRE_DOOR_CATEGORY_LABELS,
  type FireDoorCategory,
} from "@pharos/shared";

type DoorMarker = {
  id: string;
  doorRef: string;
  planX: number;
  planY: number;
  doorCategory: FireDoorCategory | null;
};

function clampPercent(value: number) {
  return Math.min(100, Math.max(0, value));
}

export function EditablePlanDoorMarker({
  door,
  canvasRef,
  onMove,
  onDelete,
}: {
  door: DoorMarker;
  canvasRef: React.RefObject<HTMLDivElement | null>;
  onMove: (id: string, planX: number, planY: number) => Promise<void>;
  onDelete: (id: string) => Promise<void>;
}) {
  const category = door.doorCategory ?? "common_fd60";
  const [position, setPosition] = useState({ x: door.planX, y: door.planY });
  const [dragging, setDragging] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const dragRef = useRef<{ pointerId: number; moved: boolean } | null>(null);

  function coordsFromEvent(clientX: number, clientY: number) {
    const canvas = canvasRef.current;
    if (!canvas) return null;
    const rect = canvas.getBoundingClientRect();
    return {
      planX: clampPercent(((clientX - rect.left) / rect.width) * 100),
      planY: clampPercent(((clientY - rect.top) / rect.height) * 100),
    };
  }

  function handlePointerDown(e: React.PointerEvent<HTMLDivElement>) {
    e.stopPropagation();
    dragRef.current = { pointerId: e.pointerId, moved: false };
    setDragging(true);
    e.currentTarget.setPointerCapture(e.pointerId);
  }

  function handlePointerMove(e: React.PointerEvent<HTMLDivElement>) {
    const drag = dragRef.current;
    if (!drag || drag.pointerId !== e.pointerId) return;

    drag.moved = true;
    const coords = coordsFromEvent(e.clientX, e.clientY);
    if (coords) setPosition({ x: coords.planX, y: coords.planY });
  }

  async function handlePointerUp(e: React.PointerEvent<HTMLDivElement>) {
    const drag = dragRef.current;
    dragRef.current = null;
    setDragging(false);

    try {
      e.currentTarget.releasePointerCapture(e.pointerId);
    } catch {
      // Already released.
    }

    if (!drag?.moved) return;

    const coords = coordsFromEvent(e.clientX, e.clientY);
    if (!coords) return;

    const previous = { ...position };
    setPosition({ x: coords.planX, y: coords.planY });

    try {
      await onMove(door.id, coords.planX, coords.planY);
    } catch {
      setPosition(previous);
    }
  }

  async function handleDelete(e: React.MouseEvent<HTMLButtonElement>) {
    e.stopPropagation();
    if (deleting) return;
    setDeleting(true);
    try {
      await onDelete(door.id);
    } finally {
      setDeleting(false);
    }
  }

  return (
    <div
      className={`plan-marker plan-marker-door${dragging ? " is-dragging" : ""}`}
      style={{ left: `${position.x}%`, top: `${position.y}%` }}
      data-category={category}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onClick={(e) => e.stopPropagation()}
    >
      <span
        className="plan-marker-dot"
        style={{ backgroundColor: FIRE_DOOR_CATEGORY_COLORS[category as FireDoorCategory] }}
        aria-hidden="true"
      />
      <div className="plan-marker-tooltip">
        <strong>{door.doorRef}</strong>
        <span>{FIRE_DOOR_CATEGORY_LABELS[category as FireDoorCategory]}</span>
        <button type="button" onClick={handleDelete} disabled={deleting}>
          {deleting ? "Deleting…" : "Delete"}
        </button>
      </div>
    </div>
  );
}
