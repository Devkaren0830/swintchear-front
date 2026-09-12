import { useState, useRef } from "react";
import axiosInstance from "../../config/axios.js";

const WORKSPACES = [
  { id: "personal", name: "Personal", icon: "👤" },
  { id: "work", name: "Trabajo", icon: "💼" },
  { id: "family", name: "Familia", icon: "👨‍👩‍👧‍👦" },
];

export default function CreateGroupModal({ isOpen, onClose, onGroupCreated }) {
  const [groupName, setGroupName] = useState("");
  const [description, setDescription] = useState("");
  const [workspace, setWorkspace] = useState("personal");
  const [avatar, setAvatar] = useState(null);
  const [avatarPreview, setAvatarPreview] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const fileInputRef = useRef(null);

  if (!isOpen) return null;

  const handleAvatarChange = (e) => {
    const file = e.target.files[0];
    if (file) {
      if (file.size > 5 * 1024 * 1024) {
        setError("La imagen no puede superar 5MB");
        return;
      }
      setAvatar(file);
      const reader = new FileReader();
      reader.onloadend = () => setAvatarPreview(reader.result);
      reader.readAsDataURL(file);
    }
  };

  const uploadAvatar = async () => {
    if (!avatar) return null;
    const formData = new FormData();
    formData.append("image", avatar);
    try {
      const res = await axiosInstance.post("/profile/picture", formData);
      return res.data.url || null;
    } catch {
      return null;
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!groupName.trim()) {
      setError("El nombre del grupo es requerido");
      return;
    }

    setLoading(true);
    setError("");

    try {
      let avatarUrl = null;
      if (avatar) {
        avatarUrl = await uploadAvatar();
      }

      const res = await axiosInstance.post("/groups", {
        name: groupName.trim(),
        description: description.trim() || null,
        avatar: avatarUrl,
        workspace,
      });

      if (res.data.success) {
        onGroupCreated(res.data.group);
        handleClose();
      }
    } catch (err) {
      setError(err.response?.data?.message || "Error al crear el grupo");
    } finally {
      setLoading(false);
    }
  };

  const handleClose = () => {
    setGroupName("");
    setDescription("");
    setWorkspace("personal");
    setAvatar(null);
    setAvatarPreview(null);
    setError("");
    onClose();
  };

  return (
    <div className="sw-modal-overlay">
      <div className="sw-modal">
        <div className="sw-modal-header">
          <h3 className="sw-modal-title">Crear Grupo</h3>
          <button className="sw-modal-close-btn" type="button" onClick={handleClose}>
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" width="18" height="18">
              <line x1="18" y1="6" x2="6" y2="18" />
              <line x1="6" y1="6" x2="18" y2="18" />
            </svg>
          </button>
        </div>

        <form onSubmit={handleSubmit}>
          <div className="sw-modal-body">
            {/* Avatar del grupo */}
            <div style={{ display: "flex", justifyContent: "center", marginBottom: "20px" }}>
              <input
                type="file"
                ref={fileInputRef}
                onChange={handleAvatarChange}
                accept="image/*"
                style={{ display: "none" }}
              />
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                style={{
                  width: "80px",
                  height: "80px",
                  borderRadius: "50%",
                  border: "2px dashed rgba(255,255,255,0.2)",
                  background: avatarPreview ? "none" : "rgba(255,255,255,0.05)",
                  cursor: "pointer",
                  overflow: "hidden",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  transition: "border-color 0.2s",
                }}
                onMouseEnter={(e) => e.currentTarget.style.borderColor = "rgba(16,185,129,0.5)"}
                onMouseLeave={(e) => e.currentTarget.style.borderColor = "rgba(255,255,255,0.2)"}
              >
                {avatarPreview ? (
                  <img src={avatarPreview} alt="Avatar" style={{ width: "100%", height: "100%", objectFit: "cover" }} />
                ) : (
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" width="28" height="28" style={{ color: "#64748b" }}>
                    <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" />
                    <circle cx="12" cy="7" r="4" />
                  </svg>
                )}
              </button>
            </div>

            <span className="sw-modal-label">Nombre del Grupo *</span>
            <div className="sw-modal-input-group">
              <div className="sw-modal-input-wrapper">
                <input
                  type="text"
                  className="sw-modal-input"
                  placeholder="Ej. Familia, Equipo de trabajo..."
                  value={groupName}
                  onChange={(e) => setGroupName(e.target.value)}
                  required
                  autoFocus
                  maxLength={255}
                />
              </div>
            </div>

            <span className="sw-modal-label">Descripción (Opcional)</span>
            <div className="sw-modal-input-group">
              <div className="sw-modal-input-wrapper">
                <textarea
                  className="sw-modal-input"
                  placeholder="¿De trata este grupo?"
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  rows={3}
                  maxLength={500}
                  style={{ resize: "none" }}
                />
              </div>
            </div>

            <span className="sw-modal-label">Clasificación</span>
            <div className="sw-modal-workspace">
              {WORKSPACES.map((ws) => (
                <button
                  key={ws.id}
                  type="button"
                  className={`sw-modal-workspace-option ${workspace === ws.id ? "active" : ""}`}
                  data-workspace={ws.id}
                  onClick={() => setWorkspace(ws.id)}
                >
                  <span className="sw-modal-workspace-icon">{ws.icon}</span>
                  <span className="sw-modal-workspace-name">{ws.name}</span>
                </button>
              ))}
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
          </div>

          <div className="sw-modal-footer" style={{ marginTop: "20px" }}>
            <button type="button" className="sw-btn sw-btn-secondary" onClick={handleClose} disabled={loading}>
              Cancelar
            </button>
            <button type="submit" className="sw-btn sw-btn-primary" disabled={loading || !groupName.trim()}>
              {loading ? (
                <>
                  <div className="spinner" />
                  <span>Creando...</span>
                </>
              ) : (
                <span>Crear Grupo</span>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
