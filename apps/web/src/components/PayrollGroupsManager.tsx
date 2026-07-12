"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

type GroupRow = {
  id: string;
  name: string;
  code: string | null;
  userCount: number;
};

export function PayrollGroupsManager({
  initialGroups,
}: {
  initialGroups: GroupRow[];
}) {
  const router = useRouter();
  const [name, setName] = useState("");
  const [code, setCode] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function createGroup(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      const res = await fetch("/api/payroll-groups", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, code }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "Could not create group");
        return;
      }
      setName("");
      setCode("");
      router.refresh();
    } catch {
      setError("Network error");
    } finally {
      setLoading(false);
    }
  }

  async function archiveGroup(id: string) {
    setError("");
    setLoading(true);
    try {
      const res = await fetch(`/api/payroll-groups/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "archive" }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "Could not archive group");
        return;
      }
      router.refresh();
    } catch {
      setError("Network error");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div>
      <form onSubmit={createGroup} className="card" style={{ marginBottom: "1.25rem" }}>
        <h2>Add payroll group</h2>
        <p className="muted">
          Groups appear in the payroll group dropdown on employee personal
          details.
        </p>
        <div className="form-grid">
          <div>
            <label htmlFor="groupName">Name</label>
            <input
              id="groupName"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Monthly salaried"
            />
          </div>
          <div>
            <label htmlFor="groupCode">Code (optional)</label>
            <input
              id="groupCode"
              value={code}
              onChange={(e) => setCode(e.target.value)}
              placeholder="e.g. SAL-M"
            />
          </div>
        </div>
        {error ? <div className="error">{error}</div> : null}
        <button className="btn" type="submit" disabled={loading}>
          {loading ? "Saving…" : "Add group"}
        </button>
      </form>

      <div className="card">
        <h2>Active groups</h2>
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Name</th>
                <th>Code</th>
                <th>People</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {initialGroups.map((group) => (
                <tr key={group.id}>
                  <td>{group.name}</td>
                  <td>{group.code ?? "—"}</td>
                  <td>{group.userCount}</td>
                  <td>
                    <button
                      className="btn secondary"
                      type="button"
                      disabled={loading}
                      onClick={() => void archiveGroup(group.id)}
                    >
                      Archive
                    </button>
                  </td>
                </tr>
              ))}
              {initialGroups.length === 0 ? (
                <tr>
                  <td colSpan={4} className="muted">
                    No payroll groups yet.
                  </td>
                </tr>
              ) : null}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
