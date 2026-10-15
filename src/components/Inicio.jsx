import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { AlertCircle, MessageCircle, RotateCcw } from "lucide-react";
import Header from "./Header.jsx";
import "./SessionError.css";
import authConfig from "../config/auth.js";
import instance from "../config/axios.js";
import { socket } from "../services/socket.js";
import { requestAppLockOnSessionExit } from "../services/localSecurity.js";
import NotificationPermissionScreen from "./NotificationPermissionScreen.jsx";
import {
  getDevicePushPermission,
  registerDevicePushNotifications,
  requestDevicePushNotifications,
  unregisterDevicePushNotifications,
} from "../services/pushNotifications.js";
import {
  activateSession,
  clearLegacyToken,
  getActivePhone,
  getActiveToken,
  removeSession,
} from "../services/sessionStore.js";

function Inicio() {
  const [phone, setPhone] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [sessionVersion, setSessionVersion] = useState(0);
  const [showPushPermissionScreen, setShowPushPermissionScreen] = useState(false);
  const [requestingPushPermission, setRequestingPushPermission] = useState(false);
  const [pushPermissionDenied, setPushPermissionDenied] = useState(false);
  const [pushPermissionError, setPushPermissionError] = useState("");
  const navigate = useNavigate();

  useEffect(() => {
    const token = getActiveToken();
    if (!token) {
      navigate("/");
      return;
    }
    // El socket autentica su identidad durante el handshake. Al cambiar de
    // cuenta se renueva ese handshake, sin tocar la conexión de WhatsApp.
    socket.disconnect();
    let cancelled = false;

    authConfig
      .me()
      .then(async (res) => {
        if (cancelled) return;
        const userPhone = res?.user?.phone;
        if (!userPhone) {
          throw new Error("La sesión no contiene un número de usuario válido");
        }
        activateSession({
          phone: userPhone,
          token,
          name: res?.user?.name,
        });
        setPhone(userPhone);
        instance
          .post("/me/whatsapp/auto-connect")
          .then((connectionResponse) => {
            if (!connectionResponse.data?.success) {
              console.error(
                "No se pudo iniciar la conexión automática de WhatsApp:",
                connectionResponse.data?.message || connectionResponse.data?.error,
              );
            }
          })
          .catch((connectionError) => {
            console.error(
              "No se pudo iniciar la conexión automática de WhatsApp:",
              connectionError.response?.data?.message || connectionError,
            );
          });
        try {
          const permission = await getDevicePushPermission();
          if (cancelled) return;
          if (permission === "granted") {
            await registerDevicePushNotifications();
          } else if (permission !== "unsupported") {
            setShowPushPermissionScreen(true);
          }
        } catch (pushError) {
          if (cancelled) return;
          console.error(
            "No se pudo verificar el permiso de notificaciones push:",
            pushError,
          );
          setPushPermissionError(
            "No se pudo comprobar el permiso. Puedes intentarlo nuevamente.",
          );
          setShowPushPermissionScreen(true);
        }
      })
      .catch((requestError) => {
        if (cancelled) return;
        console.error("No se pudo cargar la sesión del chat:", requestError);
        if (requestError.response?.status === 401) {
          const activePhone = getActivePhone();
          if (activePhone) removeSession(activePhone);
          else clearLegacyToken();
        }
        setError("No se pudo validar tu sesión. Vuelve a iniciar sesión.");
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [navigate, sessionVersion]);

  const handleLogout = (session = { phone }) => {
    if (session.phone === phone) {
      void unregisterDevicePushNotifications();
    }
    removeSession(session.phone);
    if (session.phone !== phone) return;
    socket.disconnect();
    navigate("/?addAccount=1");
  };

  const handleSwitchSession = (session) => {
    socket.disconnect();
    activateSession(session);
    requestAppLockOnSessionExit(session.phone);
    setPhone("");
    setLoading(true);
    setError("");
    setSessionVersion((version) => version + 1);
  };

  const handleAddSession = () => {
    navigate("/?addAccount=1");
  };

  const handleAllowPushNotifications = async () => {
    setRequestingPushPermission(true);
    setPushPermissionError("");
    try {
      const granted = await requestDevicePushNotifications();
      if (granted) {
        setShowPushPermissionScreen(false);
        setPushPermissionDenied(false);
        return;
      }
      setPushPermissionDenied(true);
    } catch (pushError) {
      console.error(
        "No se pudo solicitar el permiso de notificaciones push:",
        pushError,
      );
      setPushPermissionError(
        "No se pudo solicitar el permiso. Revisa la configuración de notificaciones de Android.",
      );
    } finally {
      setRequestingPushPermission(false);
    }
  };

  const handleSkipPushNotifications = () => {
    setShowPushPermissionScreen(false);
    setPushPermissionDenied(false);
    setPushPermissionError("");
  };

  if (loading) {
    return (
      <main className="app-wrapper">
        <div className="glass-card" style={{ padding: "40px", textAlign: "center" }}>
          <div className="spinner" />
          <p> Cargando tu chat...</p>
        </div>
      </main>
    );
  }

  if (error || !phone) {
    return (
      <main className="session-error-screen">
        <section className="session-error-card" aria-labelledby="session-error-title">
          <div className="session-error-brand">
            <span className="session-error-logo">
              <MessageCircle aria-hidden="true" />
            </span>
            <span>Switchear</span>
          </div>

          <div className="session-error-icon" aria-hidden="true">
            <AlertCircle />
          </div>

          <p className="session-error-eyebrow">No pudimos conectar</p>
          <h1 id="session-error-title">No se pudo cargar el chat</h1>
          <p className="session-error-description">
            {error || "La sesión no está disponible."}
          </p>

          <button
            className="session-error-button"
            type="button"
            onClick={() => navigate("/")}
          >
            <RotateCcw aria-hidden="true" />
            Volver a iniciar sesión
          </button>
          <p className="session-error-hint">
            Tu cuenta y tus conversaciones siguen guardadas.
          </p>
        </section>
      </main>
    );
  }

  if (showPushPermissionScreen) {
    return (
      <NotificationPermissionScreen
        onAllow={handleAllowPushNotifications}
        onSkip={handleSkipPushNotifications}
        requesting={requestingPushPermission}
        denied={pushPermissionDenied}
        error={pushPermissionError}
      />
    );
  }

  return (
    <Header
      phone={phone}
      onLogout={handleLogout}
      onSwitchSession={handleSwitchSession}
      onAddSession={handleAddSession}
    />
  );
}

export default Inicio;
