import React from "react";

export default function LeaveGroupConfirmModal({ isOpen, group, onConfirm, onCancel }) {
  if (!isOpen || !group) return null;

  return (
    <div className="sw-contact-modal-overlay" onClick={onCancel}>
      <div className="sw-delete-confirm-modal" onClick={(e) => e.stopPropagation()}>
        <div className="sw-delete-confirm-icon" style={{ color: "#f59e0b" }}>
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" width="32" height="32">
            <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
            <polyline points="16 17 21 12 16 7" />
            <line x1="21" y1="12" x2="9" y2="12" />
          </svg>
        </div>
        <h3>Salir del grupo</h3>
        <p>
          ¿Seguro que quieres salir del grupo{" "}
          <strong>{group.name}</strong>?
        </p>
        <div className="sw-contact-modal-actions">
          <button className="sw-contact-modal-secondary" onClick={onCancel}>
            Cancelar
          </button>
          <button className="sw-delete-confirm-btn" onClick={onConfirm}>
            Salir
          </button>
        </div>
      </div>
    </div>
  );
}
