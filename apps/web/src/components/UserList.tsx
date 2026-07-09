"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { ROLE_LABELS, ONSITE_JOB_TITLES, type UserRole } from "@pharos/shared";
import { BuildingPicker, type BuildingOption } from "@/components/BuildingPicker";

const ASSIGNABLE_ROLES: UserRole[] = [
  "block_manager",
  "block_management_assistant",
  "inspector",
  "line_manager",
  "senior_staff",
  "onsite_staff",
  "third_party",
  "admin",
];

export interface ManagedUser {
  id: string;
  email: string;
  name: string;
  role: UserRole;
  jobTitle: string | null;
  archivedAt: string | null;
  managedBuildings: { id: string; name: string }[];
  assistedBuildings: { id: string; name: string }[];
  buildingAssignments: {
    buildingId: string;
    building: { id: string; name: string };
  }[];
  _count: { inspections: number };
}

function userBuildingLabel(user: ManagedUser): string {
  if (user.managedBuildings[0]) return user.managedBuildings[0].name;
  if (user.assistedBuildings[0]) return user.assistedBuildings[0].name;
  if (user.buildingAssignments.length > 0) {
    return user.buildingAssignments.map((a) => a.building.name).join(", ");
  }
  return "—";
}

function userBuildingIds(user: ManagedUser): string[] {
  if (user.managedBuildings[0]) return [user.managedBuildings[0].id];
  if (user.assistedBuildings[0]) return [user.assistedBuildings[0].id];
  return user.buildingAssignments.map((a) => a.buildingId);
}

export function UserList({
  users,
  buildings,
  currentAdminId,
}: {
  users: ManagedUser[];
  buildings: BuildingOption[];
  currentAdminId: string;
}) {
  const router = useRouter();
  const [editUser, setEditUser] = useState<ManagedUser | null>(null);
  const [deleteUser, setDeleteUser] = useState<ManagedUser | null>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function handleArchive(user: ManagedUser) {
    if (user.id === currentAdminId) return;
    const action = user.archivedAt ? "restore" : "archive";
    if (
      !confirm(
        action === "archive"
          ? `Archive ${user.name}? They will no longer be able to sign in.`
          : `Restore ${user.name}? They will be able to sign in again.`
      )
    ) {
      return;
    }

    setError("");
    setLoading(true);
    try {
      const res = await fetch(`/api/users/${user.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ archived: !user.archivedAt }),
      });
      const json = await res.json();
      if (!res.ok) {
        setError(json.error ?? "Failed to update user");
        return;
      }
      router.refresh();
    } catch {
      setError("Failed to update user");
    } finally {
      setLoading(false);
    }
  }

  return (
    <>
      {error && !editUser && !deleteUser && (
        <div className="alert alert-error" style={{ marginBottom: "1rem" }}>
          {error}
        </div>
      )}

      <table className="users-table">
        <thead>
          <tr>
            <th>Name</th>
            <th>Email</th>
            <th>Role</th>
            <th>Building</th>
            <th>Status</th>
            <th></th>
          </tr>
        </thead>
        <tbody>
          {users.map((u) => {
            const buildingAssignment = userBuildingLabel(u);
            const isSelf = u.id === currentAdminId;

            return (
              <tr
                key={u.id}
                style={u.archivedAt ? { opacity: 0.65 } : undefined}
              >
                <td>{u.name}</td>
                <td>{u.email}</td>
                <td className="role-cell">
                  <span className="badge badge-role">{ROLE_LABELS[u.role]}</span>
                </td>
                <td className="sites-cell">{buildingAssignment}</td>
                <td className="status-cell">
                  {u.archivedAt ? (
                    <span className="badge badge-role badge-warning">Archived</span>
                  ) : (
                    <span className="badge badge-role badge-success">Active</span>
                  )}
                </td>
                <td>
                  <div className="user-actions">
                    <button
                      type="button"
                      className="btn btn-secondary btn-sm"
                      onClick={() => {
                        setError("");
                        setEditUser(u);
                      }}
                    >
                      Edit
                    </button>
                    {!isSelf && (
                      <button
                        type="button"
                        className="btn btn-secondary btn-sm"
                        onClick={() => handleArchive(u)}
                        disabled={loading}
                      >
                        {u.archivedAt ? "Restore" : "Archive"}
                      </button>
                    )}
                    {!isSelf && u._count.inspections === 0 && (
                      <button
                        type="button"
                        className="btn btn-danger btn-sm"
                        onClick={() => {
                          setError("");
                          setDeleteUser(u);
                        }}
                      >
                        Delete
                      </button>
                    )}
                  </div>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>

      {editUser && (
        <EditUserModal
          user={editUser}
          buildings={buildings}
          onClose={() => setEditUser(null)}
          onSaved={() => {
            setEditUser(null);
            router.refresh();
          }}
        />
      )}

      {deleteUser && (
        <DeleteUserModal
          user={deleteUser}
          onClose={() => setDeleteUser(null)}
          onDeleted={() => {
            setDeleteUser(null);
            router.refresh();
          }}
        />
      )}
    </>
  );
}

function EditUserModal({
  user,
  buildings,
  onClose,
  onSaved,
}: {
  user: ManagedUser;
  buildings: BuildingOption[];
  onClose: () => void;
  onSaved: () => void;
}) {
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [role, setRole] = useState<UserRole>(user.role);
  const [selectedBuildings, setSelectedBuildings] = useState<string[]>(
    userBuildingIds(user)
  );
  const needsBuilding =
    role === "block_manager" || role === "block_management_assistant";
  const needsMultiBuilding =
    role === "inspector" || role === "third_party" || role === "onsite_staff";

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError("");
    setLoading(true);

    const form = e.currentTarget;
    const data = new FormData(form);
    const password = (data.get("password") as string).trim();

    const payload: Record<string, unknown> = {
      name: data.get("name"),
      email: data.get("email"),
      role,
    };

    if (password) payload.password = password;
    if (needsBuilding) {
      payload.buildingId = selectedBuildings[0];
    } else if (needsMultiBuilding) {
      payload.buildingIds = selectedBuildings;
    }
    if (role === "onsite_staff") {
      payload.jobTitle = data.get("jobTitle");
    }

    try {
      const res = await fetch(`/api/users/${user.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const json = await res.json();
      if (!res.ok) {
        setError(json.error ?? "Failed to update user");
        return;
      }
      onSaved();
    } catch {
      setError("Failed to update user");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div
      className="modal-overlay"
      role="dialog"
      aria-modal="true"
      aria-labelledby="edit-user-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="modal" style={{ maxWidth: "520px" }}>
        <div className="modal-header">
          <div>
            <h2 id="edit-user-title">Edit user</h2>
            <p>Update details for {user.name}</p>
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
            <label htmlFor="edit-name">Full name</label>
            <input id="edit-name" name="name" defaultValue={user.name} required />
          </div>

          <div className="form-group">
            <label htmlFor="edit-email">Email</label>
            <input
              id="edit-email"
              name="email"
              type="email"
              defaultValue={user.email}
              required
            />
          </div>

          <div className="form-group">
            <label htmlFor="edit-password">New password</label>
            <input
              id="edit-password"
              name="password"
              type="password"
              minLength={8}
              placeholder="Leave blank to keep current password"
            />
          </div>

          <div className="form-group">
            <label htmlFor="edit-role">User type</label>
            <select
              id="edit-role"
              value={role}
              onChange={(e) => {
                setRole(e.target.value as UserRole);
                setSelectedBuildings([]);
              }}
            >
              {ASSIGNABLE_ROLES.map((r) => (
                <option key={r} value={r}>
                  {ROLE_LABELS[r]}
                </option>
              ))}
            </select>
          </div>

          {role === "onsite_staff" && (
            <div className="form-group">
              <label htmlFor="edit-jobTitle">Job title</label>
              <select
                id="edit-jobTitle"
                name="jobTitle"
                defaultValue={user.jobTitle ?? "Concierge"}
              >
                {ONSITE_JOB_TITLES.map((title) => (
                  <option key={title} value={title}>
                    {title}
                  </option>
                ))}
              </select>
            </div>
          )}

          {needsBuilding && (
            <div className="form-group">
              <label>Assigned site</label>
              <BuildingPicker
                buildings={buildings}
                mode="single"
                selected={selectedBuildings}
                onChange={setSelectedBuildings}
                required
              />
            </div>
          )}

          {needsMultiBuilding && (
            <div className="form-group">
              <label>Assigned sites</label>
              <BuildingPicker
                buildings={buildings}
                mode="multi"
                selected={selectedBuildings}
                onChange={setSelectedBuildings}
              />
            </div>
          )}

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

function DeleteUserModal({
  user,
  onClose,
  onDeleted,
}: {
  user: ManagedUser;
  onClose: () => void;
  onDeleted: () => void;
}) {
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [confirmed, setConfirmed] = useState(false);

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError("");
    setLoading(true);

    const adminPassword = new FormData(e.currentTarget).get(
      "adminPassword"
    ) as string;

    try {
      const res = await fetch(`/api/users/${user.id}`, {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ adminPassword }),
      });
      const json = await res.json();
      if (!res.ok) {
        setError(json.error ?? "Failed to delete user");
        return;
      }
      onDeleted();
    } catch {
      setError("Failed to delete user");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div
      className="modal-overlay"
      role="dialog"
      aria-modal="true"
      aria-labelledby="delete-user-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="modal" style={{ maxWidth: "520px" }}>
        <div className="modal-header">
          <div>
            <h2 id="delete-user-title">Delete user</h2>
            <p>Permanently remove {user.name} ({user.email})</p>
          </div>
          <button type="button" className="btn btn-secondary" onClick={onClose}>
            Cancel
          </button>
        </div>

        <div className="alert alert-error" style={{ marginBottom: "1rem" }}>
          Users should only be deleted if they were added by mistake. If this
          person has ever used the system, archive their account instead so
          inspection records are preserved.
        </div>

        <form onSubmit={handleSubmit}>
          {error && (
            <div className="alert alert-error" style={{ marginBottom: "1rem" }}>
              {error}
            </div>
          )}

          <label className="checkbox-label" style={{ marginBottom: "1rem" }}>
            <input
              type="checkbox"
              checked={confirmed}
              onChange={(e) => setConfirmed(e.target.checked)}
            />
            I confirm this user was added by mistake and should be permanently
            deleted
          </label>

          <div className="form-group">
            <label htmlFor="adminPassword">Your administrator password</label>
            <input
              id="adminPassword"
              name="adminPassword"
              type="password"
              required
              disabled={!confirmed}
              autoComplete="current-password"
            />
            <p className="form-hint">
              Enter your own password to authorise this deletion.
            </p>
          </div>

          <div className="modal-footer">
            <button
              type="submit"
              className="btn btn-danger"
              disabled={loading || !confirmed}
            >
              {loading ? "Deleting…" : "Permanently delete user"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
