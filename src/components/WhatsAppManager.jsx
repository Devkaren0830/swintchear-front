import React, { useState, useEffect } from "react";
import instance from "../config/axios.js";
import "./WhatsAppManager.css";

function WhatsAppManager({ isOpen, onClose }) {
  const [status, setStatus] = useState("loading"); // loading, connected, disconnected, waiting_qr
  const [qrCode, setQrCode] = useState(null);
  const [error, setError] = useState("");

  useEffect(() => {
    if (isOpen) {
      fetchStatus();
      // Poll status every 5 seconds if not connected
      const interval = setInterval(() => {
        fetchStatus();
      }, 5000);
      return () => clearInterval(interval);
    }
  }, [isOpen]);

  const fetchStatus = async () => {
    try {
      const res = await instance.get("/whatsapp-qr");
      setStatus(res.data.status || "disconnected");
      setQrCode(res.data.qr || null);
    } catch (err) {
      console.error("Error fetching WhatsApp status:", err);
      setError("Error al obtener el estado de WhatsApp.");
    }
  };

  const handleLogout = async () => {
    try {
      setStatus("loading");
      await instance.post("/whatsapp-logout");
      setTimeout(fetchStatus, 2000);
    } catch (err) {
      console.error("Error logging out WhatsApp:", err);
      setError("Error al cerrar sesión de WhatsApp.");
      setStatus("connected");
    }
  };

  if (!isOpen) return null;

  return (
    <div className="sw-modal-overlay" onClick={onClose}>
      <div className="sw-modal" onClick={(e) => e.stopPropagation()}>
        <div className="sw-modal-header">
          <h2>Gestión de WhatsApp</h2>
          <button className="sw-modal-close" onClick={onClose}>×</button>
        </div>
        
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
              <p>1. Abre WhatsApp en tu teléfono.</p>
              <p>2. Toca Menú o Configuración y selecciona Dispositivos vinculados.</p>
              <p>3. Apunta tu teléfono a esta pantalla para capturar el código.</p>
              <div className="qr-container">
                <img src={qrCode} alt="WhatsApp QR Code" />
              </div>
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
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

export default WhatsAppManager;
