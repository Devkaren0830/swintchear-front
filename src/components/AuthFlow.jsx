import React, { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import "../App.css";
import Login from "./Login_Swinchear.jsx";
import VerificarCodigo from "./VerificarCodigo.jsx";
import authConfig from "../config/auth.js";
import AdminPanel from "./AdminPanel.jsx";

function AuthFlow() {
  const navigate = useNavigate();
  const [step, setStep] = useState(1);
  const [phoneNumber, setPhoneNumber] = useState("");
  const [selectedCountry, setSelectedCountry] = useState(null);
  const [deliveryMethod, setDeliveryMethod] = useState("email");
  const [showAdminPanel, setShowAdminPanel] = useState(false);
  const [checking, setChecking] = useState(true);

  // Al montar: comprobar si ya hay sesión activa
  useEffect(() => {
    const token = localStorage.getItem("sw_token");
    if (!token) {
      setChecking(false);
      return;
    }

    authConfig
      .me()
      .then(() => {
        navigate("/chat");
      })
      .catch(() => {
        localStorage.removeItem("sw_token");
        setChecking(false);
      });
  }, [navigate]);

  // Login → VerificarCodigo
  const handleOtpSent = ({ phoneNumber, selectedCountry, deliveryMethod: method }) => {
    setPhoneNumber(phoneNumber);
    setSelectedCountry(selectedCountry);
    setDeliveryMethod(method || "email");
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
        {step === 1 && <Login onSuccess={handleOtpSent} />}

        {step === 2 && (
          <VerificarCodigo
            phoneNumber={phoneNumber}
            selectedCountry={selectedCountry}
            deliveryMethod={deliveryMethod}
            onSuccess={handleVerified}
            onGoBack={() => setStep(1)}
          />
        )}
      </div>

      <footer className="footer-info">
        <span>
          Impulsado por{" "}
          <a href="#" onClick={(e) => { e.preventDefault(); setShowAdminPanel(true); }}>
            Switchear Inc.
          </a>{" "}
          &copy; 2026
        </span>
        <div style={{ marginTop: "10px" }}>
          <a href="#" onClick={(e) => { e.preventDefault(); setShowAdminPanel(true); }} style={{ color: "var(--text-muted)", fontSize: "11px", textDecoration: "underline" }}>
            Acceso Administrador
          </a>
        </div>
      </footer>

      {/* Admin Panel Modal */}
      <AdminPanel
        isOpen={showAdminPanel}
        onClose={() => setShowAdminPanel(false)}
      />
    </div>
  );
}

export default AuthFlow;
