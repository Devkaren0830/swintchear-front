const getMessageTimestamp = (message) => {
  const value = message.createdAt ?? message.created_at ?? message.timestamp;
  if (value instanceof Date) {
    const timestamp = value.getTime();
    return Number.isNaN(timestamp) ? null : timestamp;
  }
  if (typeof value === "number") {
    const timestamp = value < 1e12 ? value * 1000 : value;
    return Number.isFinite(timestamp) ? timestamp : null;
  }
  if (typeof value === "string" && value.trim()) {
    const timestamp = Date.parse(value);
    return Number.isNaN(timestamp) ? null : timestamp;
  }
  return null;
};

export const sortMessagesChronologically = (messages) =>
  messages
    .map((message, index) => ({
      message,
      index,
      timestamp: getMessageTimestamp(message),
    }))
    .sort((a, b) => {
      if (a.timestamp === null && b.timestamp === null) return a.index - b.index;
      if (a.timestamp === null) return 1;
      if (b.timestamp === null) return -1;
      return a.timestamp - b.timestamp || a.index - b.index;
    })
    .map(({ message }) => message);

export const mergeMessageLists = (...messageLists) => {
  const merged = [];
  const indexesByKey = new Map();

  messageLists.flat().forEach((message) => {
    const keys = [
      message.id == null ? null : `id:${message.id}`,
      message.whatsappMessageId == null
        ? null
        : `whatsapp-provider:${message.whatsappMessageId}`,
      message.whatsappEventId == null
        ? null
        : `whatsapp:${message.whatsappEventId}`,
    ].filter(Boolean);
    const existingIndex = keys
      .map((key) => indexesByKey.get(key))
      .find((index) => index !== undefined);

    if (existingIndex === undefined) {
      const index = merged.push(message) - 1;
      keys.forEach((key) => indexesByKey.set(key, index));
      return;
    }

    merged[existingIndex] = message;
    keys.forEach((key) => indexesByKey.set(key, existingIndex));
  });

  return merged;
};

const getDateKey = (date) =>
  `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;

export const getMessageDateKey = (message) => {
  const timestamp = getMessageTimestamp(message);
  return timestamp === null ? null : getDateKey(new Date(timestamp));
};

export const formatMessageTime = (message) => {
  const timestamp = getMessageTimestamp(message);
  if (timestamp === null) return message.time || "Hora no disponible";

  return new Date(timestamp).toLocaleTimeString("es-CO", {
    hour: "2-digit",
    minute: "2-digit",
  });
};

export const formatMessageDate = (message, now = new Date()) => {
  const dateKey = getMessageDateKey(message);
  if (dateKey === null) return "Fecha no disponible";

  const date = new Date(getMessageTimestamp(message));
  const todayKey = getDateKey(now);
  const yesterday = new Date(now);
  yesterday.setDate(yesterday.getDate() - 1);
  const yesterdayKey = getDateKey(yesterday);

  if (dateKey === todayKey) return "Hoy";
  if (dateKey === yesterdayKey) return "Ayer";
  return date.toLocaleDateString("es-CO", {
    day: "numeric",
    month: "long",
    ...(date.getFullYear() === now.getFullYear() ? {} : { year: "numeric" }),
  });
};
