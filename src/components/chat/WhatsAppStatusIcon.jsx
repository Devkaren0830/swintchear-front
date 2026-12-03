
// Estados del envío a WhatsApp. "not_required" (u otro valor) no muestra nada.
const STATUS = {
  pending: {
    title: "Pendiente",
    text: "El mensaje está en cola para enviarse a WhatsApp.",
  },
  sending: {
    title: "Enviando",
    text: "Se está enviando a WhatsApp.",
  },
  sent: {
    title: "Enviado",
    text: "WhatsApp recibió el mensaje.",
  },
  failed: {
    title: "Falló",
    text: "No se pudo enviar a WhatsApp.",
  },
};

const BADGES = {
  pending: <path d="M12 7.5V12l3 2" />,
  sending: <path d="M12 6.5v3M12 14.5v3M6.5 12h3M14.5 12h3" />,
  sent: <path d="m8.5 12.5 2.5 2.5 4.5-5" />,
  failed: <path d="M12 7.5v5.5M12 16.2v.1" />,
};

export default function WhatsAppStatusIcon({ status, error }) {
  const info = STATUS[status];
  if (!info) return null;

  const detail = status === "failed" && error ? error : info.text;

  return (
    <span
      className={`sw-wa-status ${status}`}
      tabIndex={0}
      role="img"
      aria-label={`WhatsApp: ${info.title}. ${detail}`}
      onClick={(e) => e.stopPropagation()}
    >
      <svg viewBox="0 0 32 32" width="15" height="15" aria-hidden="true">
        <path
          fill="currentColor"
          d="M16.04 3C8.84 3 3 8.8 3 15.95c0 2.28.6 4.5 1.74 6.46L3 29l6.76-1.7a13.1 13.1 0 0 0 6.28 1.6C23.2 28.9 29 23.1 29 15.95 29 8.8 23.2 3 16.04 3Zm0 23.7c-1.95 0-3.86-.52-5.52-1.5l-.4-.23-4.01 1.01 1.07-3.9-.26-.4a10.6 10.6 0 0 1-1.62-5.7c0-5.86 4.8-10.63 10.74-10.63 5.9 0 10.7 4.77 10.7 10.63 0 5.86-4.8 10.72-10.7 10.72Zm5.9-7.95c-.32-.16-1.9-.93-2.2-1.04-.3-.1-.5-.16-.72.16-.22.32-.83 1.04-1.02 1.26-.19.21-.38.24-.7.08-.32-.16-1.36-.5-2.59-1.6-.96-.85-1.6-1.9-1.8-2.22-.18-.32-.02-.5.14-.66.15-.14.32-.37.48-.56.16-.19.21-.32.32-.54.1-.21.05-.4-.03-.56-.08-.16-.72-1.72-.98-2.36-.26-.62-.52-.54-.72-.55h-.62c-.21 0-.56.08-.85.4-.3.32-1.12 1.09-1.12 2.66 0 1.57 1.15 3.09 1.3 3.3.16.21 2.26 3.44 5.47 4.83.76.33 1.36.52 1.82.67.77.24 1.46.2 2.01.12.61-.09 1.9-.78 2.16-1.53.27-.75.27-1.39.19-1.52-.08-.13-.3-.21-.62-.37Z"
        />
        <circle className="sw-wa-badge-bg" cx="23" cy="23" r="8.5" />
        <g
          transform="translate(11 11)"
          fill="none"
          stroke="currentColor"
          strokeWidth="2.4"
          strokeLinecap="round"
          strokeLinejoin="round"
          className="sw-wa-badge-glyph"
        >
          {BADGES[status]}
        </g>
      </svg>
      <span className="sw-wa-tip" role="tooltip">
        <strong>{info.title}</strong>
        <span>{detail}</span>
      </span>
    </span>
  );
}
