import React, { useState, useRef, useEffect } from "react";
import { API_URL } from "../constants.js";
import authConfig from "../config/auth.js";

/**
 * VerificarCodigo — Paso 2
 * El usuario ingresa el OTP de 6 dígitos recibido por WhatsApp.
 *
 * Props:
 *   phoneNumber      {string}  — número sin código de país
 *   selectedCountry  {object}  — { code, name, flag, ... }
 *   onSuccess(token) {fn}      — se llama con el JWT cuando la verificación es correcta
 *   onGoBack()       {fn}      — regresa al paso 1
 */
function VerificarCodigo({
  phoneNumber,
  selectedCountry,
  onSuccess,
  onGoBack,
}) {
  const [otp, setOtp] = useState(["", "", "", "", "", ""]);
  const [timer, setTimer] = useState(59);
  const [canResend, setCanResend] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState("");

  const otpRefs = useRef([]);

  // Auto-focus primer input al montar
  useEffect(() => {
    setTimeout(() => {
      if (otpRefs.current[0]) otpRefs.current[0].focus();
    }, 100);
  }, []);

  // Cuenta regresiva para reenvío
  useEffect(() => {
    if (timer <= 0) {
      setCanResend(true);
      return;
    }
    const interval = setInterval(() => setTimer((p) => p - 1), 1000);
    return () => clearInterval(interval);
  }, [timer]);

  // ── Verificar el código ──────────────────────────────────────────
  const verify = (codeToVerify) => {
    setIsLoading(true);
    setError("");

    authConfig
      .verifyOTP(phoneNumber, selectedCountry.code, codeToVerify)
      .then((data) => {
        setIsLoading(false);
        if (data && data.success) {
          localStorage.setItem("sw_token", data.token);
          onSuccess(data.token);
        } else {
          setError(data?.message || "Código incorrecto.");
          setOtp(["", "", "", "", "", ""]);
          setTimeout(() => {
            if (otpRefs.current[0]) otpRefs.current[0].focus();
          }, 100);
        }
      })
      .catch((err) => {
        setIsLoading(false);
        setError(err.response?.data?.message || "Error de red al verificar el código.");
      });
  };

  // ── Handlers ────────────────────────────────────────────────────
  const handleChange = (index, value) => {
    if (error) setError("");
    const clean = value.replace(/\D/g, "");
    if (!clean) return;

    const next = [...otp];
    next[index] = clean.slice(-1);
    setOtp(next);

    if (index < 5) otpRefs.current[index + 1].focus();

    const full = next.join("");
    if (full.length === 6) verify(full);
  };

  const handleKeyDown = (index, e) => {
    if (error) setError("");
    if (e.key === "Backspace") {
      const next = [...otp];
      next[index] = "";
      setOtp(next);
      if (index > 0) otpRefs.current[index - 1].focus();
    }
  };

  const handlePaste = (e) => {
    if (error) setError("");
    e.preventDefault();
    const pasted = e.clipboardData
      .getData("text")
      .replace(/\D/g, "")
      .slice(0, 6);
    if (pasted.length === 6) {
      setOtp(pasted.split(""));
      verify(pasted);
    }
  };

  const handleResend = () => {
    if (!canResend) return;
    setTimer(59);
    setCanResend(false);
    setOtp(["", "", "", "", "", ""]);
    setError("");
    if (otpRefs.current[0]) otpRefs.current[0].focus();

    fetch(`${API_URL}/send-otp`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ countryCode: selectedCountry.code, phoneNumber }),
    })
      .then(async (res) => {
        const data = await res.json();
        if (!res.ok || !data.success)
          setError(data.message || "Error al reenviar.");
      })
      .catch(() => setError("Error de red al reenviar el código."));
  };

  return (
    <div className="slide slide-otp" style={{ opacity: 1, minWidth: "100%" }}>
      {error && (
        <div className="error-banner">
          <svg
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <circle cx="12" cy="12" r="10" />
            <line x1="12" y1="8" x2="12" y2="12" />
            <line x1="12" y1="16" x2="12.01" y2="16" />
          </svg>
          <span>{error}</span>
        </div>
      )}

      <div className="form-header">
        <h2 className="form-title">Verifica tu cuenta</h2>
        <p className="form-description">
          Te hemos enviado un código de 6 dígitos a tu WhatsApp.
        </p>
        <div className="phone-display-badge">
          <span>
            {selectedCountry.code} {phoneNumber}
          </span>
          <button type="button" className="edit-btn" onClick={onGoBack}>
            Editar
          </button>
        </div>
      </div>

      <div className="otp-fields-group">
        {otp.map((digit, idx) => (
          <input
            key={idx}
            ref={(el) => (otpRefs.current[idx] = el)}
            type="text"
            maxLength="1"
            pattern="[0-9]*"
            inputMode="numeric"
            className="otp-box"
            placeholder="-"
            value={digit}
            onChange={(e) => handleChange(idx, e.target.value)}
            onKeyDown={(e) => handleKeyDown(idx, e)}
            onPaste={handlePaste}
            disabled={isLoading}
          />
        ))}
      </div>

      <button
        type="button"
        className="confirm-btn"
        disabled={isLoading || otp.join("").length < 6}
        onClick={() => verify(otp.join(""))}
        style={{ marginBottom: "20px" }}
      >
        {isLoading ? (
          <>
            <div className="spinner" />
            <span>Verificando...</span>
          </>
        ) : (
          <>
            <span>Confirmar Código</span>
            <svg
              viewBox="0 0 24 24"
              width="18"
              height="18"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.5"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <polyline points="20 6 9 17 4 12" />
            </svg>
          </>
        )}
      </button>

      {/* Timer / Reenviar */}
      <div className="timer-section">
        <svg
          viewBox="0 0 24 24"
          width="16"
          height="16"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <circle cx="12" cy="12" r="10" />
          <polyline points="12 6 12 12 16 14" />
        </svg>
        {canResend ? (
          <span>
            ¿No recibiste el código?{" "}
            <button onClick={handleResend} className="resend-btn">
              Reenviar Código
            </button>
          </span>
        ) : (
          <span>
            Reenviar código en <strong>{timer}s</strong>
          </span>
        )}
      </div>
    </div>
  );
}

export default VerificarCodigo;
