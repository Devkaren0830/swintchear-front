import { useEffect, useState } from "react";
import "./AccountSessions.css";
import { listSessions } from "../services/sessionStore.js";

function AccountSessions({
  currentPhone,
  embedded = false,
  onAdd,
  onClose,
  onLogout,
  onSwitch,
}) {
  const [sessions, setSessions] = useState(() => listSessions());

  const refreshSessions = () => setSessions(listSessions());

  useEffect(() => {
    refreshSessions();
    const handleStorage = (event) => {
      if (event.key === "sw_sessions" || event.key === "sw_active_session") {
        refreshSessions();
      }
    };
    window.addEventListener("storage", handleStorage);
    return () => window.removeEventListener("storage", handleStorage);
  }, []);

  const handleLogout = (session) => {
    const isCurrent = session.phone === currentPhone;
    const message = isCurrent
      ? "¿Cerrar esta sesión de Switchear en este dispositivo? WhatsApp permanecerá conectado."
      : `¿Quitar la sesión de ${session.phone} de este dispositivo?`;
    if (!window.confirm(message)) return;

    onLogout(session);
    setSessions((previous) =>
      previous.filter((stored) => stored.phone !== session.phone),
    );
  };

  const content = (
    <div className="sw-account-sessions">
      <div className="sw-account-sessions-header">
        <div>
          <span className="sw-account-sessions-eyebrow">Cuentas</span>
          <h2>Sesiones de Switchear</h2>
          <p>
            Cambia de número sin cerrar WhatsApp. Las sesiones guardadas no
            vuelven a pedir OTP.
          </p>
        </div>
        {onClose && (
          <button
            type="button"
            className="sw-account-sessions-close"
            onClick={onClose}
            aria-label="Cerrar sesiones"
          >
            ×
          </button>
        )}
      </div>

      <div className="sw-account-session-list">
        {sessions.map((session) => {
          const isCurrent = session.phone === currentPhone;
          return (
            <div
              className={`sw-account-session ${isCurrent ? "current" : ""}`}
              key={session.phone}
            >
              <div className="sw-account-session-avatar">
                {(session.name || session.phone).slice(-2).toUpperCase()}
              </div>
              <div className="sw-account-session-info">
                <strong>{session.name || session.phone}</strong>
                {session.name && <span>{session.phone}</span>}
                {isCurrent && <em>Sesión activa</em>}
              </div>
              <div className="sw-account-session-actions">
                {!isCurrent && (
                  <button
                    type="button"
                    className="sw-account-session-switch"
                    onClick={() => onSwitch(session)}
                  >
                    Cambiar
                  </button>
                )}
                <button
                  type="button"
                  className="sw-account-session-remove"
                  onClick={() => handleLogout(session)}
                  aria-label={`Cerrar sesión de ${session.phone}`}
                >
                  Quitar
                </button>
              </div>
            </div>
          );
        })}
        {sessions.length === 0 && (
          <p className="sw-account-sessions-empty">
            Aún no hay sesiones guardadas en este dispositivo.
          </p>
        )}
      </div>

      <button
        type="button"
        className="sw-account-session-add"
        onClick={onAdd}
      >
        <span aria-hidden="true">＋</span>
        Agregar otra cuenta o número
      </button>
      <small className="sw-account-sessions-note">
        Quitar una sesión solo borra su token de este dispositivo; no cierra
        WhatsApp.
      </small>
    </div>
  );

  if (embedded) return content;
  return (
    <div className="sw-account-sessions-overlay" role="dialog" aria-modal="true">
      {content}
    </div>
  );
}

export default AccountSessions;
