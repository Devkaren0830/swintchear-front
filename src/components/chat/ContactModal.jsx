import React from "react";

const WORKSPACES = [
  { id: "personal", name: "Personal", icon: "👤" },
  { id: "work", name: "Trabajo", icon: "💼" },
  { id: "family", name: "Familia", icon: "👨‍👩‍👧‍👦" },
];

export default function ContactModal({
  isOpen,
  contact,
  name,
  workspace,
  saving,
  onNameChange,
  onWorkspaceChange,
  onSave,
  onClose,
}) {
  if (!isOpen || !contact) return null;

  return (
    <div className="sw-contact-modal-overlay" onClick={onClose}>
      <div className="sw-contact-modal" onClick={(e) => e.stopPropagation()}>
        <div className="sw-contact-modal-header">
          <div>
            <h3>Agregar o editar contacto</h3>
            <p>{contact.phone}</p>
          </div>
          <button className="sw-contact-modal-close" onClick={onClose} title="Cerrar">×</button>
        </div>

        <label className="sw-contact-modal-field">
          <span>Nombre del contacto</span>
          <input
            type="text"
            value={name}
            onChange={(e) => onNameChange(e.target.value)}
            placeholder="Escribe un nombre"
            autoFocus
          />
        </label>

        <div className="sw-contact-modal-field">
          <span>Espacio de trabajo</span>
          <div className="sw-modal-workspace">
            {WORKSPACES.map((ws) => (
              <button
                key={ws.id}
                className={`sw-modal-workspace-option ${workspace === ws.id ? "active" : ""}`}
                data-workspace={ws.id}
                onClick={() => onWorkspaceChange(ws.id)}
              >
                <span className="sw-modal-workspace-icon">{ws.icon}</span>
                <span className="sw-modal-workspace-name">{ws.name}</span>
              </button>
            ))}
          </div>
        </div>

        <div className="sw-contact-modal-actions">
          <button className="sw-contact-modal-secondary" onClick={onClose}>
            Cancelar
          </button>
          <button className="sw-contact-modal-primary" onClick={onSave} disabled={saving}>
            {saving ? "Guardando..." : "Guardar contacto"}
          </button>
        </div>
      </div>
    </div>
  );
}
