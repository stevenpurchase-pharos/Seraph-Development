"use client";

import { useMemo, useState } from "react";

export interface BuildingOption {
  id: string;
  name: string;
  city: string;
  postcode?: string;
}

function groupBuildings(buildings: BuildingOption[]) {
  const groups = new Map<string, BuildingOption[]>();

  for (const building of buildings) {
    const key = building.city?.trim() || "Other locations";
    const list = groups.get(key) ?? [];
    list.push(building);
    groups.set(key, list);
  }

  return [...groups.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([city, items]) => ({
      city,
      items: items.sort((a, b) => a.name.localeCompare(b.name)),
    }));
}

export function BuildingPicker({
  buildings,
  mode,
  selected,
  onChange,
  required,
}: {
  buildings: BuildingOption[];
  mode: "single" | "multi";
  selected: string[];
  onChange: (ids: string[]) => void;
  required?: boolean;
}) {
  const [query, setQuery] = useState("");
  const [expanded, setExpanded] = useState<Record<string, boolean>>({});

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return buildings;
    return buildings.filter(
      (b) =>
        b.name.toLowerCase().includes(q) ||
        b.city.toLowerCase().includes(q) ||
        b.postcode?.toLowerCase().includes(q)
    );
  }, [buildings, query]);

  const groups = useMemo(() => groupBuildings(filtered), [filtered]);

  function toggleGroup(city: string, ids: string[]) {
    const allSelected = ids.every((id) => selected.includes(id));
    if (allSelected) {
      onChange(selected.filter((id) => !ids.includes(id)));
    } else {
      onChange([...new Set([...selected, ...ids])]);
    }
  }

  function toggleBuilding(id: string) {
    if (mode === "single") {
      onChange([id]);
      return;
    }
    if (selected.includes(id)) {
      onChange(selected.filter((item) => item !== id));
    } else {
      onChange([...selected, id]);
    }
  }

  function isGroupExpanded(city: string) {
    if (query.trim()) return true;
    return expanded[city] ?? true;
  }

  return (
    <div className="building-picker">
      <div className="building-picker-toolbar">
        <input
          type="search"
          className="building-picker-search"
          placeholder="Search sites by name, city, or postcode…"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
        {mode === "multi" && selected.length > 0 && (
          <span className="building-picker-count">
            {selected.length} selected
          </span>
        )}
      </div>

      {groups.length === 0 ? (
        <p className="building-picker-empty">No sites match your search.</p>
      ) : (
        <div className="building-picker-groups">
          {groups.map(({ city, items }) => {
            const ids = items.map((b) => b.id);
            const allInGroup = ids.every((id) => selected.includes(id));
            const someInGroup = ids.some((id) => selected.includes(id));

            return (
              <section key={city} className="building-picker-group">
                <div className="building-picker-group-header">
                  <button
                    type="button"
                    className="building-picker-group-toggle"
                    onClick={() =>
                      setExpanded((prev) => ({ ...prev, [city]: !isGroupExpanded(city) }))
                    }
                  >
                    <span className="building-picker-chevron">
                      {isGroupExpanded(city) ? "▾" : "▸"}
                    </span>
                    {city}
                    <span className="building-picker-group-meta">({items.length})</span>
                  </button>
                  {mode === "multi" && (
                    <button
                      type="button"
                      className="btn btn-secondary btn-sm"
                      onClick={() => toggleGroup(city, ids)}
                    >
                      {allInGroup ? "Clear group" : someInGroup ? "Select rest" : "Select all"}
                    </button>
                  )}
                </div>

                {isGroupExpanded(city) && (
                  <ul className="building-picker-list">
                    {items.map((building) => (
                      <li key={building.id}>
                        <label className="building-picker-item">
                          <input
                            type={mode === "single" ? "radio" : "checkbox"}
                            name={mode === "single" ? "buildingId" : undefined}
                            checked={selected.includes(building.id)}
                            onChange={() => toggleBuilding(building.id)}
                            required={required && mode === "single" && selected.length === 0}
                          />
                          <span className="building-picker-item-text">
                            <strong>{building.name}</strong>
                            {building.postcode && (
                              <span className="building-picker-postcode">
                                {building.postcode}
                              </span>
                            )}
                          </span>
                        </label>
                      </li>
                    ))}
                  </ul>
                )}
              </section>
            );
          })}
        </div>
      )}
    </div>
  );
}
