"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import {
  detectJurisdictionFromPostcode,
  JURISDICTIONS,
  type Jurisdiction,
} from "@pharos/shared";
import type { AddressSuggestion } from "@/lib/addressLookup";

export function BuildingForm() {
  const router = useRouter();
  const [error, setError] = useState("");
  const [jurisdictionOverride, setJurisdictionOverride] = useState(false);
  const [detected, setDetected] = useState<Jurisdiction>("england");

  const [postcode, setPostcode] = useState("");
  const [addressLine1, setAddressLine1] = useState("");
  const [addressLine2, setAddressLine2] = useState("");
  const [city, setCity] = useState("");
  const [county, setCounty] = useState("");
  const [country, setCountry] = useState("England");

  const [lookupLoading, setLookupLoading] = useState(false);
  const [lookupError, setLookupError] = useState("");
  const [lookupInfo, setLookupInfo] = useState("");
  const [addresses, setAddresses] = useState<AddressSuggestion[]>([]);
  const [selectedAddressId, setSelectedAddressId] = useState("");

  function updateJurisdiction(nextPostcode: string) {
    if (nextPostcode.length >= 2) {
      setDetected(detectJurisdictionFromPostcode(nextPostcode));
    }
  }

  function applyAddress(address: AddressSuggestion) {
    setPostcode(address.postcode);
    setAddressLine1(address.addressLine1);
    setAddressLine2(address.addressLine2 ?? "");
    setCity(address.city);
    setCounty(address.county ?? "");
    setCountry(address.country);
    updateJurisdiction(address.postcode);
  }

  function applyArea(area: { city?: string; county?: string; country: string }, formattedPostcode: string) {
    setPostcode(formattedPostcode);
    if (area.city) setCity(area.city);
    if (area.county) setCounty(area.county);
    setCountry(area.country);
    updateJurisdiction(formattedPostcode);
  }

  function handlePostcodeChange(value: string) {
    setPostcode(value);
    updateJurisdiction(value);
    setLookupError("");
    setLookupInfo("");
    setAddresses([]);
    setSelectedAddressId("");
  }

  async function handleFindAddress() {
    const trimmed = postcode.trim();
    if (!trimmed) {
      setLookupError("Enter a postcode first.");
      return;
    }

    setLookupLoading(true);
    setLookupError("");
    setLookupInfo("");
    setAddresses([]);
    setSelectedAddressId("");

    try {
      const res = await fetch(`/api/address-lookup?postcode=${encodeURIComponent(trimmed)}`);
      const data = await res.json();

      if (!res.ok) {
        setLookupError(data.error ?? "Could not find addresses for this postcode.");
        return;
      }

      const found = (data.addresses ?? []) as AddressSuggestion[];
      setAddresses(found);
      setPostcode(data.postcode);

      if (data.area) {
        applyArea(data.area, data.postcode);
      }

      if (found.length === 1) {
        setSelectedAddressId(found[0].id);
        applyAddress(found[0]);
      } else if (found.length === 0) {
        setLookupInfo(
          data.message ??
            "Postcode recognised. Enter the street address below, or add PLACEY_API_KEY (free at placey.io) for a full address list."
        );
      }
    } catch {
      setLookupError("Address lookup failed. Try again or enter the address manually.");
    } finally {
      setLookupLoading(false);
    }
  }

  function handleAddressSelect(addressId: string) {
    setSelectedAddressId(addressId);
    const address = addresses.find((entry) => entry.id === addressId);
    if (address) applyAddress(address);
  }

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError("");

    const body = {
      name: (e.currentTarget.elements.namedItem("name") as HTMLInputElement).value,
      addressLine1,
      addressLine2: addressLine2 || undefined,
      city,
      county: county || undefined,
      postcode,
      country,
      jurisdictionOverride,
      jurisdiction: jurisdictionOverride
        ? (e.currentTarget.elements.namedItem("jurisdiction") as HTMLSelectElement)?.value
        : detected,
    };

    const res = await fetch("/api/buildings", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });

    if (!res.ok) {
      const data = await res.json();
      setError(data.error ?? "Failed to create building");
      return;
    }

    router.refresh();
    e.currentTarget.reset();
    setPostcode("");
    setAddressLine1("");
    setAddressLine2("");
    setCity("");
    setCounty("");
    setCountry("England");
    setAddresses([]);
    setSelectedAddressId("");
    setLookupError("");
    setLookupInfo("");
    setDetected("england");
  }

  return (
    <form onSubmit={handleSubmit}>
      {error && <div className="alert alert-error">{error}</div>}

      <div className="form-group">
        <label htmlFor="name">Building name</label>
        <input id="name" name="name" required placeholder="Riverside House" />
      </div>

      <div className="form-group">
        <label htmlFor="postcode">Postcode</label>
        <div className="address-finder-row">
          <input
            id="postcode"
            name="postcode"
            required
            value={postcode}
            onChange={(e) => handlePostcodeChange(e.target.value)}
            placeholder="CF10 4PA or SE1 9GF"
          />
          <button
            type="button"
            className="btn btn-secondary address-finder-button"
            onClick={handleFindAddress}
            disabled={lookupLoading || !postcode.trim()}
          >
            {lookupLoading ? "Finding…" : "Find address"}
          </button>
        </div>
        <p className="form-hint">
          Enter a postcode and click Find address. City and country are filled automatically. For a
          street list, add a free PLACEY_API_KEY in apps/web/.env (placey.io — 20 lookups/day).
        </p>
      </div>

      {lookupError && <div className="alert alert-error">{lookupError}</div>}
      {lookupInfo && <div className="alert alert-info">{lookupInfo}</div>}

      {addresses.length > 0 && (
        <div className="form-group">
          <label htmlFor="address-select">Select address</label>
          <select
            id="address-select"
            value={selectedAddressId}
            onChange={(e) => handleAddressSelect(e.target.value)}
          >
            <option value="">Choose an address…</option>
            {addresses.map((address) => (
              <option key={address.id} value={address.id}>
                {address.label}
              </option>
            ))}
          </select>
        </div>
      )}

      <div className="form-group">
        <label htmlFor="addressLine1">Address line 1</label>
        <input
          id="addressLine1"
          name="addressLine1"
          required
          value={addressLine1}
          onChange={(e) => setAddressLine1(e.target.value)}
        />
      </div>
      <div className="form-group">
        <label htmlFor="addressLine2">Address line 2</label>
        <input
          id="addressLine2"
          name="addressLine2"
          value={addressLine2}
          onChange={(e) => setAddressLine2(e.target.value)}
        />
      </div>
      <div className="form-group">
        <label htmlFor="city">City</label>
        <input
          id="city"
          name="city"
          required
          value={city}
          onChange={(e) => setCity(e.target.value)}
        />
      </div>
      <div className="form-group">
        <label htmlFor="county">County</label>
        <input
          id="county"
          name="county"
          value={county}
          onChange={(e) => setCounty(e.target.value)}
        />
      </div>
      <div className="form-group">
        <label htmlFor="country">Country</label>
        <select
          id="country"
          name="country"
          value={country}
          onChange={(e) => setCountry(e.target.value)}
        >
          <option value="England">England</option>
          <option value="Wales">Wales</option>
        </select>
      </div>

      <div className="alert alert-info" style={{ fontSize: "0.875rem" }}>
        Detected jurisdiction: <strong>{JURISDICTIONS[detected].label}</strong> —{" "}
        {JURISDICTIONS[detected].legislation}
      </div>

      <div className="form-group">
        <label style={{ display: "flex", alignItems: "center", gap: "0.5rem" }}>
          <input
            type="checkbox"
            checked={jurisdictionOverride}
            onChange={(e) => setJurisdictionOverride(e.target.checked)}
          />
          Override jurisdiction manually
        </label>
      </div>

      {jurisdictionOverride && (
        <div className="form-group">
          <label htmlFor="jurisdiction">Jurisdiction</label>
          <select id="jurisdiction" name="jurisdiction" defaultValue={detected}>
            <option value="england">England — Building Safety Act 2022</option>
            <option value="wales">Wales — Building Safety (Wales) Act 2023</option>
          </select>
        </div>
      )}

      <button type="submit" className="btn btn-primary">
        Add building
      </button>
    </form>
  );
}
