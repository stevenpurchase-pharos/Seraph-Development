"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { format } from "date-fns";
import {
  CardEditControls,
  useEditableSection,
} from "@/components/CardEditControls";

export type PersonalDetailsInitial = {
  dateOfBirth: string;
  personalEmail: string;
  workEmail: string;
  personalMobile: string;
  workPhone: string;
  addressLine1: string;
  addressLine2: string;
  addressCity: string;
  addressCounty: string;
  addressPostcode: string;
};

export type PayrollGroupOption = {
  id: string;
  name: string;
  code: string | null;
};

export type DepartmentOption = {
  id: string;
  name: string;
  code: string | null;
};

function display(value: string) {
  return value.trim() || "—";
}

function formatDateLabel(value: string) {
  if (!value) return "—";
  return format(new Date(`${value}T12:00:00`), "dd MMM yyyy");
}

export function PersonalDetailsForm({
  personId,
  canEdit,
  initial,
}: {
  personId: string;
  canEdit: boolean;
  initial: PersonalDetailsInitial;
}) {
  const router = useRouter();
  const { editing, setEditing } = useEditableSection(JSON.stringify(initial));
  const [form, setForm] = useState(initial);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  function setField<K extends keyof PersonalDetailsInitial>(
    key: K,
    value: PersonalDetailsInitial[K]
  ) {
    setForm((prev) => ({ ...prev, [key]: value }));
  }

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
      const res = await fetch(`/api/people/${personId}/personal`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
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
    <div className="card" style={{ marginBottom: "1.25rem" }}>
      <div className="card-heading">
        <h2>Personal details</h2>
        <CardEditControls
          canEdit={canEdit}
          editing={editing}
          loading={loading}
          onEdit={startEdit}
          onCancel={cancel}
        />
      </div>
      <p className="muted">
        Contact details, home address, and date of birth for this person&apos;s
        HR file.
      </p>

      {editing ? (
        <form onSubmit={onSubmit}>
          <div className="section-block">
            <h3>Identity</h3>
            <div className="form-grid">
              <div>
                <label htmlFor="dateOfBirth">Date of birth</label>
                <input
                  id="dateOfBirth"
                  type="date"
                  value={form.dateOfBirth}
                  onChange={(e) => setField("dateOfBirth", e.target.value)}
                />
              </div>
            </div>
          </div>

          <div className="section-block">
            <h3>Contact</h3>
            <div className="form-grid">
              <div>
                <label htmlFor="personalEmail">Personal email</label>
                <input
                  id="personalEmail"
                  type="email"
                  value={form.personalEmail}
                  onChange={(e) => setField("personalEmail", e.target.value)}
                />
              </div>
              <div>
                <label htmlFor="workEmail">Work email</label>
                <input
                  id="workEmail"
                  type="email"
                  value={form.workEmail}
                  onChange={(e) => setField("workEmail", e.target.value)}
                />
              </div>
              <div>
                <label htmlFor="personalMobile">Personal mobile</label>
                <input
                  id="personalMobile"
                  type="tel"
                  value={form.personalMobile}
                  onChange={(e) => setField("personalMobile", e.target.value)}
                />
              </div>
              <div>
                <label htmlFor="workPhone">Work phone</label>
                <input
                  id="workPhone"
                  type="tel"
                  value={form.workPhone}
                  onChange={(e) => setField("workPhone", e.target.value)}
                />
              </div>
            </div>
          </div>

          <div className="section-block">
            <h3>Home address</h3>
            <div className="form-grid">
              <div>
                <label htmlFor="addressLine1">Address line 1</label>
                <input
                  id="addressLine1"
                  value={form.addressLine1}
                  onChange={(e) => setField("addressLine1", e.target.value)}
                />
              </div>
              <div>
                <label htmlFor="addressLine2">Address line 2</label>
                <input
                  id="addressLine2"
                  value={form.addressLine2}
                  onChange={(e) => setField("addressLine2", e.target.value)}
                />
              </div>
              <div>
                <label htmlFor="addressCity">Town / city</label>
                <input
                  id="addressCity"
                  value={form.addressCity}
                  onChange={(e) => setField("addressCity", e.target.value)}
                />
              </div>
              <div>
                <label htmlFor="addressCounty">County</label>
                <input
                  id="addressCounty"
                  value={form.addressCounty}
                  onChange={(e) => setField("addressCounty", e.target.value)}
                />
              </div>
              <div>
                <label htmlFor="addressPostcode">Postcode</label>
                <input
                  id="addressPostcode"
                  value={form.addressPostcode}
                  onChange={(e) => setField("addressPostcode", e.target.value)}
                />
              </div>
            </div>
          </div>

          {error ? <div className="error">{error}</div> : null}
          <button className="btn" type="submit" disabled={loading}>
            {loading ? "Saving…" : "Save"}
          </button>
        </form>
      ) : (
        <dl className="detail-list">
          <div>
            <dt>Date of birth</dt>
            <dd>{formatDateLabel(initial.dateOfBirth)}</dd>
          </div>
          <div>
            <dt>Personal email</dt>
            <dd>{display(initial.personalEmail)}</dd>
          </div>
          <div>
            <dt>Work email</dt>
            <dd>{display(initial.workEmail)}</dd>
          </div>
          <div>
            <dt>Personal mobile</dt>
            <dd>{display(initial.personalMobile)}</dd>
          </div>
          <div>
            <dt>Work phone</dt>
            <dd>{display(initial.workPhone)}</dd>
          </div>
          <div>
            <dt>Address</dt>
            <dd>
              {[
                initial.addressLine1,
                initial.addressLine2,
                initial.addressCity,
                initial.addressCounty,
                initial.addressPostcode,
              ]
                .map((part) => part.trim())
                .filter(Boolean)
                .join(", ") || "—"}
            </dd>
          </div>
        </dl>
      )}
    </div>
  );
}
