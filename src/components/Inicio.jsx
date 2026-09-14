import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import Header from "./Header.jsx";
import authConfig from "../config/auth.js";
import { socket } from "../services/socket.js";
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
    setLoading(true);
    setError("");

    authConfig
      .me()
      .then((res) => {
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
      })
      .catch((requestError) => {
        if (cancelled) return;
        console.error("No se pudo cargar la sesión del chat:", requestError);
        const activePhone = getActivePhone();
        if (activePhone) removeSession(activePhone);
        else clearLegacyToken();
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
    removeSession(session.phone);
    if (session.phone !== phone) return;
    socket.disconnect();
    navigate("/");
  };

  const handleSwitchSession = (session) => {
    activateSession(session);
    setPhone("");
    setLoading(true);
    setSessionVersion((version) => version + 1);
  };

  const handleAddSession = () => {
    navigate("/?addAccount=1");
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
      <main className="app-wrapper">
        <div className="glass-card" style={{ padding: "40px", textAlign: "center" }}>
          <h2>No se pudo cargar el chat</h2>
          <p>{error || "La sesión no está disponible."}</p>
          <button type="button" onClick={() => navigate("/")}>
            Volver a iniciar sesión
          </button>
        </div>
      </main>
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
