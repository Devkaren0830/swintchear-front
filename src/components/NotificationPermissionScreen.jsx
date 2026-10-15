import { BellRing, MessageCircle, ShieldCheck } from "lucide-react";
import "./NotificationPermissionScreen.css";

export default function NotificationPermissionScreen({
  onAllow,
  onSkip,
  requesting,
  denied,
  error,
}) {
  return (
    <main className="push-onboarding">
      <section className="push-onboarding-card" aria-labelledby="push-onboarding-title">
        <div className="push-onboarding-brand">
          <span className="push-onboarding-logo">
            <MessageCircle aria-hidden="true" />
          </span>
          <span>Switchear</span>
        </div>

        <div className="push-onboarding-illustration" aria-hidden="true">
          <span className="push-onboarding-orbit push-onboarding-orbit-outer" />
          <span className="push-onboarding-orbit push-onboarding-orbit-inner" />
          <span className="push-onboarding-bell">
            <BellRing />
          </span>
          <span className="push-onboarding-message">
            <MessageCircle />
          </span>
        </div>

        <p className="push-onboarding-eyebrow">
          {denied ? "Permiso no activado" : "Mantente al día"}
        </p>
        <h1 id="push-onboarding-title">
          {denied
            ? "Activa las notificaciones"
            : "No te pierdas ningún mensaje"}
        </h1>
        <p className="push-onboarding-description">
          {denied
            ? "Android no concedió el permiso. Puedes habilitar las notificaciones para Switchear desde los ajustes de la aplicación."
            : "Recibe un aviso cuando llegue un mensaje nuevo, incluso si Switchear está en segundo plano."}
        </p>

        <div className="push-onboarding-privacy">
          <ShieldCheck aria-hidden="true" />
          <span>Solo te avisaremos de nuevos mensajes.</span>
        </div>

        {error && (
          <p className="push-onboarding-error" role="alert">
            {error}
          </p>
        )}

        {!denied && (
          <button
            className="push-onboarding-allow"
            type="button"
            onClick={onAllow}
            disabled={requesting}
          >
            {requesting ? "Solicitando permiso..." : "Permitir notificaciones"}
          </button>
        )}
        <button
          className="push-onboarding-skip"
          type="button"
          onClick={onSkip}
          disabled={requesting}
        >
          {denied ? "Continuar sin notificaciones" : "Ahora no"}
        </button>

        {!denied && (
          <p className="push-onboarding-footnote">
            Android mostrará su ventana oficial para confirmar el permiso.
          </p>
        )}
      </section>
    </main>
  );
}
