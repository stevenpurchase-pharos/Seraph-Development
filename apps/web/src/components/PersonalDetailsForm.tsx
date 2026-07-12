"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { GENDER_LABELS, type Gender } from "@pharos-hr/shared";

export type PersonalDetailsInitial = {
  dateOfBirth: string;
  gender: string;
  payrollGroupId: string;
  departmentId: string;
  personalEmail: string;
  workEmail: string;
  personalMobile: string;
  workPhone: string;
  addressLine1: string;
  addressLine2: string;
  addressCity: string;
  addressCounty: string;
  addressPostcode: string;
  principalPlaceOfWork: string;
  continuousEmploymentStart: string;
  startDate: string;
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

export function PersonalDetailsForm({
  personId,
  canEdit,
  canEditPayrollGroup,
  canEditDepartment,
  payrollGroups,
  departments,
  initial,
}: {
  personId: string;
  canEdit: boolean;
  canEditPayrollGroup: boolean;
  canEditDepartment: boolean;
  payrollGroups: PayrollGroupOption[];
  departments: DepartmentOption[];
  initial: PersonalDetailsInitial;
}) {
  const router = useRouter();
  const [form, setForm] = useState(initial);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(false);

  function setField<K extends keyof PersonalDetailsInitial>(
    key: K,
    value: PersonalDetailsInitial[K]
  ) {
    setForm((prev) => ({ ...prev, [key]: value }));
  }

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!canEdit && !canEditPayrollGroup && !canEditDepartment) return;
    setError("");
    setMessage("");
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
      setMessage("Personal details saved.");
      router.refresh();
    } catch {
      setError("Network error");
    } finally {
      setLoading(false);
    }
  }

  return (
    <form
      onSubmit={onSubmit}
      className="card"
      style={{ marginBottom: "1.25rem" }}
    >
      <h2>Personal details</h2>
      <p className="muted">
        Contact details, home address, gender, payroll group, and continuous
        employment date for this person&apos;s HR file.
      </p>

      <div className="section-block">
        <h3>Identity &amp; employment dates</h3>
        <div className="form-grid">
          <div>
            <label htmlFor="dateOfBirth">Date of birth</label>
            <input
              id="dateOfBirth"
              type="date"
              disabled={!canEdit}
              value={form.dateOfBirth}
              onChange={(e) => setField("dateOfBirth", e.target.value)}
            />
          </div>
          <div>
            <label htmlFor="gender">Gender</label>
            <select
              id="gender"
              disabled={!canEdit}
              value={form.gender}
              onChange={(e) => setField("gender", e.target.value)}
            >
              <option value="">Select…</option>
              {(Object.keys(GENDER_LABELS) as Gender[]).map((key) => (
                <option key={key} value={key}>
                  {GENDER_LABELS[key]}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="departmentId">Department</label>
            <select
              id="departmentId"
              disabled={!canEditDepartment}
              value={form.departmentId}
              onChange={(e) => setField("departmentId", e.target.value)}
            >
              <option value="">Not assigned</option>
              {departments.map((dept) => (
                <option key={dept.id} value={dept.id}>
                  {dept.code ? `${dept.name} (${dept.code})` : dept.name}
                </option>
              ))}
            </select>
            {!canEditDepartment ? (
              <p className="muted" style={{ marginTop: "-0.5rem" }}>
                Only HR can change department.
              </p>
            ) : null}
          </div>
          <div>
            <label htmlFor="payrollGroupId">Payroll group</label>
            <select
              id="payrollGroupId"
              disabled={!canEditPayrollGroup}
              value={form.payrollGroupId}
              onChange={(e) => setField("payrollGroupId", e.target.value)}
            >
              <option value="">Not assigned</option>
              {payrollGroups.map((group) => (
                <option key={group.id} value={group.id}>
                  {group.code ? `${group.name} (${group.code})` : group.name}
                </option>
              ))}
            </select>
            {!canEditPayrollGroup ? (
              <p className="muted" style={{ marginTop: "-0.5rem" }}>
                Only payroll or HR can change payroll group.
              </p>
            ) : payrollGroups.length === 0 ? (
              <p className="muted" style={{ marginTop: "-0.5rem" }}>
                No groups yet — add them under Settings → Payroll groups.
              </p>
            ) : null}
          </div>
          <div>
            <label htmlFor="continuousEmploymentStart">
              Continuous employment start
            </label>
            <input
              id="continuousEmploymentStart"
              type="date"
              disabled={!canEdit}
              value={form.continuousEmploymentStart}
              onChange={(e) =>
                setField("continuousEmploymentStart", e.target.value)
              }
            />
          </div>
          <div>
            <label htmlFor="startDate">Current role / contract start</label>
            <input
              id="startDate"
              type="date"
              disabled={!canEdit}
              value={form.startDate}
              onChange={(e) => setField("startDate", e.target.value)}
            />
          </div>
          <div>
            <label htmlFor="principalPlaceOfWork">
              Principal place of work
            </label>
            <input
              id="principalPlaceOfWork"
              disabled={!canEdit}
              value={form.principalPlaceOfWork}
              onChange={(e) =>
                setField("principalPlaceOfWork", e.target.value)
              }
              placeholder="e.g. Head office, or site name"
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
              disabled={!canEdit}
              value={form.personalEmail}
              onChange={(e) => setField("personalEmail", e.target.value)}
            />
          </div>
          <div>
            <label htmlFor="workEmail">Work email</label>
            <input
              id="workEmail"
              type="email"
              disabled={!canEdit}
              value={form.workEmail}
              onChange={(e) => setField("workEmail", e.target.value)}
            />
          </div>
          <div>
            <label htmlFor="personalMobile">Personal mobile</label>
            <input
              id="personalMobile"
              type="tel"
              disabled={!canEdit}
              value={form.personalMobile}
              onChange={(e) => setField("personalMobile", e.target.value)}
            />
          </div>
          <div>
            <label htmlFor="workPhone">Work phone</label>
            <input
              id="workPhone"
              type="tel"
              disabled={!canEdit}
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
              disabled={!canEdit}
              value={form.addressLine1}
              onChange={(e) => setField("addressLine1", e.target.value)}
            />
          </div>
          <div>
            <label htmlFor="addressLine2">Address line 2</label>
            <input
              id="addressLine2"
              disabled={!canEdit}
              value={form.addressLine2}
              onChange={(e) => setField("addressLine2", e.target.value)}
            />
          </div>
          <div>
            <label htmlFor="addressCity">Town / city</label>
            <input
              id="addressCity"
              disabled={!canEdit}
              value={form.addressCity}
              onChange={(e) => setField("addressCity", e.target.value)}
            />
          </div>
          <div>
            <label htmlFor="addressCounty">County</label>
            <input
              id="addressCounty"
              disabled={!canEdit}
              value={form.addressCounty}
              onChange={(e) => setField("addressCounty", e.target.value)}
            />
          </div>
          <div>
            <label htmlFor="addressPostcode">Postcode</label>
            <input
              id="addressPostcode"
              disabled={!canEdit}
              value={form.addressPostcode}
              onChange={(e) => setField("addressPostcode", e.target.value)}
            />
          </div>
        </div>
      </div>

      {error ? <div className="error">{error}</div> : null}
      {message ? <p className="muted">{message}</p> : null}
      {canEdit || canEditPayrollGroup || canEditDepartment ? (
        <button className="btn" type="submit" disabled={loading}>
          {loading ? "Saving…" : "Save personal details"}
        </button>
      ) : (
        <p className="muted">Only the person or HR can edit these details.</p>
      )}
    </form>
  );
}
