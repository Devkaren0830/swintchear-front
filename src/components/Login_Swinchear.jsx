import React, { useState, useRef, useEffect } from "react";
import { countries, API_URL } from "../constants.js";
import authConfig from "../config/auth.js";

/* ── Métodos de envío del OTP ──────────────────────────────────── */
const DELIVERY_METHODS = [
  // {
  //   id: "whatsapp",
  //   label: "WhatsApp",
  //   icon: (
  //     <svg viewBox="0 0 24 24" width="22" height="22" fill="currentColor">
  //       <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413z" />
  //     </svg>
  //   ),
  //   color: "#25D366",
  //   bgColor: "rgba(37, 211, 102, 0.1)",
  //   borderColor: "rgba(37, 211, 102, 0.3)",
  // },
  // {
  //   id: "telegram",
  //   label: "Telegram",
  //   icon: (
  //     <svg viewBox="0 0 24 24" width="22" height="22" fill="currentColor">
  //       <path d="M11.944 0A12 12 0 000 12a12 12 0 0012 12 12 12 0 0012-12A12 12 0 0012 0a12 12 0 00-.056 0zm4.962 7.224c.1-.002.321.023.465.14a.506.506 0 01.171.325c.016.093.036.306.02.472-.18 1.898-.962 6.502-1.36 8.627-.168.9-.499 1.201-.82 1.23-.696.065-1.225-.46-1.9-.902-1.056-.693-1.653-1.124-2.678-1.8-1.185-.78-.417-1.21.258-1.91.177-.184 3.247-2.977 3.307-3.23.007-.032.014-.15-.056-.212s-.174-.041-.249-.024c-.106.024-1.793 1.14-5.061 3.345-.479.33-.913.49-1.302.48-.428-.008-1.252-.241-1.865-.44-.752-.245-1.349-.374-1.297-.789.027-.216.325-.437.893-.663 3.498-1.524 5.83-2.529 6.998-3.014 3.332-1.386 4.025-1.627 4.476-1.635z" />
  //     </svg>
  //   ),
  //   color: "#0088CC",
  //   bgColor: "rgba(0, 136, 204, 0.1)",
  //   borderColor: "rgba(0, 136, 204, 0.3)",
  // },
  {
    id: "email",
    label: "Correo",
    icon: (
      <svg
        viewBox="0 0 24 24"
        width="22"
        height="22"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <rect x="2" y="4" width="20" height="16" rx="2" />
        <path d="m22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7" />
      </svg>
    ),
    color: "#F59E0B",
    bgColor: "rgba(245, 158, 11, 0.1)",
    borderColor: "rgba(245, 158, 11, 0.3)",
  },
];

/**
 * Login — Paso 1
 * El usuario ingresa su número de WhatsApp, elige el canal de envío
 * (WhatsApp / Telegram / Correo) y se le envía un OTP.
 *
 * Props:
 *   onSuccess({ phoneNumber, selectedCountry, deliveryMethod }) — se llama cuando el OTP fue enviado
 */
function Login({ onSuccess }) {
  const [phoneNumber, setPhoneNumber] = useState("");
  const [selectedCountry, setSelectedCountry] = useState(countries[0]);
  const [searchQuery, setSearchQuery] = useState("");
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState("");
  const [deliveryMethod, setDeliveryMethod] = useState("whatsapp");
  const [email, setEmail] = useState("");

  const dropdownRef = useRef(null);
  const searchInputRef = useRef(null);

  // Cerrar dropdown al hacer click fuera
  useEffect(() => {
    function handleClickOutside(event) {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target)) {
        setDropdownOpen(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  // Focus en el buscador al abrir
  useEffect(() => {
    if (dropdownOpen && searchInputRef.current) {
      searchInputRef.current.focus();
    }
  }, [dropdownOpen]);

  const handlePhoneChange = (e) => {
    if (error) setError("");
    const clean = e.target.value.replace(/\D/g, "");
    if (clean.length <= selectedCountry.maxLength) setPhoneNumber(clean);
  };

  const handleCountrySelect = (country) => {
    if (error) setError("");
    setSelectedCountry(country);
    setPhoneNumber("");
    setDropdownOpen(false);
    setSearchQuery("");
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    if (phoneNumber.length < selectedCountry.maxLength - 2) return;

    // Validar email si el método es correo
    if (deliveryMethod === "email") {
      const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
      if (!email || !emailRegex.test(email)) {
        setError("Ingresa un correo electrónico válido");
        return;
      }
    }

    setIsLoading(true);
    setError("");

    authConfig
      .login(phoneNumber, selectedCountry.code, deliveryMethod, email)
      .then((data) => {
        setIsLoading(false);
        if (data.success) {
          onSuccess({ phoneNumber, selectedCountry, deliveryMethod });
        } else {
          setError(
            data.message || "Error al enviar el código de verificación.",
          );
        }
      })
      .catch((err) => {
        setIsLoading(false);
        const serverMsg = err.response?.data?.message;
        setError(
          serverMsg || "Error en el servidor. Intenta de nuevo más tarde.",
        );
      });
  };

  const filteredCountries = countries.filter(
    (c) =>
      c.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      c.code.includes(searchQuery),
  );

  return (
    <div className="slide slide-phone" style={{ opacity: 1, minWidth: "100%" }}>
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
        <h2 className="form-title">Registra tu número</h2>
        <p className="form-description">
          Ingresa tu número de WhatsApp y elige cómo recibir el código de
          verificación.
        </p>
      </div>

      <form onSubmit={handleSubmit}>
        <div className="phone-input-group">
          <span className="field-label">País / Código</span>

          {/* Selector de país */}
          <div className="country-selector" ref={dropdownRef}>
            <button
              type="button"
              className={`selected-country-btn ${dropdownOpen ? "active" : ""}`}
              onClick={() => setDropdownOpen(!dropdownOpen)}
            >
              <div className="country-btn-content">
                <span className="country-flag">{selectedCountry.flag}</span>
                <span className="country-name">{selectedCountry.name}</span>
                <span className="country-dial-code">
                  {selectedCountry.code}
                </span>
              </div>
              <svg
                className="chevron-icon"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.5"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <polyline points="6 9 12 15 18 9" />
              </svg>
            </button>

            {dropdownOpen && (
              <div className="dropdown-panel">
                <div className="dropdown-search-wrapper">
                  <svg
                    className="search-icon"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  >
                    <circle cx="11" cy="11" r="8" />
                    <line x1="21" y1="21" x2="16.65" y2="16.65" />
                  </svg>
                  <input
                    ref={searchInputRef}
                    type="text"
                    placeholder="Buscar país o código..."
                    className="dropdown-search"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                  />
                </div>
                <div className="dropdown-options">
                  {filteredCountries.length > 0 ? (
                    filteredCountries.map((c) => (
                      <button
                        key={c.name}
                        type="button"
                        className={`dropdown-option ${selectedCountry.name === c.name ? "selected" : ""}`}
                        onClick={() => handleCountrySelect(c)}
                      >
                        <div className="option-left">
                          <span className="country-flag">{c.flag}</span>
                          <span className="option-name">{c.name}</span>
                        </div>
                        <span className="option-code">{c.code}</span>
                      </button>
                    ))
                  ) : (
                    <div
                      style={{
                        padding: "16px",
                        color: "var(--text-muted)",
                        fontSize: "14px",
                        textAlign: "center",
                      }}
                    >
                      No se encontraron países
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>

          <span className="field-label">Número de WhatsApp</span>

          <div className="phone-field-wrapper">
            <span className="phone-input-prefix">{selectedCountry.code}</span>
            <input
              type="text"
              className="phone-input"
              style={{
                paddingLeft: `${selectedCountry.code.length * 10 + 26}px`,
              }}
              placeholder={selectedCountry.placeholder}
              value={phoneNumber}
              onChange={handlePhoneChange}
              required
            />
          </div>
        </div>

        {/* ── Selector de método de envío ──────────────────────────── */}
        <div className="delivery-method-section">
          <span className="field-label">Enviar código por</span>
          <div className="delivery-methods">
            {DELIVERY_METHODS.map((method) => (
              <button
                key={method.id}
                type="button"
                className={`delivery-method-btn ${deliveryMethod === method.id ? "active" : ""}`}
                style={{
                  "--method-color": method.color,
                  "--method-bg": method.bgColor,
                  "--method-border": method.borderColor,
                }}
                onClick={() => {
                  setDeliveryMethod(method.id);
                  if (error) setError("");
                }}
              >
                <span className="delivery-method-icon">{method.icon}</span>
                <span className="delivery-method-label">{method.label}</span>
                {deliveryMethod === method.id && (
                  <span className="delivery-method-check">
                    <svg
                      viewBox="0 0 24 24"
                      width="14"
                      height="14"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="3"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    >
                      <polyline points="20 6 9 17 4 12" />
                    </svg>
                  </span>
                )}
              </button>
            ))}
          </div>
        </div>

        {/* ── Campo de email (solo si selecciona correo) ─────────── */}
        {deliveryMethod === "email" && (
          <div className="email-field-section">
            <span className="field-label">Correo Electrónico</span>
            <div className="email-field-wrapper">
              <span className="email-icon">
                <svg
                  viewBox="0 0 24 24"
                  width="18"
                  height="18"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <rect x="2" y="4" width="20" height="16" rx="2" />
                  <path d="m22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7" />
                </svg>
              </span>
              <input
                type="email"
                className="email-input"
                placeholder="ejemplo@correo.com"
                value={email}
                onChange={(e) => {
                  setEmail(e.target.value);
                  if (error) setError("");
                }}
                required
              />
            </div>
          </div>
        )}

        <button
          type="submit"
          className="confirm-btn"
          disabled={
            isLoading || phoneNumber.length < selectedCountry.maxLength - 2
          }
        >
          {isLoading ? (
            <>
              <div className="spinner" />
              <span>Enviando código...</span>
            </>
          ) : (
            <>
              <span>Confirmar Número</span>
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
                <line x1="5" y1="12" x2="19" y2="12" />
                <polyline points="12 5 19 12 12 19" />
              </svg>
            </>
          )}
        </button>
      </form>
    </div>
  );
}

export default Login;
