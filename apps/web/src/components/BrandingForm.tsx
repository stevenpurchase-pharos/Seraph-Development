"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

export function BrandingForm({
  initial,
}: {
  initial: {
    legalName: string;
    tradingAs: string;
    brandName: string;
    primaryColor: string;
    accentColor: string;
    leaveYearStartMonth: number;
    leaveYearStartDay: number;
    defaultFullTimeDays: number;
    duvetDaysEnabled: boolean;
    duvetDaysPerYear: number;
    lastPayrollAt: string;
  };
}) {
  const router = useRouter();
  const [form, setForm] = useState(initial);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setMessage("");
    setError("");
    try {
      const res = await fetch("/api/org/branding", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "Save failed");
        return;
      }
      setMessage("Branding saved — refresh to see chrome colours update.");
      router.refresh();
    } catch {
      setError("Network error");
    } finally {
      setLoading(false);
    }
  }

  return (
    <form onSubmit={onSubmit} className="card">
      <h2>Organisation brand</h2>
      <p className="muted">
        White-label this tenant. Each company imports its own name, colours, and leave year.
      </p>
      <div className="form-grid">
        <div>
          <label>Legal name</label>
          <input
            value={form.legalName}
            onChange={(e) => setForm({ ...form, legalName: e.target.value })}
            required
          />
        </div>
        <div>
          <label>Trading as</label>
          <input
            value={form.tradingAs}
            onChange={(e) => setForm({ ...form, tradingAs: e.target.value })}
          />
        </div>
        <div>
          <label>Brand name (app chrome)</label>
          <input
            value={form.brandName}
            onChange={(e) => setForm({ ...form, brandName: e.target.value })}
            required
          />
        </div>
        <div>
          <label>Default full-time holiday days</label>
          <input
            type="number"
            min={1}
            step={0.5}
            value={form.defaultFullTimeDays}
            onChange={(e) =>
              setForm({ ...form, defaultFullTimeDays: Number(e.target.value) })
            }
          />
        </div>
        <div>
          <label>Leave year start month (1–12)</label>
          <input
            type="number"
            min={1}
            max={12}
            value={form.leaveYearStartMonth}
            onChange={(e) =>
              setForm({ ...form, leaveYearStartMonth: Number(e.target.value) })
            }
          />
        </div>
        <div>
          <label>Leave year start day</label>
          <input
            type="number"
            min={1}
            max={31}
            value={form.leaveYearStartDay}
            onChange={(e) =>
              setForm({ ...form, leaveYearStartDay: Number(e.target.value) })
            }
          />
        </div>
        <div>
          <label>Primary colour</label>
          <input
            type="color"
            value={form.primaryColor}
            onChange={(e) => setForm({ ...form, primaryColor: e.target.value })}
          />
          <div className="color-swatch" style={{ background: form.primaryColor }} />
        </div>
        <div>
          <label>Accent colour</label>
          <input
            type="color"
            value={form.accentColor}
            onChange={(e) => setForm({ ...form, accentColor: e.target.value })}
          />
          <div className="color-swatch" style={{ background: form.accentColor }} />
        </div>
      </div>

      <div className="section-block">
        <h3>Leave policy</h3>
        <p className="muted">
          Controls what appears on employee profiles and in absence requests.
        </p>
        <label className="day-toggle" style={{ marginBottom: "0.75rem" }}>
          <input
            type="checkbox"
            checked={form.duvetDaysEnabled}
            onChange={(e) =>
              setForm({ ...form, duvetDaysEnabled: e.target.checked })
            }
          />
          Offer duvet days
        </label>
        <div className="form-grid">
          <div>
            <label>Duvet days per year</label>
            <input
              type="number"
              min={0}
              step={0.5}
              disabled={!form.duvetDaysEnabled}
              value={form.duvetDaysPerYear}
              onChange={(e) =>
                setForm({
                  ...form,
                  duvetDaysPerYear: Number(e.target.value),
                })
              }
            />
          </div>
          <div>
            <label>Last payroll date</label>
            <input
              type="date"
              value={form.lastPayrollAt}
              onChange={(e) =>
                setForm({ ...form, lastPayrollAt: e.target.value })
              }
            />
            <p className="muted" style={{ marginTop: "-0.5rem" }}>
              Paid overtime on profiles counts from this date.
            </p>
          </div>
        </div>
      </div>

      {error ? <div className="error">{error}</div> : null}
      {message ? <p className="muted">{message}</p> : null}
      <button className="btn" type="submit" disabled={loading}>
        {loading ? "Saving…" : "Save branding"}
      </button>
    </form>
  );
}
