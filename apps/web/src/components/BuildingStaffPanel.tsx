"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

interface StaffUser {
  id: string;
  name: string;
}

interface BuildingStaffPanelProps {
  buildingId: string;
  blockManager: StaffUser | null;
  blockManagementAssistant: StaffUser | null;
  blockManagers: StaffUser[];
  assistants: StaffUser[];
  isAdmin: boolean;
}

export function BuildingStaffPanel({
  buildingId,
  blockManager,
  blockManagementAssistant,
  blockManagers,
  assistants,
  isAdmin,
}: BuildingStaffPanelProps) {
  const [editing, setEditing] = useState(false);

  return (
    <>
      <aside className="building-staff-inline">
        <p className="building-staff-label">Block management</p>
        <div className="building-staff-people">
          <span className="building-staff-person">
            <span className="building-staff-role">Manager</span>
            {blockManager?.name ?? "Not assigned"}
          </span>
          <span className="building-staff-sep">·</span>
          <span className="building-staff-person">
            <span className="building-staff-role">Assistant</span>
            {blockManagementAssistant?.name ?? "Not assigned"}
          </span>
          {isAdmin && (
            <button
              type="button"
              className="btn btn-secondary btn-sm building-staff-edit"
              onClick={() => setEditing(true)}
            >
              Edit
            </button>
          )}
        </div>
      </aside>

      {editing && (
        <EditStaffModal
          buildingId={buildingId}
          blockManager={blockManager}
          blockManagementAssistant={blockManagementAssistant}
          blockManagers={blockManagers}
          assistants={assistants}
          onClose={() => setEditing(false)}
        />
      )}
    </>
  );
}

function EditStaffModal({
  buildingId,
  blockManager,
  blockManagementAssistant,
  blockManagers,
  assistants,
  onClose,
}: {
  buildingId: string;
  blockManager: StaffUser | null;
  blockManagementAssistant: StaffUser | null;
  blockManagers: StaffUser[];
  assistants: StaffUser[];
  onClose: () => void;
}) {
  const router = useRouter();
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [managerId, setManagerId] = useState(blockManager?.id ?? "");
  const [assistantId, setAssistantId] = useState(
    blockManagementAssistant?.id ?? ""
  );

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setLoading(true);

    try {
      const res = await fetch(`/api/buildings/${buildingId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          blockManagerId: managerId || null,
          blockManagementAssistantId: assistantId || null,
        }),
      });

      const json = await res.json();
      if (!res.ok) {
        setError(json.error ?? "Failed to update assignments");
        return;
      }

      onClose();
      router.refresh();
    } catch {
      setError("Failed to update assignments");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div
      className="modal-overlay"
      role="dialog"
      aria-modal="true"
      aria-labelledby="edit-staff-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="modal" style={{ maxWidth: "480px" }}>
        <div className="modal-header">
          <div>
            <h2 id="edit-staff-title">Edit block management team</h2>
            <p>Assign the block manager and assistant for this building</p>
          </div>
          <button type="button" className="btn btn-secondary" onClick={onClose}>
            Cancel
          </button>
        </div>

        <form onSubmit={handleSubmit}>
          {error && (
            <div className="alert alert-error" style={{ marginBottom: "1rem" }}>
              {error}
            </div>
          )}

          <div className="form-group">
            <label htmlFor="blockManager">Block manager</label>
            <select
              id="blockManager"
              value={managerId}
              onChange={(e) => setManagerId(e.target.value)}
            >
              <option value="">Not assigned</option>
              {blockManagers.map((u) => (
                <option key={u.id} value={u.id}>
                  {u.name}
                </option>
              ))}
            </select>
          </div>

          <div className="form-group">
            <label htmlFor="blockAssistant">Block management assistant</label>
            <select
              id="blockAssistant"
              value={assistantId}
              onChange={(e) => setAssistantId(e.target.value)}
            >
              <option value="">Not assigned</option>
              {assistants.map((u) => (
                <option key={u.id} value={u.id}>
                  {u.name}
                </option>
              ))}
            </select>
          </div>

          <div className="modal-footer">
            <button type="submit" className="btn btn-primary" disabled={loading}>
              {loading ? "Saving…" : "Save changes"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
