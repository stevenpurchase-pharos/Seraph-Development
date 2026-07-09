"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import {
  ROLE_LABELS,
  ONSITE_JOB_TITLES,
  type UserRole,
} from "@pharos/shared";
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

function needsSingleBuilding(role: UserRole) {
  return role === "block_manager" || role === "block_management_assistant";
}

function needsMultiBuilding(role: UserRole) {
  return role === "inspector" || role === "third_party" || role === "onsite_staff";
}

export function UserForm({
  buildings,
  onSuccess,
  onCancel,
}: {
  buildings: BuildingOption[];
  onSuccess?: () => void;
  onCancel?: () => void;
}) {
  const router = useRouter();
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [role, setRole] = useState<UserRole>("inspector");
  const [selectedBuildings, setSelectedBuildings] = useState<string[]>([]);

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError("");
    setLoading(true);

    const form = e.currentTarget;
    const data = new FormData(form);

    const payload: Record<string, unknown> = {
      name: data.get("name") as string,
      email: data.get("email") as string,
      password: data.get("password") as string,
      role,
    };

    if (needsSingleBuilding(role)) {
      payload.buildingId = selectedBuildings[0];
    } else if (needsMultiBuilding(role)) {
      payload.buildingIds = selectedBuildings;
    }

    if (role === "onsite_staff") {
      payload.jobTitle = data.get("jobTitle") as string;
    }

    try {
      const res = await fetch("/api/users", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const json = await res.json();
      if (!res.ok) {
        setError(json.error ?? "Failed to create user");
        return;
      }

      form.reset();
      setRole("inspector");
      setSelectedBuildings([]);
      router.refresh();
      onSuccess?.();
    } catch {
      setError("Failed to create user");
    } finally {
      setLoading(false);
    }
  }

  return (
    <form onSubmit={handleSubmit}>
      {error && (
        <div className="alert alert-error" style={{ marginBottom: "1rem" }}>
          {error}
        </div>
      )}

      <div className="form-group">
        <label htmlFor="name">Full name</label>
        <input id="name" name="name" required />
      </div>

      <div className="form-group">
        <label htmlFor="email">Email</label>
        <input id="email" name="email" type="email" required />
      </div>

      <div className="form-group">
        <label htmlFor="password">Password</label>
        <input id="password" name="password" type="password" required minLength={8} />
      </div>

      <div className="form-group">
        <label htmlFor="role">User type</label>
        <select
          id="role"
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
          <label htmlFor="jobTitle">Job title</label>
          <select id="jobTitle" name="jobTitle" required defaultValue="Concierge">
            {ONSITE_JOB_TITLES.map((title) => (
              <option key={title} value={title}>
                {title}
              </option>
            ))}
          </select>
        </div>
      )}

      {(needsSingleBuilding(role) || needsMultiBuilding(role)) && (
        <div className="form-group">
          <label>{needsSingleBuilding(role) ? "Assigned site" : "Assigned sites"}</label>
          <BuildingPicker
            buildings={buildings}
            mode={needsSingleBuilding(role) ? "single" : "multi"}
            selected={selectedBuildings}
            onChange={setSelectedBuildings}
            required={needsSingleBuilding(role)}
          />
        </div>
      )}

      <div className="modal-footer">
        {onCancel && (
          <button type="button" className="btn btn-secondary" onClick={onCancel}>
            Cancel
          </button>
        )}
        <button type="submit" className="btn btn-primary" disabled={loading}>
          {loading ? "Creating…" : "Create user"}
        </button>
      </div>
    </form>
  );
}
