"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

type DeptRow = {
  id: string;
  name: string;
  code: string | null;
  userCount: number;
};

export function DepartmentsManager({
  initialDepartments,
}: {
  initialDepartments: DeptRow[];
}) {
  const router = useRouter();
  const [name, setName] = useState("");
  const [code, setCode] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function createDepartment(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      const res = await fetch("/api/departments", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, code }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "Could not create department");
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

  async function archiveDepartment(id: string) {
    setError("");
    setLoading(true);
    try {
      const res = await fetch(`/api/departments/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "archive" }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "Could not archive department");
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
      <form
        onSubmit={createDepartment}
        className="card"
        style={{ marginBottom: "1.25rem" }}
      >
        <h2>Add department</h2>
        <p className="muted">
          Departments split the organogram and appear on each person&apos;s
          profile.
        </p>
        <div className="form-grid">
          <div>
            <label htmlFor="deptName">Name</label>
            <input
              id="deptName"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Operations"
            />
          </div>
          <div>
            <label htmlFor="deptCode">Code (optional)</label>
            <input
              id="deptCode"
              value={code}
              onChange={(e) => setCode(e.target.value)}
              placeholder="e.g. OPS"
            />
          </div>
        </div>
        {error ? <div className="error">{error}</div> : null}
        <button className="btn" type="submit" disabled={loading}>
          {loading ? "Saving…" : "Add department"}
        </button>
      </form>

      <div className="card">
        <h2>Active departments</h2>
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
              {initialDepartments.map((dept) => (
                <tr key={dept.id}>
                  <td>{dept.name}</td>
                  <td>{dept.code ?? "—"}</td>
                  <td>{dept.userCount}</td>
                  <td>
                    <button
                      className="btn secondary"
                      type="button"
                      disabled={loading}
                      onClick={() => void archiveDepartment(dept.id)}
                    >
                      Archive
                    </button>
                  </td>
                </tr>
              ))}
              {initialDepartments.length === 0 ? (
                <tr>
                  <td colSpan={4} className="muted">
                    No departments yet.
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
