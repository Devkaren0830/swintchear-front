import React from "react";

export default function DeleteContactConfirmModal({ isOpen, contact, onConfirm, onCancel }) {
  if (!isOpen || !contact) return null;

  return (
    <div className="sw-contact-modal-overlay" onClick={onCancel}>
      <div className="sw-delete-confirm-modal" onClick={(e) => e.stopPropagation()}>
        <div className="sw-delete-confirm-icon">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" width="32" height="32">
            <path d="M3 6h18M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" />
            <line x1="10" y1="11" x2="10" y2="17" />
            <line x1="14" y1="11" x2="14" y2="17" />
          </svg>
        </div>
        <h3>Eliminar contacto</h3>
        <p>
          ¿Seguro que quieres eliminar a{" "}
          <strong>{contact.name || contact.phone}</strong> de tus contactos?
        </p>
        <div className="sw-contact-modal-actions">
          <button className="sw-contact-modal-secondary" onClick={onCancel}>
            Cancelar
          </button>
          <button className="sw-delete-confirm-btn" onClick={onConfirm}>
            Eliminar
          </button>
        </div>
      </div>
    </div>
  );
}
