import React, { useRef } from "react";
import { countries } from "../../constants.js";

export default function NewConversationModal({
  isOpen,
  newPhone,
  newCountry,
  newContactName,
  modalError,
  checkingContact,
  countryDropdownOpen,
  onPhoneChange,
  onCountryChange,
  onContactNameChange,
  onSubmit,
  onClose,
  onToggleCountryDropdown,
}) {
  const modalCountryDropdownRef = useRef(null);

  if (!isOpen) return null;

  return (
    <div className="sw-modal-overlay">
      <div className="sw-modal">
        <div className="sw-modal-header">
          <h3 className="sw-modal-title">Nueva Conversación</h3>
          <button className="sw-modal-close-btn" type="button" onClick={onClose}>
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" width="18" height="18">
              <line x1="18" y1="6" x2="6" y2="18" />
              <line x1="6" y1="6" x2="18" y2="18" />
            </svg>
          </button>
        </div>

        <form onSubmit={onSubmit}>
          <div className="sw-modal-body">
            <span className="sw-modal-label">País / Código</span>
            <div className="country-selector sw-modal-country" ref={modalCountryDropdownRef} style={{ position: "relative" }}>
              <button
                type="button"
                className={`selected-country-btn ${countryDropdownOpen ? "active" : ""}`}
                onClick={onToggleCountryDropdown}
                style={{ width: "100%", justifyContent: "space-between" }}
              >
                <div className="country-btn-content">
                  <span className="country-flag">{newCountry.flag}</span>
                  <span className="country-name">{newCountry.name}</span>
                  <span className="country-dial-code">{newCountry.code}</span>
                </div>
                <svg className="chevron-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                  <polyline points="6 9 12 15 18 9" />
                </svg>
              </button>

              {countryDropdownOpen && (
                <div className="dropdown-panel" style={{ width: "100%", position: "absolute", top: "100%", left: 0, zIndex: 1100 }}>
                  <div className="dropdown-options" style={{ maxHeight: "180px" }}>
                    {countries.map((c) => (
                      <button
                        key={c.name}
                        type="button"
                        className={`dropdown-option ${newCountry.name === c.name ? "selected" : ""}`}
                        onClick={() => onCountryChange(c)}
                      >
                        <div className="option-left">
                          <span className="country-flag">{c.flag}</span>
                          <span className="option-name">{c.name}</span>
                        </div>
                        <span className="option-code">{c.code}</span>
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>

            <span className="sw-modal-label">Número de WhatsApp</span>
            <div className="sw-modal-input-group">
              <div className="sw-modal-input-wrapper">
                <span className="sw-modal-input-prefix">{newCountry.code}</span>
                <input
                  type="text"
                  className="sw-modal-input"
                  placeholder={newCountry.placeholder}
                  value={newPhone}
                  onChange={(e) => onPhoneChange(e.target.value)}
                  required
                  autoFocus
                />
              </div>
            </div>

            <span className="sw-modal-label">Nombre del Contacto (Opcional)</span>
            <div className="sw-modal-input-group">
              <div className="sw-modal-input-wrapper">
                <input
                  type="text"
                  className="sw-modal-input"
                  placeholder="Ej. Juan Pérez"
                  value={newContactName}
                  onChange={(e) => onContactNameChange(e.target.value)}
                />
              </div>
            </div>

            {modalError && (
              <div className="sw-modal-error">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                  <circle cx="12" cy="12" r="10" />
                  <line x1="12" y1="8" x2="12" y2="12" />
                  <line x1="12" y1="16" x2="12.01" y2="16" />
                </svg>
                <span>{modalError}</span>
              </div>
            )}
          </div>

          <div className="sw-modal-footer" style={{ marginTop: "20px" }}>
            <button type="button" className="sw-btn sw-btn-secondary" onClick={onClose} disabled={checkingContact}>
              Cancelar
            </button>
            <button type="submit" className="sw-btn sw-btn-primary" disabled={checkingContact || newPhone.length < newCountry.maxLength - 2}>
              {checkingContact ? (
                <>
                  <div className="spinner" />
                  <span>Buscando...</span>
                </>
              ) : (
                <span>Iniciar Chat</span>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
