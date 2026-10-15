import { useCallback, useEffect, useRef, useState } from "react";
import { useLocation } from "react-router-dom";
import {
  clearStoredSecurityPhone,
  getPasswordLockStatus,
  getStoredSecurityPhone,
  hasLegacyLocalPassword,
  rememberSecurityPhone,
  saveLocalPassword,
  verifyLegacyLocalPassword,
  verifyRemoteLocalPassword,
} from "../services/localSecurity.js";
import { getActivePhone, getActiveToken } from "../services/sessionStore.js";
import "./LocalSecurity.css";

const getInitialPhone = () => getActivePhone() || getStoredSecurityPhone();
const UNCHECKED_PHONE = Symbol("unchecked-phone");

function UnlockScreen({ phone, legacy, onUnlock }) {
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [checking, setChecking] = useState(false);

  const handleSubmit = async (event) => {
    event.preventDefault();
    setError("");
    setChecking(true);
    try {
      const valid = legacy
        ? await verifyLegacyLocalPassword(password)
        : await verifyRemoteLocalPassword(phone, password);
      if (!valid) {
        setError("La contraseña no es correcta.");
        return;
      }

      if (legacy && phone && getActiveToken()) {
        try {
          await saveLocalPassword({
            phone,
            password,
            currentPassword: password,
            legacy: true,
          });
        } catch (migrationError) {
          console.error(
            "No se pudo migrar la protección local a la base de datos:",
            migrationError,
          );
        }
      }
      onUnlock();
    } catch (verificationError) {
      console.error("No se pudo verificar la contraseña de seguridad:", verificationError);
      setError(
        verificationError.response?.data?.error ||
          "No se pudo comprobar la contraseña. Verifica tu conexión e inténtalo de nuevo.",
      );
    } finally {
      setChecking(false);
    }
  };

  return (
    <main className="sw-local-lock">
      <section className="sw-local-lock-card">
        <div className="sw-local-lock-icon" aria-hidden="true">◆</div>
        <span className="sw-local-lock-eyebrow">Seguridad de la cuenta</span>
        <h1>Desbloquear Switchear</h1>
        <p>Ingresa tu contraseña para continuar a tus conversaciones.</p>
        <form onSubmit={handleSubmit}>
          <label htmlFor="sw-local-unlock-password">Contraseña</label>
          <input
            id="sw-local-unlock-password"
            type="password"
            autoComplete="current-password"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            required
            autoFocus
          />
          {error && <p className="sw-local-security-error" role="alert">{error}</p>}
          <button type="submit" disabled={checking || !password}>
            {checking ? "Verificando..." : "Desbloquear"}
          </button>
        </form>
        <p className="sw-local-lock-recovery">
          La contraseña se guarda como un hash en la base de datos y no se puede
          recuperar.           Si la olvidas, contacta al administrador para eliminar el registro
          del bloqueo de tu cuenta en la base de datos.
        </p>
      </section>
    </main>
  );
}

export default function AppLock({ children }) {
  const location = useLocation();
  const checkedPhoneRef = useRef(UNCHECKED_PHONE);
  const bypassLockForAccountSetup =
    location.pathname === "/" &&
    new URLSearchParams(location.search).get("addAccount") === "1" &&
    !getActiveToken();
  const [lockState, setLockState] = useState(() => ({
    status: "checking",
    phone: getInitialPhone(),
    legacy: false,
    error: "",
  }));

  const refreshLock = useCallback(async (
    phone = getInitialPhone(),
    path = window.location.pathname,
  ) => {
    try {
      if (!phone) {
        const legacy = hasLegacyLocalPassword();
        checkedPhoneRef.current = phone;
        setLockState({
          status: legacy ? "locked" : "open",
          phone: null,
          legacy,
          error: "",
        });
        return;
      }

      const result = await getPasswordLockStatus(phone);
      if (!result.enabled) clearStoredSecurityPhone();
      checkedPhoneRef.current = phone;
      setLockState({
        status: result.enabled ? "locked" : "open",
        phone: result.phone || phone,
        legacy: result.legacy,
        error: "",
      });
    } catch (error) {
      console.error("No se pudo consultar el bloqueo de seguridad:", error);
      checkedPhoneRef.current = UNCHECKED_PHONE;
      setLockState({
        status: "error",
        phone,
        legacy: false,
        error:
          error.response?.data?.error ||
          "No se pudo comprobar el estado de seguridad. Verifica tu conexión e inténtalo de nuevo.",
      });
    }
  }, []);

  useEffect(() => {
    if (bypassLockForAccountSetup) {
      checkedPhoneRef.current = UNCHECKED_PHONE;
      return;
    }

    const phone = getInitialPhone();
    if (checkedPhoneRef.current !== phone) {
      refreshLock(phone, location.pathname);
    }
  }, [bypassLockForAccountSetup, refreshLock, location.pathname]);

  useEffect(() => {
    const handleSessionExit = (event) => {
      const phone = event.detail?.phone;
      if (!phone) return;
      rememberSecurityPhone(phone);
      checkedPhoneRef.current = UNCHECKED_PHONE;
      setLockState({
        status: "checking",
        phone,
        legacy: false,
        error: "",
      });
      refreshLock(phone, window.location.pathname);
    };
    window.addEventListener("sw:app-lock", handleSessionExit);
    return () => window.removeEventListener("sw:app-lock", handleSessionExit);
  }, [refreshLock]);

  if (bypassLockForAccountSetup) return children;

  if (
    lockState.status === "checking" ||
    checkedPhoneRef.current !== getInitialPhone()
  ) {
    return (
      <main className="sw-local-lock">
        <section className="sw-local-lock-card" aria-live="polite">
          <div className="sw-local-lock-icon" aria-hidden="true">◆</div>
          <span className="sw-local-lock-eyebrow">Seguridad</span>
          <h1>Comprobando protección</h1>
          <p>Un momento, estamos verificando la configuración de tu cuenta.</p>
        </section>
      </main>
    );
  }

  if (lockState.status === "locked") {
    return (
      <UnlockScreen
        phone={lockState.phone}
        legacy={lockState.legacy}
        onUnlock={() => setLockState((current) => ({ ...current, status: "open" }))}
      />
    );
  }

  if (lockState.status === "error") {
    return (
      <main className="sw-local-lock">
        <section className="sw-local-lock-card" role="alert">
          <div className="sw-local-lock-icon" aria-hidden="true">!</div>
          <span className="sw-local-lock-eyebrow">Seguridad</span>
          <h1>No se pudo comprobar la protección</h1>
          <p>{lockState.error}</p>
          <button
            type="button"
            onClick={() => refreshLock(lockState.phone, location.pathname)}
          >
            Volver a intentar
          </button>
        </section>
      </main>
    );
  }

  return children;
}
