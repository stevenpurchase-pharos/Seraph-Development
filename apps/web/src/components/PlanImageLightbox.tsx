"use client";

import { useEffect } from "react";

export function PlanImageLightbox({
  src,
  alt,
  onClose,
}: {
  src: string;
  alt: string;
  onClose: () => void;
}) {
  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") onClose();
    }

    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", onKeyDown);

    return () => {
      document.body.style.overflow = "";
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [onClose]);

  return (
    <div
      className="plan-lightbox"
      role="dialog"
      aria-modal="true"
      aria-label={`Zoomed view: ${alt}`}
      onClick={onClose}
    >
      <div className="plan-lightbox-toolbar">
        <span>{alt}</span>
        <button type="button" className="btn btn-secondary" onClick={onClose}>
          Close
        </button>
      </div>
      <div
        className="plan-lightbox-scroll"
        onClick={(e) => e.stopPropagation()}
      >
        <img src={src} alt={alt} />
      </div>
      <p className="plan-lightbox-hint">Scroll to pan · click outside or press Esc to close</p>
    </div>
  );
}
