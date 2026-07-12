"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { format } from "date-fns";
import {
  CardEditControls,
  useEditableSection,
} from "@/components/CardEditControls";
import { USER_ROLE_LABELS, type UserRole } from "@pharos-hr/shared";

export function AccountCard({
  personId,
  canEdit,
  createdAt,
  role,
  initial,
}: {
  personId: string;
  canEdit: boolean;
  createdAt: Date | string;
  role: UserRole;
  initial: {
    name: string;
    email: string;
    jobTitle: string;
  };
}) {
  const router = useRouter();
  const { editing, setEditing } = useEditableSection(
    `${initial.name}|${initial.email}|${initial.jobTitle}`
  );
  const [form, setForm] = useState(initial);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const created =
    typeof createdAt === "string" ? new Date(createdAt) : createdAt;

  function startEdit() {
    setForm(initial);
    setError("");
    setEditing(true);
  }

  function cancel() {
    setForm(initial);
    setError("");
    setEditing(false);
  }

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!canEdit) return;
    setError("");
    setLoading(true);
    try {
      const res = await fetch(`/api/people/${personId}/staff`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: form.name,
          email: form.email,
          jobTitle: form.jobTitle,
          // Manager is edited on Employment — keep current via separate fetch? 
          // Staff API requires managerId. Pass through from a hidden field?
        }),
      });
      // Need managerId - staff API updates manager too. Fix API to make managerId optional.
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "Could not save");
        return;
      }
      setEditing(false);
      router.refresh();
    } catch {
      setError("Network error");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="card">
      <div className="card-heading">
        <h2>Account</h2>
        <CardEditControls
          canEdit={canEdit}
          editing={editing}
          loading={loading}
          onEdit={startEdit}
          onCancel={cancel}
        />
      </div>

      {editing ? (
        <form onSubmit={onSubmit}>
          <div className="form-grid">
            <div>
              <label htmlFor="account-name">Name</label>
              <input
                id="account-name"
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                required
              />
            </div>
            <div>
              <label htmlFor="account-email">Login email</label>
              <input
                id="account-email"
                type="email"
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
                required
              />
            </div>
            <div>
              <label htmlFor="account-jobTitle">Job title</label>
              <input
                id="account-jobTitle"
                value={form.jobTitle}
                onChange={(e) =>
                  setForm({ ...form, jobTitle: e.target.value })
                }
              />
            </div>
          </div>
          <dl className="detail-list" style={{ marginTop: "0.75rem" }}>
            <div>
              <dt>Software role</dt>
              <dd>{USER_ROLE_LABELS[role]}</dd>
            </div>
            <div>
              <dt>Account created</dt>
              <dd>{format(created, "dd MMM yyyy")}</dd>
            </div>
          </dl>
          {error ? <div className="error">{error}</div> : null}
          <button className="btn" type="submit" disabled={loading}>
            {loading ? "Saving…" : "Save"}
          </button>
        </form>
      ) : (
        <dl className="detail-list">
          <div>
            <dt>Name</dt>
            <dd>{initial.name}</dd>
          </div>
          <div>
            <dt>Email</dt>
            <dd>{initial.email}</dd>
          </div>
          <div>
            <dt>Software role</dt>
            <dd>{USER_ROLE_LABELS[role]}</dd>
          </div>
          <div>
            <dt>Job title</dt>
            <dd>{initial.jobTitle || "—"}</dd>
          </div>
          <div>
            <dt>Account created</dt>
            <dd>{format(created, "dd MMM yyyy")}</dd>
          </div>
        </dl>
      )}
    </div>
  );
}
