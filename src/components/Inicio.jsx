import React from "react";
import Header from "./Header.jsx";

/**
 * Inicio — Paso 3 (ruta protegida)
 * Renderiza el layout completo de mensajería.
 *
 * Props:
 *   phone    {string} — número con código de país del usuario
 *   onLogout {fn}     — cierra sesión
 */
function Inicio({ phone, onLogout }) {
  return <Header phone={phone} onLogout={onLogout} />;
}

export default Inicio;
