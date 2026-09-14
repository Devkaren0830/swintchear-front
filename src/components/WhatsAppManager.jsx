import { useState, useEffect } from "react";
import instance from "../config/axios.js";
import "./WhatsAppManager.css";

function WhatsAppManager({ isOpen, onClose, inline, adminToken = null }) {
  const [status, setStatus] = useState("loading"); // loading, connected, disconnected, waiting_qr
  const [qrCode, setQrCode] = useState(null);
  const [error, setError] = useState("");

  const fetchStatus = async () => {
    try {
      setError("");
      const res = adminToken
        ? await instance.get("/whatsapp-qr", {
            headers: { Authorization: adminToken },
          })
        : await instance.get("/me/whatsapp/status");
      setStatus(res.data.status || "disconnected");
      setQrCode(res.data.qr || null);
    } catch (err) {
      console.error("Error fetching WhatsApp status:", err);
      const responseData = err?.response?.data;
      if (responseData?.status === "phone_mismatch") {
        setStatus("phone_mismatch");
        setQrCode(null);
        setError(
          responseData.error ||
            "El número vinculado por QR no coincide con el teléfono de tu cuenta.",
        );
      } else if (err?.response?.status === 401) {
        setError("Tu sesión expiró. Inicia sesión de nuevo.");
      } else if (responseData?.error || responseData?.message) {
        setError(responseData.error || responseData.message);
      } else {
        setError("Error al obtener el estado de WhatsApp.");
      }
    }
  };

  useEffect(() => {
    if (isOpen) {
      const initialFetch = setTimeout(fetchStatus, 0);
      // Poll status every 5 seconds if not connected
      const interval = setInterval(() => {
        fetchStatus();
      }, 5000);
      return () => {
        clearTimeout(initialFetch);
        clearInterval(interval);
      };
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen]);

  const handleLogout = async () => {
    try {
      setStatus("loading");
      if (adminToken) {
        await instance.post(
          "/whatsapp-logout",
          {},
          { headers: { Authorization: adminToken } },
        );
      } else {
        await instance.post("/me/whatsapp/logout");
      }
      setTimeout(fetchStatus, 2000);
    } catch (err) {
      console.error("Error logging out WhatsApp:", err);
      setError("Error al cerrar sesión de WhatsApp.");
      setStatus("connected");
    }
  };

  if (!isOpen) return null;

  const content = (
    <div className={`sw-modal ${inline ? "inline-modal" : ""}`} onClick={(e) => e.stopPropagation()}>
      {!inline && (
        <div className="sw-modal-header">
          <h2>Gestión de WhatsApp</h2>
          <button className="sw-modal-close" onClick={onClose}>×</button>
        </div>
      )}
        
        <div className="whatsapp-manager-body">
          {error && <div className="sw-modal-error">{error}</div>}

          {status === "loading" && (
            <div className="whatsapp-loading">
              <div className="sw-spinner" />
              <p>Cargando estado...</p>
            </div>
          )}

          {status === "connected" && (
            <div className="whatsapp-connected">
              <div className="whatsapp-status-icon success">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"></path>
                  <polyline points="22 4 12 14.01 9 11.01"></polyline>
                </svg>
              </div>
              <h3>¡WhatsApp Conectado!</h3>
              <p>Tu cuenta está vinculada y lista para enviar mensajes.</p>
              <button className="sw-btn sw-btn-danger" onClick={handleLogout}>
                Cerrar Sesión de WhatsApp
              </button>
            </div>
          )}

          {status === "waiting_qr" && qrCode && (
            <div className="whatsapp-qr-section">
              <h3>Escanea el código QR</h3>
              <p>
                Importante: vincula el WhatsApp del mismo número de teléfono
                que usas en tu cuenta de Switchear.
              </p>
              <p>1. Abre WhatsApp en tu teléfono.</p>
              <p>2. Toca Menú o Configuración y selecciona Dispositivos vinculados.</p>
              <p>3. Apunta tu teléfono a esta pantalla para capturar el código.</p>
              <div className="qr-container">
                <img src={qrCode} alt="WhatsApp QR Code" />
              </div>
              <div style={{ marginTop: "1rem" }}>
                <button className="sw-btn sw-btn-danger" onClick={handleLogout}>
                  Reiniciar Conexión
                </button>
              </div>
            </div>
          )}

          {status === "phone_mismatch" && (
            <div className="whatsapp-disconnected">
              <div className="whatsapp-status-icon warning">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"></path>
                  <line x1="12" y1="9" x2="12" y2="13"></line>
                  <line x1="12" y1="17" x2="12.01" y2="17"></line>
                </svg>
              </div>
              <h3>Número de WhatsApp no válido</h3>
              <p>
                El QR se vinculó a un número distinto al teléfono autenticado.
                Las credenciales fueron eliminadas por seguridad. Escanea un
                nuevo QR con el número correcto.
              </p>
              <button className="sw-btn sw-btn-danger" onClick={handleLogout}>
                Intentar de nuevo
              </button>
            </div>
          )}

          {status === "disconnected" && (
            <div className="whatsapp-disconnected">
              <div className="whatsapp-status-icon warning">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"></path>
                  <line x1="12" y1="9" x2="12" y2="13"></line>
                  <line x1="12" y1="17" x2="12.01" y2="17"></line>
                </svg>
              </div>
              <h3>WhatsApp Desconectado</h3>
              <p>Esperando a que el servicio se reinicie para mostrar un nuevo QR...</p>
              <div style={{ marginTop: "1rem" }}>
                <button className="sw-btn sw-btn-danger" onClick={handleLogout}>
                  Forzar Reinicio de Sesión
                </button>
              </div>
            </div>
          )}

          {status === "reconnecting" && (
            <div className="whatsapp-disconnected">
              <div className="whatsapp-status-icon warning">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M12 2v4" />
                  <path d="M12 18v4" />
                  <path d="m4.93 4.93 2.83 2.83" />
                  <path d="m16.24 16.24 2.83 2.83" />
                  <path d="M2 12h4" />
                  <path d="M18 12h4" />
                  <path d="m4.93 19.07 2.83-2.83" />
                  <path d="m16.24 7.76 2.83-2.83" />
                </svg>
              </div>
              <h3>WhatsApp reconectando</h3>
              <p>La sesión perdió conexión. El servidor está intentando recuperarla.</p>
              <div style={{ marginTop: "1rem" }}>
                <button className="sw-btn sw-btn-danger" onClick={handleLogout}>
                  Reiniciar Conexión
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
  );

  if (inline) {
    return content;
  }

  return (
    <div className="sw-modal-overlay" onClick={onClose}>
      {content}
    </div>
  );
}

export default WhatsAppManager;
