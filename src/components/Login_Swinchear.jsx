import React, { useState, useRef, useEffect } from "react";
import { countries, API_URL } from "../constants.js";
import authConfig from "../config/auth.js";


/**
 * Login — Paso 1
 * El usuario ingresa su número de WhatsApp y se le envía un OTP.
 *
 * Props:
 *   onSuccess({ phoneNumber, selectedCountry }) — se llama cuando el OTP fue enviado
 */
function Login({ onSuccess }) {
  const [phoneNumber, setPhoneNumber] = useState("");
  const [selectedCountry, setSelectedCountry] = useState(countries[0]);
  const [searchQuery, setSearchQuery] = useState("");
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState("");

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

    setIsLoading(true);
    setError("");

    authConfig
      .login(phoneNumber, selectedCountry.code)
      .then((data) => {
        setIsLoading(false);
        if (data.success) {
          onSuccess({ phoneNumber, selectedCountry });
        } else {
          setError(
            data.message || "Error al enviar el código de verificación.",
          );
        }
      })
      .catch(() => {
        setIsLoading(false);
        setError(
          "No se pudo conectar con el servidor. ¿Está encendido el Backend?",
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
          Ingresa tu número de WhatsApp para recibir un código de confirmación
          de 6 dígitos.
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
