"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

export function PhotoUpload({
  personId,
  photoPath,
  canEdit,
  name,
}: {
  personId: string;
  photoPath: string | null;
  canEdit: boolean;
  name: string;
}) {
  const router = useRouter();
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function onChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setError("");
    setLoading(true);
    try {
      const body = new FormData();
      body.append("photo", file);
      const res = await fetch(`/api/people/${personId}/photo`, {
        method: "POST",
        body,
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "Upload failed");
        return;
      }
      router.refresh();
    } catch {
      setError("Network error");
    } finally {
      setLoading(false);
      e.target.value = "";
    }
  }

  return (
    <div className="photo-block">
      <div className="photo-frame">
        {photoPath ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={photoPath} alt={name} />
        ) : (
          <div className="photo-placeholder">{name.slice(0, 1).toUpperCase()}</div>
        )}
      </div>
      {canEdit ? (
        <label className="btn secondary" style={{ cursor: "pointer" }}>
          {loading ? "Uploading…" : photoPath ? "Change photo" : "Upload photo"}
          <input
            type="file"
            accept="image/*"
            hidden
            disabled={loading}
            onChange={onChange}
          />
        </label>
      ) : null}
      {error ? <div className="error">{error}</div> : null}
    </div>
  );
}
