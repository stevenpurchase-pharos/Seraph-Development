"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { format } from "date-fns";
import {
  CardEditControls,
  useEditableSection,
} from "@/components/CardEditControls";
import { GENDER_LABELS, type Gender } from "@pharos-hr/shared";
import type {
  DepartmentOption,
  PayrollGroupOption,
} from "@/components/PersonalDetailsForm";

export type ManagerOption = {
  id: string;
  name: string;
  jobTitle: string | null;
};

export type EmploymentInitial = {
  name: string;
  email: string;
  jobTitle: string;
  managerId: string;
  managerName: string | null;
  organisationLabel: string;
  startDate: string;
  continuousEmploymentStart: string;
  principalPlaceOfWork: string;
  departmentId: string;
  departmentName: string | null;
  gender: string;
  payrollGroupId: string;
  payrollGroupName: string | null;
  fte: number;
  hoursPerWeek: number | null;
  proRataHolidayDays: number | null;
  patternSummary: string;
  worksBankHolidays: boolean;
};

function formatDateLabel(value: string) {
  if (!value) return "—";
  return format(new Date(`${value}T12:00:00`), "dd MMM yyyy");
}

export function EmploymentCard({
  personId,
  canEditPersonal,
  canEditManager,
  canEditDepartment,
  canEditPayrollGroup,
  managers,
  departments,
  payrollGroups,
  initial,
}: {
  personId: string;
  canEditPersonal: boolean;
  canEditManager: boolean;
  canEditDepartment: boolean;
  canEditPayrollGroup: boolean;
  managers: ManagerOption[];
  departments: DepartmentOption[];
  payrollGroups: PayrollGroupOption[];
  initial: EmploymentInitial;
}) {
  const router = useRouter();
  const canEdit =
    canEditPersonal ||
    canEditManager ||
    canEditDepartment ||
    canEditPayrollGroup;
  const { editing, setEditing } = useEditableSection(JSON.stringify(initial));
  const [form, setForm] = useState({
    managerId: initial.managerId,
    startDate: initial.startDate,
    continuousEmploymentStart: initial.continuousEmploymentStart,
    principalPlaceOfWork: initial.principalPlaceOfWork,
    departmentId: initial.departmentId,
    gender: initial.gender,
    payrollGroupId: initial.payrollGroupId,
  });
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  function startEdit() {
    setForm({
      managerId: initial.managerId,
      startDate: initial.startDate,
      continuousEmploymentStart: initial.continuousEmploymentStart,
      principalPlaceOfWork: initial.principalPlaceOfWork,
      departmentId: initial.departmentId,
      gender: initial.gender,
      payrollGroupId: initial.payrollGroupId,
    });
    setError("");
    setEditing(true);
  }

  function cancel() {
    setError("");
    setEditing(false);
  }

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!canEdit) return;
    setError("");
    setLoading(true);
    try {
      if (canEditManager) {
        const staffRes = await fetch(`/api/people/${personId}/staff`, {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            name: initial.name,
            email: initial.email,
            jobTitle: initial.jobTitle,
            managerId: form.managerId,
          }),
        });
        const staffData = await staffRes.json();
        if (!staffRes.ok) {
          setError(staffData.error ?? "Could not save manager");
          return;
        }
      }

      if (canEditPersonal || canEditDepartment || canEditPayrollGroup) {
        const personalRes = await fetch(`/api/people/${personId}/personal`, {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            startDate: form.startDate,
            continuousEmploymentStart: form.continuousEmploymentStart,
            principalPlaceOfWork: form.principalPlaceOfWork,
            departmentId: form.departmentId,
            gender: form.gender,
            payrollGroupId: form.payrollGroupId,
            // Preserve other personal fields the API may clear if omitted —
            // personal route only writes fields the caller is allowed to edit.
          }),
        });
        const personalData = await personalRes.json();
        if (!personalRes.ok) {
          setError(personalData.error ?? "Could not save employment details");
          return;
        }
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
        <h2>Employment</h2>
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
            {canEditManager ? (
              <div>
                <label htmlFor="employment-managerId">Manager</label>
                <select
                  id="employment-managerId"
                  value={form.managerId}
                  onChange={(e) =>
                    setForm({ ...form, managerId: e.target.value })
                  }
                >
                  <option value="">No manager</option>
                  {managers
                    .filter((m) => m.id !== personId)
                    .map((m) => (
                      <option key={m.id} value={m.id}>
                        {m.name}
                        {m.jobTitle ? ` — ${m.jobTitle}` : ""}
                      </option>
                    ))}
                </select>
              </div>
            ) : null}
            {canEditPersonal ? (
              <>
                <div>
                  <label htmlFor="employment-startDate">
                    Current role / contract start
                  </label>
                  <input
                    id="employment-startDate"
                    type="date"
                    value={form.startDate}
                    onChange={(e) =>
                      setForm({ ...form, startDate: e.target.value })
                    }
                  />
                </div>
                <div>
                  <label htmlFor="employment-continuous">
                    Continuous employment start
                  </label>
                  <input
                    id="employment-continuous"
                    type="date"
                    value={form.continuousEmploymentStart}
                    onChange={(e) =>
                      setForm({
                        ...form,
                        continuousEmploymentStart: e.target.value,
                      })
                    }
                  />
                </div>
                <div>
                  <label htmlFor="employment-place">
                    Principal place of work
                  </label>
                  <input
                    id="employment-place"
                    value={form.principalPlaceOfWork}
                    onChange={(e) =>
                      setForm({
                        ...form,
                        principalPlaceOfWork: e.target.value,
                      })
                    }
                  />
                </div>
                <div>
                  <label htmlFor="employment-gender">Gender</label>
                  <select
                    id="employment-gender"
                    value={form.gender}
                    onChange={(e) =>
                      setForm({ ...form, gender: e.target.value })
                    }
                  >
                    <option value="">Select…</option>
                    {(Object.keys(GENDER_LABELS) as Gender[]).map((key) => (
                      <option key={key} value={key}>
                        {GENDER_LABELS[key]}
                      </option>
                    ))}
                  </select>
                </div>
              </>
            ) : null}
            {canEditDepartment ? (
              <div>
                <label htmlFor="employment-departmentId">Department</label>
                <select
                  id="employment-departmentId"
                  value={form.departmentId}
                  onChange={(e) =>
                    setForm({ ...form, departmentId: e.target.value })
                  }
                >
                  <option value="">Not assigned</option>
                  {departments.map((dept) => (
                    <option key={dept.id} value={dept.id}>
                      {dept.code ? `${dept.name} (${dept.code})` : dept.name}
                    </option>
                  ))}
                </select>
              </div>
            ) : null}
            {canEditPayrollGroup ? (
              <div>
                <label htmlFor="employment-payrollGroupId">Payroll group</label>
                <select
                  id="employment-payrollGroupId"
                  value={form.payrollGroupId}
                  onChange={(e) =>
                    setForm({ ...form, payrollGroupId: e.target.value })
                  }
                >
                  <option value="">Not assigned</option>
                  {payrollGroups.map((group) => (
                    <option key={group.id} value={group.id}>
                      {group.code ? `${group.name} (${group.code})` : group.name}
                    </option>
                  ))}
                </select>
              </div>
            ) : null}
          </div>
          <dl className="detail-list" style={{ marginTop: "0.75rem" }}>
            <div>
              <dt>Organisation</dt>
              <dd>{initial.organisationLabel}</dd>
            </div>
            <div>
              <dt>FTE</dt>
              <dd>{initial.fte}</dd>
            </div>
            <div>
              <dt>Hours per week</dt>
              <dd>{initial.hoursPerWeek ?? "—"}</dd>
            </div>
            <div>
              <dt>Pro-rata holiday</dt>
              <dd>
                {initial.proRataHolidayDays != null
                  ? `${initial.proRataHolidayDays} days`
                  : "—"}
              </dd>
            </div>
            <div>
              <dt>Working pattern</dt>
              <dd>{initial.patternSummary}</dd>
            </div>
            <div>
              <dt>Bank holidays</dt>
              <dd>
                {initial.worksBankHolidays
                  ? "Works bank holidays"
                  : "Does not work — auto-deducted"}
              </dd>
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
            <dt>Organisation</dt>
            <dd>{initial.organisationLabel}</dd>
          </div>
          <div>
            <dt>Manager</dt>
            <dd>
              {initial.managerId && initial.managerName ? (
                <Link href={`/people/${initial.managerId}`}>
                  {initial.managerName}
                </Link>
              ) : (
                "—"
              )}
            </dd>
          </div>
          <div>
            <dt>Start date</dt>
            <dd>{formatDateLabel(initial.startDate)}</dd>
          </div>
          <div>
            <dt>Continuous employment</dt>
            <dd>{formatDateLabel(initial.continuousEmploymentStart)}</dd>
          </div>
          <div>
            <dt>Principal place of work</dt>
            <dd>{initial.principalPlaceOfWork || "—"}</dd>
          </div>
          <div>
            <dt>Department</dt>
            <dd>{initial.departmentName ?? "—"}</dd>
          </div>
          <div>
            <dt>Gender</dt>
            <dd>
              {initial.gender
                ? GENDER_LABELS[initial.gender as Gender]
                : "—"}
            </dd>
          </div>
          <div>
            <dt>Payroll group</dt>
            <dd>{initial.payrollGroupName ?? "—"}</dd>
          </div>
          <div>
            <dt>FTE</dt>
            <dd>{initial.fte}</dd>
          </div>
          <div>
            <dt>Hours per week</dt>
            <dd>{initial.hoursPerWeek ?? "—"}</dd>
          </div>
          <div>
            <dt>Pro-rata holiday</dt>
            <dd>
              {initial.proRataHolidayDays != null
                ? `${initial.proRataHolidayDays} days`
                : "—"}
            </dd>
          </div>
          <div>
            <dt>Working pattern</dt>
            <dd>{initial.patternSummary}</dd>
          </div>
          <div>
            <dt>Bank holidays</dt>
            <dd>
              {initial.worksBankHolidays
                ? "Works bank holidays"
                : "Does not work — auto-deducted"}
            </dd>
          </div>
        </dl>
      )}
    </div>
  );
}
