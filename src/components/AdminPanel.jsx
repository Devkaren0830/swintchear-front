import React, { useState } from "react";
import instance from "../config/axios.js";
import WhatsAppManager from "./WhatsAppManager.jsx";
import "./AdminPanel.css";

function AdminPanel({ isOpen, onClose }) {
  const [isLoggedIn, setIsLoggedIn] = useState(false);
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [activeTab, setActiveTab] = useState("dashboard"); // dashboard, whatsapp, users, settings

  if (!isOpen) return null;

  const handleLogin = async (e) => {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      const res = await instance.post("/admin/login", { username, password });
      if (res.data.success) {
        localStorage.setItem("sw_admin_token", res.data.token);
        setIsLoggedIn(true);
      }
    } catch (err) {
      setError(err.response?.data?.error || "Error de conexión");
    } finally {
      setLoading(false);
    }
  };

  const handleLogout = () => {
    setIsLoggedIn(false);
    localStorage.removeItem("sw_admin_token");
    setUsername("");
    setPassword("");
    setActiveTab("dashboard");
  };

  return (
    <div className="sw-admin-overlay" onClick={onClose}>
      <div className="sw-admin-modal" onClick={(e) => e.stopPropagation()}>
        <div className="sw-admin-header">
          <h2>Panel de Administración</h2>
          <button className="sw-admin-close" onClick={onClose}>×</button>
        </div>

        <div className="sw-admin-body">
          {!isLoggedIn ? (
            <div className="sw-admin-login">
              <div className="sw-admin-brand">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"></path>
                </svg>
                <h3>Acceso Restringido</h3>
                <p>Ingresa tus credenciales de administrador</p>
              </div>
              <form onSubmit={handleLogin} className="sw-admin-form">
                {error && <div className="sw-admin-error">{error}</div>}
                <div className="form-group">
                  <label>Usuario</label>
                  <input
                    type="text"
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                    placeholder="admin"
                    required
                  />
                </div>
                <div className="form-group">
                  <label>Contraseña</label>
                  <input
                    type="password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="••••••"
                    required
                  />
                </div>
                <button type="submit" className="sw-btn sw-btn-primary" disabled={loading}>
                  {loading ? "Verificando..." : "Entrar"}
                </button>
              </form>
            </div>
          ) : (
            <div className="sw-admin-dashboard">
              <div className="sw-admin-sidebar">
                <div className="admin-profile">
                  <div className="admin-avatar">A</div>
                  <div className="admin-info">
                    <span className="admin-name">Admin</span>
                    <span className="admin-role">Super Administrador</span>
                  </div>
                </div>
                <nav className="admin-nav">
                  <button className={`admin-nav-item ${activeTab === 'dashboard' ? 'active' : ''}`} onClick={() => setActiveTab('dashboard')}>
                    📊 Dashboard
                  </button>
                  <button className={`admin-nav-item ${activeTab === 'whatsapp' ? 'active' : ''}`} onClick={() => setActiveTab('whatsapp')}>
                    📱 WhatsApp Bot
                  </button>
                  <button className={`admin-nav-item ${activeTab === 'users' ? 'active' : ''}`} onClick={() => setActiveTab('users')}>
                    👥 Usuarios
                  </button>
                  <button className={`admin-nav-item ${activeTab === 'settings' ? 'active' : ''}`} onClick={() => setActiveTab('settings')}>
                    ⚙️ Configuración
                  </button>
                </nav>
                <button className="admin-logout-btn" onClick={handleLogout}>
                  🚪 Cerrar Sesión
                </button>
              </div>
              <div className="sw-admin-content">
                {activeTab === "dashboard" && (
                  <div className="admin-tab-content">
                    <h3>Resumen del Sistema</h3>
                    <div className="stats-grid">
                      <div className="stat-card">
                        <h4>Usuarios Activos</h4>
                        <span className="stat-value">124</span>
                      </div>
                      <div className="stat-card">
                        <h4>Mensajes Enviados</h4>
                        <span className="stat-value">8.5K</span>
                      </div>
                      <div className="stat-card">
                        <h4>Estado del Servidor</h4>
                        <span className="stat-value text-success">Óptimo</span>
                      </div>
                    </div>
                  </div>
                )}
                {activeTab === "whatsapp" && (
                  <div className="admin-tab-content whatsapp-wrapper">
                    <WhatsAppManager
                      isOpen={true}
                      onClose={() => {}}
                      inline={true}
                      adminToken={localStorage.getItem("sw_admin_token")}
                    />
                  </div>
                )}
                {activeTab === "users" && (
                  <div className="admin-tab-content">
                    <h3>Gestión de Usuarios</h3>
                    <p className="placeholder-text">Módulo en construcción...</p>
                  </div>
                )}
                {activeTab === "settings" && (
                  <div className="admin-tab-content">
                    <h3>Configuración del Sistema</h3>
                    <p className="placeholder-text">Módulo en construcción...</p>
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

export default AdminPanel;
