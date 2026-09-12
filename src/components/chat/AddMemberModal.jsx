import { useState } from "react";
import { countries } from "../../constants.js";
import axiosInstance from "../../config/axios.js";
import { socket } from "../../services/socket.js";

export default function AddMemberModal({ isOpen, groupId, existingMembers, onClose, onMemberAdded }) {
  const [phone, setPhone] = useState("");
  const [selectedCountry, setSelectedCountry] = useState(countries[0]);
  const [countryDropdownOpen, setCountryDropdownOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  if (!isOpen) return null;

  const fullPhone = `${selectedCountry.code}${phone}`;

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    setSuccess("");

    if (!phone.trim()) {
      setError("Ingresa un número de teléfono");
      return;
    }

    // Verificar que no sea ya miembro
    if (existingMembers?.some((m) => m.user_phone === fullPhone)) {
      setError("Este usuario ya es miembro del grupo");
      return;
    }

    setLoading(true);
    try {
      const res = await axiosInstance.post(`/groups/${groupId}/members`, {
        phone: fullPhone,
      });

      if (res.data.success) {
        setSuccess("Miembro agregado correctamente");
        setPhone("");
        // Notificar por socket a todos los clientes
        socket.emit("group_member_added", { groupId, memberPhone: fullPhone });
        onMemberAdded?.();
        setTimeout(() => {
          setSuccess("");
          onClose();
        }, 1500);
      }
    } catch (err) {
      setError(err.response?.data?.message || "Error al agregar miembro");
    } finally {
      setLoading(false);
    }
  };

  const handleClose = () => {
    setPhone("");
    setError("");
    setSuccess("");
    onClose();
  };

  return (
    <div className="sw-modal-overlay">
      <div className="sw-modal">
        <div className="sw-modal-header">
          <h3 className="sw-modal-title">Agregar Miembro</h3>
          <button className="sw-modal-close-btn" type="button" onClick={handleClose}>
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" width="18" height="18">
              <line x1="18" y1="6" x2="6" y2="18" />
              <line x1="6" y1="6" x2="18" y2="18" />
            </svg>
          </button>
        </div>

        <form onSubmit={handleSubmit}>
          <div className="sw-modal-body">
            <span className="sw-modal-label">País / Código</span>
            <div className="country-selector sw-modal-country" style={{ position: "relative" }}>
              <button
                type="button"
                className={`selected-country-btn ${countryDropdownOpen ? "active" : ""}`}
                onClick={() => setCountryDropdownOpen(!countryDropdownOpen)}
                style={{ width: "100%", justifyContent: "space-between" }}
              >
                <div className="country-btn-content">
                  <span className="country-flag">{selectedCountry.flag}</span>
                  <span className="country-name">{selectedCountry.name}</span>
                  <span className="country-dial-code">{selectedCountry.code}</span>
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
                        className={`dropdown-option ${selectedCountry.name === c.name ? "selected" : ""}`}
                        onClick={() => {
                          setSelectedCountry(c);
                          setCountryDropdownOpen(false);
                        }}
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
                <span className="sw-modal-input-prefix">{selectedCountry.code}</span>
                <input
                  type="text"
                  className="sw-modal-input"
                  placeholder={selectedCountry.placeholder}
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  required
                  autoFocus
                />
              </div>
            </div>

            {error && (
              <div className="sw-modal-error">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                  <circle cx="12" cy="12" r="10" />
                  <line x1="12" y1="8" x2="12" y2="12" />
                  <line x1="12" y1="16" x2="12.01" y2="16" />
                </svg>
                <span>{error}</span>
              </div>
            )}

            {success && (
              <div style={{
                display: "flex",
                alignItems: "center",
                gap: "8px",
                padding: "10px 14px",
                borderRadius: "10px",
                background: "rgba(16, 185, 129, 0.15)",
                color: "#10b981",
                fontSize: "13px",
                fontWeight: 500,
                marginTop: "8px",
              }}>
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" width="16" height="16">
                  <path d="M22 11.08V12a10 10 0 1 1-5.93-9.14" />
                  <polyline points="22 4 12 14.01 9 11.01" />
                </svg>
                <span>{success}</span>
              </div>
            )}
          </div>

          <div className="sw-modal-footer" style={{ marginTop: "20px" }}>
            <button type="button" className="sw-btn sw-btn-secondary" onClick={handleClose} disabled={loading}>
              Cancelar
            </button>
            <button type="submit" className="sw-btn sw-btn-primary" disabled={loading || !phone.trim()}>
              {loading ? (
                <>
                  <div className="spinner" />
                  <span>Agregando...</span>
                </>
              ) : (
                <span>Agregar</span>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
