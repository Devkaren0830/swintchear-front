import React from "react";

export default function ImageLightbox({ imageUrl, onClose }) {
  if (!imageUrl) return null;

  return (
    <div className="sw-lightbox" onClick={onClose}>
      <button className="sw-lightbox-close" onClick={onClose}>
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" width="24" height="24">
          <line x1="18" y1="6" x2="6" y2="18" />
          <line x1="6" y1="6" x2="18" y2="18" />
        </svg>
      </button>
      <img src={imageUrl} alt="Vista completa" className="sw-lightbox-img" onClick={(e) => e.stopPropagation()} />
    </div>
  );
}
