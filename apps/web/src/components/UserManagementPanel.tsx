"use client";

import { useState } from "react";
import { UserForm } from "@/components/UserForm";
import { UserList, type ManagedUser } from "@/components/UserList";
import type { BuildingOption } from "@/components/BuildingPicker";

export function UserManagementPanel({
  users,
  buildings,
  currentAdminId,
}: {
  users: ManagedUser[];
  buildings: BuildingOption[];
  currentAdminId: string;
}) {
  const [createOpen, setCreateOpen] = useState(false);

  return (
    <>
      <section className="card users-panel">
        <div className="users-panel-header">
          <div>
            <h2 className="users-panel-title">Organisation users</h2>
            <p className="users-panel-subtitle">{users.length} accounts</p>
          </div>
          <button
            type="button"
            className="btn btn-primary"
            onClick={() => setCreateOpen(true)}
          >
            Create user
          </button>
        </div>

        {users.length === 0 ? (
          <div className="empty-state">No users yet.</div>
        ) : (
          <div className="table-wrap">
            <UserList
              users={users}
              buildings={buildings}
              currentAdminId={currentAdminId}
            />
          </div>
        )}
      </section>

      {createOpen && (
        <div
          className="modal-overlay"
          role="dialog"
          aria-modal="true"
          aria-labelledby="create-user-title"
          onClick={(e) => {
            if (e.target === e.currentTarget) setCreateOpen(false);
          }}
        >
          <div className="modal" style={{ maxWidth: "560px" }}>
            <div className="modal-header">
              <div>
                <h2 id="create-user-title">Create user</h2>
                <p>Add a new account and assign sites where required</p>
              </div>
              <button
                type="button"
                className="btn btn-secondary"
                onClick={() => setCreateOpen(false)}
              >
                Close
              </button>
            </div>
            <UserForm
              buildings={buildings}
              onSuccess={() => setCreateOpen(false)}
              onCancel={() => setCreateOpen(false)}
            />
          </div>
        </div>
      )}
    </>
  );
}
