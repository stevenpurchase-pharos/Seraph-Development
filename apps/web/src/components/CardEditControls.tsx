"use client";

import { useEffect, useState } from "react";

/** Shared Edit / Cancel controls for profile cards. */
export function CardEditControls({
  canEdit,
  editing,
  loading,
  onEdit,
  onCancel,
}: {
  canEdit: boolean;
  editing: boolean;
  loading?: boolean;
  onEdit: () => void;
  onCancel: () => void;
}) {
  if (!canEdit) return null;

  if (editing) {
    return (
      <div className="btn-row">
        <button
          type="button"
          className="btn secondary"
          disabled={loading}
          onClick={onCancel}
        >
          Cancel
        </button>
      </div>
    );
  }

  return (
    <button type="button" className="btn secondary" onClick={onEdit}>
      Edit
    </button>
  );
}

export function useEditableSection(initialKey: unknown) {
  const [editing, setEditing] = useState(false);
  useEffect(() => {
    setEditing(false);
  }, [initialKey]);
  return { editing, setEditing };
}
