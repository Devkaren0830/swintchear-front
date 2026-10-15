import { useState, useRef, useEffect } from "react";
import { API_URL } from "../constants.js";
import authConfig from "../config/auth.js";
import { activateSession } from "../services/sessionStore.js";
import BlockedAccountSupport from "./BlockedAccountSupport.jsx";

/**
 * VerificarCodigo — Paso 2
 * El usuario ingresa el OTP de 6 dígitos recibido por WhatsApp.
 *
 * Props:
 *   phoneNumber      {string}  — número sin código de país
 *   selectedCountry  {object}  — { code, name, flag, ... }
 *   deliveryMethod   {string}  — "whatsapp"
 *   onSuccess(token) {fn}      — se llama con el JWT cuando la verificación es correcta
 *   onGoBack()       {fn}      — regresa al paso 1
 */

const DELIVERY_INFO = {
  whatsapp: {
    label: "WhatsApp",
    icon: (
      <svg viewBox="0 0 24 24" width="16" height="16" fill="currentColor">
        <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413z" />
      </svg>
    ),
    color: "#25D366",
  },
  telegram: {
    label: "Telegram",
    icon: (
      <svg viewBox="0 0 24 24" width="16" height="16" fill="currentColor">
        <path d="M11.944 0A12 12 0 000 12a12 12 0 0012 12 12 12 0 0012-12A12 12 0 0012 0a12 12 0 00-.056 0zm4.962 7.224c.1-.002.321.023.465.14a.506.506 0 01.171.325c.016.093.036.306.02.472-.18 1.898-.962 6.502-1.36 8.627-.168.9-.499 1.201-.82 1.23-.696.065-1.225-.46-1.9-.902-1.056-.693-1.653-1.124-2.678-1.8-1.185-.78-.417-1.21.258-1.91.177-.184 3.247-2.977 3.307-3.23.007-.032.014-.15-.056-.212s-.174-.041-.249-.024c-.106.024-1.793 1.14-5.061 3.345-.479.33-.913.49-1.302.48-.428-.008-1.252-.241-1.865-.44-.752-.245-1.349-.374-1.297-.789.027-.216.325-.437.893-.663 3.498-1.524 5.83-2.529 6.998-3.014 3.332-1.386 4.025-1.627 4.476-1.635z" />
      </svg>
    ),
    color: "#0088CC",
  },
};

function VerificarCodigo({
  phoneNumber,
  selectedCountry,
  deliveryMethod = "whatsapp",
  onSuccess,
  onGoBack,
}) {
  const deliveryInfo = DELIVERY_INFO[deliveryMethod] || DELIVERY_INFO.whatsapp;
  const [otp, setOtp] = useState(["", "", "", "", "", ""]);
  const [timer, setTimer] = useState(59);
  const canResend = timer <= 0;
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState("");
  const [supportMode, setSupportMode] = useState(false);

  const otpRefs = useRef([]);

  // Auto-focus primer input al montar
  useEffect(() => {
    setTimeout(() => {
      if (otpRefs.current[0]) otpRefs.current[0].focus();
    }, 100);
  }, []);

  // Cuenta regresiva para reenvío
  useEffect(() => {
    if (timer <= 0) return undefined;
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
          activateSession({
            phone: `${selectedCountry.code}${phoneNumber}`,
            token: data.token,
          });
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
        const message =
          err.response?.data?.message || "Error de red al verificar el código.";
        setError(message);
        if (err.response?.status === 403 && /bloquead/i.test(message)) {
          setSupportMode(true);
        }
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
    setOtp(["", "", "", "", "", ""]);
    setError("");
    if (otpRefs.current[0]) otpRefs.current[0].focus();

    fetch(`${API_URL}/send-otp`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        countryCode: selectedCountry.code,
        phoneNumber,
        deliveryMethod,
      }),
    })
      .then(async (res) => {
        const data = await res.json();
        if (!res.ok || !data.success)
          setError(data.message || "Error al reenviar.");
      })
      .catch(() => setError("Error de red al reenviar el código."));
  };

  if (supportMode) {
    return (
      <BlockedAccountSupport
        phone={`${selectedCountry.code}${phoneNumber}`}
        onBack={() => setSupportMode(false)}
      />
    );
  }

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
      {error && /bloquead/i.test(error) && (
        <button
          type="button"
          className="blocked-account-support-link"
          onClick={() => setSupportMode(true)}
        >
          Contactar a soporte
        </button>
      )}

      <div className="form-header">
        <h2 className="form-title">Verifica tu cuenta</h2>
        <p className="form-description">
          Te hemos enviado un código de 6 dígitos a tu {deliveryInfo.label}.
        </p>
        <div className="phone-display-badge">
          <span>
            {selectedCountry.code} {phoneNumber}
          </span>
          <button type="button" className="edit-btn" onClick={onGoBack}>
            Editar
          </button>
        </div>
        <div
          className="delivery-badge"
          style={{
            display: "inline-flex",
            alignItems: "center",
            gap: "6px",
            background: `${deliveryInfo.color}15`,
            border: `1px solid ${deliveryInfo.color}40`,
            padding: "5px 12px",
            borderRadius: "20px",
            fontSize: "13px",
            color: deliveryInfo.color,
            fontWeight: 600,
            marginTop: "8px",
          }}
        >
          {deliveryInfo.icon}
          <span>Enviado por {deliveryInfo.label}</span>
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
