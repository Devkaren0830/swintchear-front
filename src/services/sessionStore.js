const TOKEN_KEY = "sw_token";
const SESSIONS_KEY = "sw_sessions";
const ACTIVE_SESSION_KEY = "sw_active_session";

const normalizePhone = (phone) => String(phone || "").trim();

const readStoredSessions = () => {
  try {
    const raw = localStorage.getItem(SESSIONS_KEY);
    const sessions = raw ? JSON.parse(raw) : [];
    if (!Array.isArray(sessions)) return [];

    const byPhone = new Map();
    sessions.forEach((session) => {
      const phone = normalizePhone(session?.phone);
      if (!phone || !session?.token) return;
      byPhone.set(phone, {
        phone,
        token: String(session.token),
        name: session.name || "",
        lastUsedAt: session.lastUsedAt || 0,
      });
    });
    return Array.from(byPhone.values()).sort(
      (a, b) => Number(b.lastUsedAt || 0) - Number(a.lastUsedAt || 0),
    );
  } catch (error) {
    console.warn("No se pudieron leer las sesiones guardadas:", error);
    return [];
  }
};

const writeStoredSessions = (sessions) => {
  try {
    localStorage.setItem(SESSIONS_KEY, JSON.stringify(sessions));
  } catch (error) {
    console.warn("No se pudieron guardar las sesiones:", error);
  }
};

export const listSessions = () => readStoredSessions();

/**
 * Guarda el JWT por número. localStorage es la única opción disponible para
 * conservar sesiones en la PWA; nunca se expone el token en la interfaz.
 */
export const saveSession = ({ phone, token, name = "" }) => {
  const normalizedPhone = normalizePhone(phone);
  if (!normalizedPhone || !token) return null;

  const session = {
    phone: normalizedPhone,
    token: String(token),
    name: name || "",
    lastUsedAt: Date.now(),
  };
  const sessions = readStoredSessions().filter(
    (stored) => stored.phone !== normalizedPhone,
  );
  writeStoredSessions([session, ...sessions]);
  localStorage.setItem(ACTIVE_SESSION_KEY, normalizedPhone);
  localStorage.setItem(TOKEN_KEY, session.token);
  return session;
};

export const activateSession = (session) => {
  if (!session?.phone || !session?.token) return null;
  return saveSession(session);
};

export const getActiveToken = () => {
  const legacyToken = localStorage.getItem(TOKEN_KEY);
  if (legacyToken) return legacyToken;

  const activePhone = localStorage.getItem(ACTIVE_SESSION_KEY);
  return (
    readStoredSessions().find((session) => session.phone === activePhone)?.token ||
    null
  );
};

export const getActivePhone = () =>
  localStorage.getItem(ACTIVE_SESSION_KEY) || null;

/**
 * Elimina únicamente la sesión elegida. No llama al backend ni modifica la
 * conexión de WhatsApp; cerrar WhatsApp es una acción independiente.
 */
export const removeSession = (phone) => {
  const normalizedPhone = normalizePhone(phone);
  const sessions = readStoredSessions().filter(
    (session) => session.phone !== normalizedPhone,
  );
  writeStoredSessions(sessions);

  if (getActivePhone() === normalizedPhone) {
    localStorage.removeItem(TOKEN_KEY);
    localStorage.removeItem(ACTIVE_SESSION_KEY);
    return true;
  }
  return false;
};

export const clearLegacyToken = () => {
  localStorage.removeItem(TOKEN_KEY);
};

export const sessionStorageKeys = {
  token: TOKEN_KEY,
  sessions: SESSIONS_KEY,
  active: ACTIVE_SESSION_KEY,
};
