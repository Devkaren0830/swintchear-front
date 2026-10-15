import React from "react";

const WORKSPACES = [
  { id: "personal", name: "Personal", icon: "👤" },
  { id: "work", name: "Trabajo", icon: "💼" },
  { id: "family", name: "Familia", icon: "👨‍👩‍👧‍👦" },
];

const NOTIFICATION_DAY_LABELS = {
  mon: "Lun",
  tue: "Mar",
  wed: "Mié",
  thu: "Jue",
  fri: "Vie",
  sat: "Sáb",
  sun: "Dom",
};
const NOTIFICATION_DAYS = ["mon", "tue", "wed", "thu", "fri", "sat", "sun"];

export default function NotificationsPanel({
  isOpen,
  currentWorkspace,
  settings,
  saving,
  onUpdate,
  onToggleDay,
  onSave,
  error,
  onClose,
}) {
  if (!isOpen) return null;

  return (
    <div className="sw-notifications-modal-overlay" onClick={onClose}>
      <div className="sw-notifications-modal" onClick={(e) => e.stopPropagation()}>
        <div className="sw-notifications-panel">
          <div className="sw-notifications-panel-header">
            <div>
              <div className="sw-notifications-panel-title">
                Ajustes de notificaciones
              </div>
              <div className="sw-notifications-panel-subtitle">
                Configura alertas para{" "}
                {WORKSPACES.find((w) => w.id === currentWorkspace)?.name}.
              </div>
            </div>
            <button className="sw-notifications-close" onClick={onClose} title="Cerrar">
              ×
            </button>
          </div>
          <div className="sw-notifications-controls">
            <label className="sw-switch-row">
              <span>Notificaciones activas</span>
              <input
                type="checkbox"
                checked={settings.enabled}
                onChange={(e) => onUpdate({ enabled: e.target.checked })}
              />
            </label>
            <div className="sw-notifications-days">
              {NOTIFICATION_DAYS.map((day) => (
                <button
                  key={day}
                  type="button"
                  className={`sw-notification-day ${settings.days.includes(day) ? "active" : ""}`}
                  onClick={() => onToggleDay(day)}
                >
                  {NOTIFICATION_DAY_LABELS[day]}
                </button>
              ))}
            </div>
            <div className="sw-notifications-time-row">
              <label>
                <span>Desde</span>
                <input
                  type="time"
                  value={settings.startTime}
                  onChange={(e) => onUpdate({ startTime: e.target.value })}
                />
              </label>
              <label>
                <span>Hasta</span>
                <input
                  type="time"
                  value={settings.endTime}
                  onChange={(e) => onUpdate({ endTime: e.target.value })}
                />
              </label>
            </div>
            {error && (
              <div className="sw-notifications-error" role="alert">
                {error}
              </div>
            )}
            <button
              type="button"
              className="sw-btn sw-btn-primary sw-notifications-save"
              disabled={saving}
              onClick={onSave}
            >
              {saving ? "Guardando..." : "Guardar ajustes"}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
