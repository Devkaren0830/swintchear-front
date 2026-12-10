import { useState, useEffect } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { Capacitor } from "@capacitor/core";
import "../App.css";
import Login from "./Login_Swinchear.jsx";
import VerificarCodigo from "./VerificarCodigo.jsx";
import BlockedAccountSupport from "./BlockedAccountSupport.jsx";
import authConfig from "../config/auth.js";
import { socket } from "../services/socket.js";
import { unregisterDevicePushNotifications } from "../services/pushNotifications.js";
import {
  getActiveToken,
  getActivePhone,
  activateSession,
  removeSession,
  listSessions,
} from "../services/sessionStore.js";

function AuthFlow() {
  const isNativeApp =
    Capacitor.isNativePlatform()
    || Capacitor.getPlatform() !== "web"
    || window.location.protocol === "capacitor:"
    || window.location.protocol === "file:"
    || /;\s*wv\)/i.test(window.navigator.userAgent);
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const addAccount = searchParams.get("addAccount") === "1";
  const [step, setStep] = useState(1);
  const [phoneNumber, setPhoneNumber] = useState("");
  const [selectedCountry, setSelectedCountry] = useState(null);
  const [deliveryMethod, setDeliveryMethod] = useState("whatsapp");
  const [checking, setChecking] = useState(true);
  const [sessions, setSessions] = useState(() => listSessions());
  const [showLogin, setShowLogin] = useState(() => !addAccount || listSessions().length === 0);
  const [showSavedSessions, setShowSavedSessions] = useState(false);
  const [blockedPhone, setBlockedPhone] = useState("");


  useEffect(() => {
    if (addAccount) {
      const timer = window.setTimeout(() => setChecking(false), 0);
      return () => window.clearTimeout(timer);
    }

    const token = getActiveToken();
    if (!token) {
      const timer = window.setTimeout(() => setChecking(false), 0);
      return () => window.clearTimeout(timer);
    }

    authConfig
      .me()
      .then((response) => {
        if (response?.user?.phone) {
          activateSession({
            phone: response.user.phone,
            token,
            name: response.user.name,
          });
        }
        navigate("/chat");
      })
      .catch((error) => {
        const activePhone = getActivePhone();
        if (
          [401, 403].includes(error.response?.status) &&
          activePhone
        ) {
          removeSession(activePhone);
          if (
            error.response?.status === 403 &&
            /bloquead/i.test(error.response?.data?.message || "")
          ) {
            setBlockedPhone(activePhone);
          }
        } else if ([401, 403].includes(error.response?.status)) {
          localStorage.removeItem("sw_token");
        }
        setSessions(listSessions());
        setChecking(false);
      });
  }, [navigate, addAccount]);

  const handleSwitchSession = (session) => {
    socket.disconnect();
    activateSession(session);
    navigate("/chat");
  };

  const handleRemoveSession = (session) => {
    const activePhone = getActivePhone();
    const isCurrent = session.phone === activePhone;
    const message = isCurrent
      ? "¿Cerrar esta sesión de Switchear en este dispositivo? WhatsApp permanecerá conectado."
      : `¿Quitar la sesión de ${session.phone} de este dispositivo?`;
    if (!window.confirm(message)) return;
    if (isCurrent) void unregisterDevicePushNotifications();
    removeSession(session.phone);
    if (isCurrent) socket.disconnect();
    const remainingSessions = listSessions();
    setSessions(remainingSessions);
    if (remainingSessions.length === 0) {
      setShowLogin(true);
      setShowSavedSessions(false);
    }
  };

  const handleReturnToSessions = () => {
    setStep(1);
    if (addAccount) {
      setShowLogin(false);
      return;
    }
    setShowLogin(false);
    setShowSavedSessions(true);
  };

  // Login → VerificarCodigo
  const handleOtpSent = ({ phoneNumber, selectedCountry, deliveryMethod: method }) => {
    setPhoneNumber(phoneNumber);
    setSelectedCountry(selectedCountry);
    setDeliveryMethod(method || "whatsapp");
    setStep(2);
  };

  // VerificarCodigo → Inicio
  const handleVerified = () => {
    navigate("/chat");
  };

  // steps 1 y 2 → layout centrado con tarjeta
  if (checking) {
    return (
      <div className="app-wrapper">
        <header className="branding">
          <div className="logo-wrapper">
            <svg
              className="logo-icon"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.5"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <path d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5z" />
              <path d="m16 9-4 4-4-4" />
            </svg>
          </div>
          <h1 className="app-title">
            Switchear <span>Client</span>
          </h1>
          <p className="app-subtitle">Verificando sesión...</p>
        </header>
        <div className="glass-card" style={{ display: "flex", justifyContent: "center", alignItems: "center", padding: "40px" }}>
          <div className="spinner" />
        </div>
      </div>
    );
  }

  return (
    <div className="app-wrapper">
      <header className="branding">
        <div className="logo-wrapper">
          <svg
            className="logo-icon"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <path d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5z" />
            <path d="m16 9-4 4-4-4" />
          </svg>
        </div>
        <h1 className="app-title">
          Switchear <span>Client</span>
        </h1>
        <p className="app-subtitle">Verificación por código</p>
      </header>

      <div className="glass-card">
        {blockedPhone ? (
          <BlockedAccountSupport
            phone={blockedPhone}
            onBack={() => setBlockedPhone("")}
          />
        ) : (
          <>
        {(addAccount || showSavedSessions) && sessions.length > 0 && !showLogin && (
          <div className="add-account-sessions">
            <div className="add-account-sessions-header">
              <div>
                <span className="add-account-sessions-eyebrow">Cuentas</span>
                <h2>Sesiones abiertas</h2>
                <p>Cambia de número o agrega una nueva cuenta.</p>
              </div>
              {getActiveToken() && (
                <button
                  type="button"
                  className="add-account-back-chat"
                  onClick={() => navigate("/chat")}
                >
                  Volver al chat
                </button>
              )}
            </div>

            <div className="add-account-session-list">
              {sessions.map((session) => {
                const isActive = session.phone === getActivePhone();
                return (
                  <div
                    className={`add-account-session ${isActive ? "current" : ""}`}
                    key={session.phone}
                  >
                    <div className="add-account-session-avatar">
                      {(session.name || session.phone).slice(-2).toUpperCase()}
                    </div>
                    <div className="add-account-session-info">
                      <strong>{session.name || session.phone}</strong>
                      {session.name && <span>{session.phone}</span>}
                      {isActive && <em>Sesión activa</em>}
                    </div>
                    <div className="add-account-session-actions">
                      {!isActive && (
                        <button
                          type="button"
                          className="add-account-session-switch"
                          onClick={() => handleSwitchSession(session)}
                        >
                          Entrar
                        </button>
                      )}
                      <button
                        type="button"
                        className="add-account-session-remove"
                        onClick={() => handleRemoveSession(session)}
                      >
                        Quitar
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="add-account-divider">
              <span>o</span>
            </div>

            <button
              type="button"
              className="add-account-new-btn"
              onClick={() => setShowLogin(true)}
            >
              <span aria-hidden="true">＋</span>
              Agregar nueva cuenta
            </button>
          </div>
        )}

        {sessions.length > 0 && showLogin && (
          <button
            type="button"
            className="add-account-back-btn"
            onClick={handleReturnToSessions}
          >
            ← Volver a sesiones
          </button>
        )}

        {((!addAccount && !showSavedSessions) || showLogin) && step === 1 && (
          <Login onSuccess={handleOtpSent} />
        )}

        {((!addAccount && !showSavedSessions) || showLogin) && step === 2 && (
          <VerificarCodigo
            phoneNumber={phoneNumber}
            selectedCountry={selectedCountry}
            deliveryMethod={deliveryMethod}
            onSuccess={handleVerified}
            onGoBack={() => setStep(1)}
          />
        )}
          </>
        )}
      </div>

      <footer className="footer-info">
        <span>
          Impulsado por Switchear Inc. &copy; 2026
        </span>
        {!isNativeApp && (
          <a className="apk-download-link" href="https://github.com/Devkaren0830/swintchear-front/releases/latest/download/switchear-debug.apk" download>
            Descargar aplicación Android
          </a>
        )}
      </footer>
    </div>
  );
}

export default AuthFlow;
