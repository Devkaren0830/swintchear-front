import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import Header from "./Header.jsx";
import authConfig from "../config/auth.js";

function Inicio() {
  const [phone, setPhone] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const navigate = useNavigate();

  useEffect(() => {
    const token = localStorage.getItem("sw_token");
    if (!token) {
      navigate("/");
      return;
    }
    authConfig
      .me()
      .then((res) => {
        const userPhone = res?.user?.phone;
        if (!userPhone) {
          throw new Error("La sesión no contiene un número de usuario válido");
        }
        setPhone(userPhone);
      })
      .catch((requestError) => {
        console.error("No se pudo cargar la sesión del chat:", requestError);
        localStorage.removeItem("sw_token");
        setError("No se pudo validar tu sesión. Vuelve a iniciar sesión.");
      })
      .finally(() => {
        setLoading(false);
      });
  }, [navigate]);

  const handleLogout = () => {
    localStorage.removeItem("sw_token");
    navigate("/");
  };

  if (loading) {
    return (
      <main className="app-wrapper">
        <div className="glass-card" style={{ padding: "40px", textAlign: "center" }}>
          <div className="spinner" />
          <p> Cargando tu chat...</p>
        </div>
      </main>
    );
  }

  if (error || !phone) {
    return (
      <main className="app-wrapper">
        <div className="glass-card" style={{ padding: "40px", textAlign: "center" }}>
          <h2>No se pudo cargar el chat</h2>
          <p>{error || "La sesión no está disponible."}</p>
          <button type="button" onClick={() => navigate("/")}>
            Volver a iniciar sesión
          </button>
        </div>
      </main>
    );
  }

  return <Header phone={phone} onLogout={handleLogout} />;
}

export default Inicio;
