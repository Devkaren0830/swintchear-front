import React from "react";

const WORKSPACES = [
  { id: "personal", name: "Personal", icon: "👤" },
  { id: "work", name: "Trabajo", icon: "💼" },
  { id: "family", name: "Familia", icon: "👨‍👩‍👧‍👦" },
];

export default function ContextMenu({
  contextMenu,
  onMoveToWorkspace,
  onMoveGroupToWorkspace,
  onDeleteContact,
  onLeaveGroup,
  onChangePhoto,
  onOpenWhatsAppManager,
  onOpenNotifications,
  onClose,
}) {
  if (!contextMenu) return null;

  const isGroup = contextMenu.type === "group";
  const item = contextMenu.contact;

  return (
    <div className="sw-context-menu" style={{ top: contextMenu.y, left: contextMenu.x }}>
      {contextMenu.type === "user" ? (
        <>
          <button className="sw-context-menu-option" onClick={() => { onClose(); onChangePhoto(); }}>
            <span className="sw-context-menu-icon">📷</span>
            <span className="sw-context-menu-name">Elegir foto de perfil</span>
          </button>
          <button className="sw-context-menu-option" onClick={() => { onClose(); onOpenWhatsAppManager(); }}>
            <span className="sw-context-menu-icon">📱</span>
            <span className="sw-context-menu-name">Gestión de WhatsApp</span>
          </button>
        </>
      ) : contextMenu.type === "workspace" ? (
        <>
          <button className="sw-context-menu-option" onClick={() => { onOpenNotifications(); onClose(); }}>
            <span className="sw-context-menu-icon">🔔</span>
            <span className="sw-context-menu-name">Notificaciones</span>
          </button>
          <button className="sw-context-menu-option" onClick={() => { onOpenNotifications(); onClose(); }}>
            <span className="sw-context-menu-icon">⚙️</span>
            <span className="sw-context-menu-name">Configuración</span>
          </button>
        </>
      ) : (
        <>
          <div className="sw-context-menu-has-submenu">
            <button className="sw-context-menu-option">
              <span className="sw-context-menu-icon">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" width="16" height="16">
                  <path d="M4 12h16M14 6l6 6-6 6" />
                </svg>
              </span>
              <span className="sw-context-menu-name">Mover a...</span>
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" width="14" height="14" style={{ marginLeft: "auto", opacity: 0.5 }}>
                <polyline points="9 18 15 12 9 6" />
              </svg>
            </button>
            <div className="sw-context-submenu">
              {WORKSPACES.map((ws) => (
                <button
                  key={ws.id}
                  className={`sw-context-menu-option ${item?.workspace === ws.id ? "active" : ""}`}
                  data-workspace={ws.id}
                  onClick={() => isGroup ? onMoveGroupToWorkspace(item, ws.id) : onMoveToWorkspace(item, ws.id)}
                >
                  <span className="sw-context-menu-icon">{ws.icon}</span>
                  <span className="sw-context-menu-name">{ws.name}</span>
                </button>
              ))}
            </div>
          </div>
          <div className="sw-context-menu-divider"></div>
          {isGroup ? (
            <button className="sw-context-menu-option sw-context-delete" onClick={() => onLeaveGroup(item)}>
              <span className="sw-context-menu-icon">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" width="16" height="16">
                  <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
                  <polyline points="16 17 21 12 16 7" />
                  <line x1="21" y1="12" x2="9" y2="12" />
                </svg>
              </span>
              <span className="sw-context-menu-name">Salir del grupo</span>
            </button>
          ) : (
            <button className="sw-context-menu-option sw-context-delete" onClick={() => onDeleteContact(item)}>
              <span className="sw-context-menu-icon">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" width="16" height="16">
                  <path d="M3 6h18M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" />
                </svg>
              </span>
              <span className="sw-context-menu-name">Eliminar contacto</span>
            </button>
          )}
        </>
      )}
    </div>
  );
}
