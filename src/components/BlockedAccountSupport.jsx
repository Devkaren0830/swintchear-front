import { useCallback, useEffect, useState } from "react";
import { API_URL } from "../constants.js";
import "./BlockedAccountSupport.css";

const storageKey = (phone) => `sw_support_ticket_${phone}`;

async function requestSupport(path, options = {}) {
  const response = await fetch(`${API_URL}${path}`, {
    ...options,
    headers: {
      "Content-Type": "application/json",
      ...options.headers,
    },
  });
  const data = await response.json();
  if (!response.ok) {
    throw new Error(data.message || "No se pudo contactar a soporte.");
  }
  return data;
}

function BlockedAccountSupport({ phone, onBack }) {
  const [ticket, setTicket] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem(storageKey(phone)) || "null");
    } catch (error) {
      console.error("No se pudo leer la conversación de soporte:", error);
      return null;
    }
  });
  const [messages, setMessages] = useState([]);
  const [message, setMessage] = useState("");
  const [status, setStatus] = useState("open");
  const [loading, setLoading] = useState(false);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");

  const loadMessages = useCallback(async (currentTicket) => {
    if (!currentTicket) return;
    try {
      const data = await requestSupport(
        `/support/tickets/${currentTicket.ticketId}/messages`,
        { headers: { "X-Support-Token": currentTicket.accessToken } },
      );
      setMessages(data.messages);
      setStatus(data.status);
      setError("");
    } catch (loadError) {
      console.error("No se pudo actualizar la conversación de soporte:", loadError);
      setError(loadError.message);
    }
  }, []);

  useEffect(() => {
    if (!ticket) return undefined;
    const initialLoad = window.setTimeout(() => loadMessages(ticket), 0);
    const interval = window.setInterval(() => loadMessages(ticket), 30000);
    return () => {
      window.clearTimeout(initialLoad);
      window.clearInterval(interval);
    };
  }, [loadMessages, ticket]);

  const submitMessage = async (event) => {
    event.preventDefault();
    const text = message.trim();
    if (!text || loading || sending) return;
    setError("");
    if (!ticket) {
      setLoading(true);
      try {
        const data = await requestSupport("/support/tickets", {
          method: "POST",
          body: JSON.stringify({ phone, message: text }),
        });
        const newTicket = {
          ticketId: data.ticketId,
          accessToken: data.accessToken,
        };
        localStorage.setItem(storageKey(phone), JSON.stringify(newTicket));
        setTicket(newTicket);
        setMessage("");
      } catch (submitError) {
        console.error("No se pudo crear la solicitud de soporte:", submitError);
        setError(submitError.message);
      } finally {
        setLoading(false);
      }
      return;
    }

    setSending(true);
    try {
      await requestSupport(`/support/tickets/${ticket.ticketId}/messages`, {
        method: "POST",
        headers: { "X-Support-Token": ticket.accessToken },
        body: JSON.stringify({ message: text }),
      });
      setMessage("");
      await loadMessages(ticket);
    } catch (submitError) {
      console.error("No se pudo enviar el mensaje a soporte:", submitError);
      setError(submitError.message);
    } finally {
      setSending(false);
    }
  };

  const startNewTicket = () => {
    localStorage.removeItem(storageKey(phone));
    setTicket(null);
    setMessages([]);
    setStatus("open");
    setError("");
  };

  return (
    <section className="blocked-support" aria-labelledby="blocked-support-title">
      <button type="button" className="blocked-support-back" onClick={onBack}>
        ← Volver
      </button>
      <div className="blocked-support-heading">
        <span className="blocked-support-icon" aria-hidden="true">?</span>
        <div>
          <h2 id="blocked-support-title">Soporte de Switchear</h2>
          <p>
            {ticket
              ? `Conversación #${ticket.ticketId} · ${status === "open" ? "Abierta" : "Cerrada"}`
              : "Cuéntanos qué ocurrió con tu cuenta y nuestro equipo te ayudará."}
          </p>
        </div>
      </div>

      {ticket && (
        <div className="blocked-support-messages" aria-live="polite">
          {messages.map((item) => (
            <article
              className={`blocked-support-message ${item.sender === "admin" ? "from-support" : "from-user"}`}
              key={item.id}
            >
              <small>{item.sender === "admin" ? "Soporte" : "Tú"}</small>
              <p>{item.body}</p>
              <time>{new Date(item.created_at).toLocaleString("es-CO")}</time>
            </article>
          ))}
          {messages.length === 0 && (
            <p className="blocked-support-empty">Cargando conversación…</p>
          )}
        </div>
      )}

      {error && <p className="blocked-support-error" role="alert">{error}</p>}
      {status === "closed" ? (
        <button type="button" className="blocked-support-submit" onClick={startNewTicket}>
          Crear una nueva solicitud
        </button>
      ) : (
        <form className="blocked-support-form" onSubmit={submitMessage}>
          <label htmlFor="blocked-support-message">
            {ticket ? "Escribe tu respuesta" : "Mensaje para soporte"}
          </label>
          <textarea
            id="blocked-support-message"
            rows="4"
            maxLength={2000}
            value={message}
            onChange={(event) => setMessage(event.target.value)}
            placeholder="Describe brevemente el problema con tu cuenta…"
            required
          />
          <div className="blocked-support-form-footer">
            <small>{message.length}/2000 · {phone}</small>
            <button type="submit" className="blocked-support-submit" disabled={loading || sending}>
              {loading || sending ? "Enviando…" : ticket ? "Enviar mensaje" : "Contactar soporte"}
            </button>
          </div>
        </form>
      )}
    </section>
  );
}

export default BlockedAccountSupport;
