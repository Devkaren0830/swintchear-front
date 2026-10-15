import { useEffect, useState } from "react";
import {
  getPasswordLockStatus,
  localSecurityLimits,
  removeLocalPassword,
  saveLocalPassword,
} from "../services/localSecurity.js";
import "./LocalSecurity.css";

const EMPTY_FIELDS = {
  currentPassword: "",
  password: "",
  confirmation: "",
};

function SecuritySettings({ phone }) {
  const [enabled, setEnabled] = useState(false);
  const [legacy, setLegacy] = useState(false);
  const [mode, setMode] = useState(null);
  const [fields, setFields] = useState(EMPTY_FIELDS);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [saving, setSaving] = useState(false);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    getPasswordLockStatus(phone)
      .then((status) => {
        if (!active) return;
        setEnabled(status.enabled);
        setLegacy(status.legacy);
        setError("");
      })
      .catch((loadError) => {
        console.error("No se pudo consultar la seguridad de la cuenta:", loadError);
        if (active) {
          setError(
            loadError.response?.data?.error ||
              "No se pudo consultar la configuración de seguridad.",
          );
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [phone]);

  const clearForm = () => {
    setFields(EMPTY_FIELDS);
    setError("");
    setMode(null);
  };

  const startMode = (nextMode) => {
    setNotice("");
    setError("");
    setFields(EMPTY_FIELDS);
    setMode(nextMode);
  };

  const handleToggle = (event) => {
    startMode(event.target.checked ? (enabled ? "change" : "enable") : "disable");
  };

  const updateField = (field) => (event) => {
    setFields((current) => ({ ...current, [field]: event.target.value }));
    setError("");
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    setError("");
    setNotice("");

    if (mode !== "disable" && fields.password.length < localSecurityLimits.minimumPasswordLength) {
      setError(
        `La contraseña debe tener al menos ${localSecurityLimits.minimumPasswordLength} caracteres.`,
      );
      return;
    }
    if (mode !== "disable" && fields.password !== fields.confirmation) {
      setError("Las contraseñas no coinciden.");
      return;
    }

    setSaving(true);
    try {
      if (mode === "enable" || mode === "change") {
        await saveLocalPassword({
          phone,
          password: fields.password,
          currentPassword: fields.currentPassword,
          legacy: mode === "change" && legacy,
        });
        setEnabled(true);
        setLegacy(false);
        setNotice(
          mode === "enable"
            ? "El bloqueo quedó activado y guardado en la base de datos."
            : "La contraseña de la cuenta se actualizó.",
        );
      } else if (mode === "disable") {
        const disabled = await removeLocalPassword({
          phone,
          currentPassword: fields.currentPassword,
          legacy,
        });
        if (!disabled) {
          setError("La contraseña actual no es correcta.");
          return;
        }
        setEnabled(false);
        setLegacy(false);
        setNotice("El bloqueo se desactivó y su registro fue eliminado.");
      }
      clearForm();
    } catch (saveError) {
      console.error("No se pudo guardar el cambio de seguridad:", saveError);
      setError(
        saveError.response?.data?.error ||
          saveError.message ||
          "No se pudo guardar el cambio de seguridad.",
      );
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return <p className="sw-local-security-description">Consultando seguridad...</p>;
  }

  return (
    <section className="sw-local-security-settings" aria-labelledby="sw-local-security-title">
      <div className="sw-local-security-heading">
        <span className="sw-settings-action-icon" aria-hidden="true">◆</span>
        <span>
          <strong id="sw-local-security-title">Seguridad de la aplicación</strong>
          <small>Pedir contraseña al abrir o salir de la sesión</small>
        </span>
        <label className="sw-local-security-toggle" aria-label="Activar bloqueo con contraseña">
          <input
            type="checkbox"
            checked={enabled || mode === "enable" || mode === "change"}
            onChange={handleToggle}
            disabled={saving || Boolean(error && !mode) || !phone}
          />
          <span aria-hidden="true" />
        </label>
      </div>
      <p className="sw-local-security-description">
        La clave se guarda como hash en la base de datos de tu cuenta. No cambia
        la contraseña de acceso ni el código OTP.
      </p>
      <p className="sw-local-security-description sw-local-security-recovery">
        Si la olvidas, contacta al administrador para eliminar el registro de
        bloqueo de tu cuenta desde la base de datos.
      </p>

      {enabled && !mode && (
        <button
          type="button"
          className="sw-local-security-secondary"
          onClick={() => startMode("change")}
        >
          Cambiar contraseña
        </button>
      )}

      {mode && (
        <form className="sw-local-security-form" onSubmit={handleSubmit}>
          <h3>
            {mode === "enable"
              ? "Crear contraseña"
              : mode === "change"
                ? "Cambiar contraseña"
                : "Desactivar bloqueo"}
          </h3>
          {(mode === "change" || mode === "disable") && (
            <label>
              Contraseña actual
              <input
                type="password"
                autoComplete="current-password"
                value={fields.currentPassword}
                onChange={updateField("currentPassword")}
                required
              />
            </label>
          )}
          {mode !== "disable" && (
            <>
              <label>
                Nueva contraseña
                <input
                  type="password"
                  autoComplete="new-password"
                  minLength={localSecurityLimits.minimumPasswordLength}
                  maxLength={72}
                  value={fields.password}
                  onChange={updateField("password")}
                  required
                />
              </label>
              <label>
                Confirmar contraseña
                <input
                  type="password"
                  autoComplete="new-password"
                  minLength={localSecurityLimits.minimumPasswordLength}
                  maxLength={72}
                  value={fields.confirmation}
                  onChange={updateField("confirmation")}
                  required
                />
              </label>
            </>
          )}
          {error && <p className="sw-local-security-error" role="alert">{error}</p>}
          <div className="sw-local-security-form-actions">
            <button type="button" onClick={clearForm} disabled={saving}>
              Cancelar
            </button>
            <button type="submit" disabled={saving}>
              {saving
                ? "Guardando..."
                : mode === "disable"
                  ? "Desactivar"
                  : mode === "change"
                    ? "Guardar contraseña"
                    : "Activar bloqueo"}
            </button>
          </div>
        </form>
      )}

      {!mode && error && <p className="sw-local-security-error" role="alert">{error}</p>}
      {!mode && notice && <p className="sw-local-security-notice" role="status">{notice}</p>}
    </section>
  );
}

export default SecuritySettings;
