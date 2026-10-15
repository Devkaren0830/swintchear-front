import { useState, useEffect, useCallback } from "react";

/**
 * Extrae el tiempo de espera de una respuesta 429 del backend.
 * Prefiere el cuerpo (`retryAfterMs`) y cae al header `Retry-After` (segundos).
 * @param {Error} error - Error de axios
 * @returns {number} milisegundos a esperar (0 si no hay información)
 */
export function getRetryAfterMs(error) {
  const data = error?.response?.data;
  if (typeof data?.retryAfterMs === "number" && data.retryAfterMs > 0) {
    return data.retryAfterMs;
  }

  const header = Number(error?.response?.headers?.["retry-after"]);
  if (Number.isFinite(header) && header > 0) {
    return header * 1000;
  }

  return 0;
}

/**
 * Cooldown local para reintentos bloqueados por rate limit (429).
 * Mantiene el tiempo restante en estado para deshabilitar botones
 * y mostrar la cuenta regresiva al usuario.
 */
export function useCooldown() {
  const [endsAt, setEndsAt] = useState(0);
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    if (!endsAt) return undefined;
    setNow(Date.now());
    const id = setInterval(() => setNow(Date.now()), 500);
    return () => clearInterval(id);
  }, [endsAt]);

  // Libera el cooldown cuando termina
  useEffect(() => {
    if (endsAt && now >= endsAt) setEndsAt(0);
  }, [endsAt, now]);

  const startCooldown = useCallback((ms) => {
    if (ms > 0) setEndsAt(Date.now() + ms);
  }, []);

  const clearCooldown = useCallback(() => setEndsAt(0), []);

  const remainingMs = Math.max(0, endsAt - now);

  return {
    remainingMs,
    seconds: Math.ceil(remainingMs / 1000),
    isActive: remainingMs > 0,
    startCooldown,
    clearCooldown,
  };
}
