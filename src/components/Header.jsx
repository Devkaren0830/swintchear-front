import React, { useCallback, useState, useRef, useEffect } from "react";
import "./Header.css";
import { socket } from "../services/socket.js";
import instance from "../config/axios.js";
import { playNotificationSound } from "../services/notificationSound.js";
import WhatsAppManager from "./WhatsAppManager.jsx";
import NotificationsPanel from "./chat/NotificationsPanel.jsx";
import ContextMenu from "./chat/ContextMenu.jsx";
import ContactModal from "./chat/ContactModal.jsx";
import EmojiPicker from "./chat/EmojiPicker.jsx";
import DeleteContactConfirmModal from "./chat/DeleteContactConfirmModal.jsx";
import LeaveGroupConfirmModal from "./chat/LeaveGroupConfirmModal.jsx";
import NewConversationModal from "./chat/NewConversationModal.jsx";
import ImageLightbox from "./chat/ImageLightbox.jsx";
import CreateGroupModal from "./chat/CreateGroupModal.jsx";
import GroupInfoPanel from "./chat/GroupInfoPanel.jsx";
import AddMemberModal from "./chat/AddMemberModal.jsx";
import MessageBubble from "./chat/MessageBubble.jsx";
import GroupMessageBubble from "./chat/GroupMessageBubble.jsx";
import AccountSessions from "./AccountSessions.jsx";
import SecuritySettings from "./SecuritySettings.jsx";
import {
  formatMessageDate,
  formatMessageTime,
  getMessageDateKey,
  mergeMessageLists,
  sortMessagesChronologically,
} from "../utils/messageTimeline.js";

const parseStoredMessageField = (value) => {
  if (typeof value !== "string") return value ?? null;
  try {
    return JSON.parse(value);
  } catch (error) {
    console.error("No se pudo interpretar un campo multimedia guardado:", error);
    return null;
  }
};

const mapUnreadMessage = (message, userPhone) => {
  const createdAtDate = message.created_at ? new Date(message.created_at) : null;
  const createdAt =
    createdAtDate && !Number.isNaN(createdAtDate.getTime())
      ? createdAtDate.toISOString()
      : null;

  return {
    id: message.id,
    senderPhone: message.sender_phone,
    receiverPhone: message.receiver_phone,
    from: message.sender_phone === userPhone ? "me" : "them",
    text: message.text,
    type: message.type || "text",
    audio: message.audio ?? null,
    images: parseStoredMessageField(message.images),
    videos: parseStoredMessageField(message.videos),
    files: parseStoredMessageField(message.files),
    isRead: message.is_read === true || Number(message.is_read) === 1,
    whatsappMessageId: message.whatsapp_message_id ?? null,
    whatsappDeliveryStatus: message.whatsapp_delivery_status ?? "not_required",
    whatsappDeliveryError: message.whatsapp_delivery_error ?? null,
    editedAt: message.edited_at ? new Date(message.edited_at).toISOString() : null,
    replyToId: message.reply_to_id ?? null,
    time: formatMessageTime({ createdAt }),
    createdAt,
  };
};

const mapContactRow = (contact, userPhone) => ({
  id: contact.phone,
  name: contact.phone === userPhone
    ? `${contact.name || contact.phone} (Yo)`
    : (contact.name || contact.phone),
  phone: contact.phone,
  accountStatus: contact.account_status || null,
  isBlockedByMe: contact.is_blocked_by_me === true || Number(contact.is_blocked_by_me) === 1,
  hasReported: contact.has_reported === true || Number(contact.has_reported) === 1,
  avatar: (contact.name || "U").substring(0, 2).toUpperCase(),
  status: "offline",
  unread: contact.unread_count || 0,
  lastMsg: contact.last_message_type === "file"
    ? "📎 Archivo"
    : (contact.last_message || ""),
  lastMessageAt: contact.last_message_time || null,
  lastMsgFrom: contact.last_message_sender === userPhone ? "me" : "them",
  lastMsgRead: !!contact.last_message_read,
  lastMsgId: contact.last_message_id || null,
  time: contact.last_message_time
    ? new Date(contact.last_message_time).toLocaleTimeString("es-CO", {
      hour: "2-digit",
      minute: "2-digit",
    })
    : "",
  workspace: contact.workspace || "personal",
});

const AVATAR_COLORS = [
  ["#10b981", "#059669"],
  ["#06b6d4", "#0891b2"],
  ["#8b5cf6", "#7c3aed"],
  ["#f59e0b", "#d97706"],
  ["#ec4899", "#db2777"],
  ["#ef4444", "#dc2626"],
  ["#3b82f6", "#2563eb"],
  ["#14b8a6", "#0d9488"],
];

import { countries } from "../constants.js";
import { THEMES, getStoredTheme } from "../themes.js";

/* ── Configuración de Espacios de Trabajo ─────────────────────────────────── */
const WORKSPACES = [
  { id: "personal", name: "Personal", icon: "👤", color: "#10b981" },
  { id: "work", name: "Trabajo", icon: "💼", color: "#3b82f6" },
  { id: "family", name: "Familia", icon: "👨‍👩‍👧‍👦", color: "#ec4899" },
];

const WORKSPACE_SETTINGS = {
  personal: {
    sound: true,
    push: true,
    quietHours: "22:00-07:00",
    maxUnread: 99,
    mentionSounds: false,
    offlineMessaging: true,
  },
  work: {
    sound: true,
    push: true,
    quietHours: "18:00-09:00",
    maxUnread: 999,
    mentionSounds: true,
    offlineMessaging: false,
    threadingEnabled: true,
  },
  family: {
    sound: false,
    push: false,
    quietHours: "23:00-06:00",
    maxUnread: 50,
    mentionSounds: false,
    offlineMessaging: true,
    reactions: ["😊", "❤️", "😂", "🎉"],
  },
};

const NOTIFICATION_DAY_LABELS = {
  mon: "Lun",
  tue: "Mar",
  wed: "Mié",
  thu: "Jue",
  fri: "Vie",
  sat: "Sáb",
  sun: "Dom",
};

const NOTIFICATION_DEFAULTS = {
  personal: {
    enabled: true,
    days: ["mon", "tue", "wed", "thu", "fri", "sat", "sun"],
    startTime: "08:00",
    endTime: "22:00",
  },
  work: {
    enabled: true,
    days: ["mon", "tue", "wed", "thu", "fri"],
    startTime: "09:00",
    endTime: "18:00",
  },
  family: {
    enabled: true,
    days: ["mon", "tue", "wed", "thu", "fri", "sat", "sun"],
    startTime: "12:00",
    endTime: "23:00",
  },
};

const isWithinNotificationSchedule = (settings, date = new Date()) => {
  if (!settings.enabled) return false;

  const timeZone = settings.timeZone || Intl.DateTimeFormat().resolvedOptions().timeZone;
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone,
    weekday: "short",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(date);
  const values = Object.fromEntries(parts.map(({ type, value }) => [type, value]));
  const weekdays = ["sun", "mon", "tue", "wed", "thu", "fri", "sat"];
  const dayIndex = weekdays.indexOf(values.weekday.toLowerCase());
  const day = weekdays[dayIndex];
  const previousDay = weekdays[(dayIndex + 6) % weekdays.length];
  const nowMinutes = Number(values.hour) * 60 + Number(values.minute);
  const startMinutes = Number(settings.startTime.slice(0, 2)) * 60
    + Number(settings.startTime.slice(3, 5));
  const endMinutes = Number(settings.endTime.slice(0, 2)) * 60
    + Number(settings.endTime.slice(3, 5));
  const selectedDays = settings.days || [];

  if (startMinutes > endMinutes) {
    return nowMinutes >= startMinutes
      ? selectedDays.includes(day)
      : nowMinutes <= endMinutes && selectedDays.includes(previousDay);
  }

  return selectedDays.includes(day)
    && nowMinutes >= startMinutes
    && nowMinutes <= endMinutes;
};

const NOTIFICATION_DAYS = ["mon", "tue", "wed", "thu", "fri", "sat", "sun"];

const readLocalData = (key, fallback) => {
  try {
    const value = localStorage.getItem(key);
    return value ? JSON.parse(value) : fallback;
  } catch (error) {
    console.warn(`No se pudo leer ${key} del almacenamiento local:`, error);
    return fallback;
  }
};

/* ── Respuestas rápidas por Workspace ──────────────────────────────────────────────── */
const QUICK_REPLIES = {
  personal: [
    { id: "p1", emoji: "🚗", text: "Voy manejando, te llamo en un momento." },
    { id: "p2", emoji: "👌", text: "Ok, de acuerdo." },
    { id: "p3", emoji: "📍", text: "Ya voy para allá, dame unos minutos." },
    { id: "p4", emoji: "😴", text: "Estoy durmiendo, hablamos después." },
    { id: "p5", emoji: "❤️", text: "¡Hola! ¿Cómo estás?" },
    { id: "p6", emoji: "😉", text: "Hablamos luego, esté bien." },
  ],
  work: [
    {
      id: "w1",
      emoji: "👋",
      text: "¡Hola! Gracias por comunicarte. En un momento te atiendo.",
    },
    {
      id: "w2",
      emoji: "📄",
      text: "Aquí te envío la información que me solicitaste.",
    },
    {
      id: "w3",
      emoji: "💰",
      text: "Con gusto te enviamos la cotización en breve.",
    },
    {
      id: "w4",
      emoji: "⏰",
      text: "Estoy en una reunión, le respondo en pocos minutos.",
    },
    { id: "w5", emoji: "✅", text: "Confirmado, quedamos así." },
    {
      id: "w6",
      emoji: "🔄",
      text: "Voy a revisar y le confirmo a la brevedad.",
    },
    { id: "w7", emoji: "🤝", text: "Mucho gusto, estoy a sus órdenes." },
    { id: "w8", emoji: "🙏", text: "Gracias por su paciencia." },
  ],
  family: [
    { id: "f1", emoji: "❤️", text: "¡Te quiero mucho!" },
    { id: "f2", emoji: "😄", text: "¡Hola! ¿Cómo están todos?" },
    { id: "f3", emoji: "🍽️", text: "¿Vamos a comer juntos?" },
    { id: "f4", emoji: "📞", text: "Dame una llamada cuando puedas." },
    { id: "f5", emoji: "👍", text: "Listo, ya sabía!" },
    { id: "f6", emoji: "🎉", text: "¡Felicidades! 🎂" },
  ],
};

/* ── Componente ────────────────────────────────────────────────────────── */
function Header({ phone, onLogout, onSwitchSession, onAddSession }) {
  const [contacts, setContacts] = useState([]);
  const [search, setSearch] = useState("");
  const [conversationFilter, setConversationFilter] = useState("all");
  const [activeId, setActiveId] = useState(null); // teléfono del contacto activo
  const [messages, setMessages] = useState({}); // { contactPhone: [{from,text,time,id}] }
  const localDataLoadedRef = useRef(false);
  const [input, setInput] = useState("");
  const [typing, setTyping] = useState(false);
  const [editing, setEditing] = useState(false); // chat activo está editando
  const [typingUsers, setTypingUsers] = useState({}); // { contactPhone: true/false }
  const [editingUsers, setEditingUsers] = useState({}); // { contactPhone: true/false } - editando
  const [currentWorkspace, setCurrentWorkspace] = useState("personal");
  const currentWorkspaceRef = useRef("personal");
  const [showSavedContacts, setShowSavedContacts] = useState(false);
  const messagesEndRef = useRef(null);
  const initialScrollTargetRef = useRef(null);
  const outgoingScrollRef = useRef(null);
  const incomingScrollRef = useRef(null);
  const inputRef = useRef(null);
  const typingTimeoutRef = useRef(null);
  const typingUserTimeoutsRef = useRef({}); // para manejar timeout de cada usuario
  const isTypingRef = useRef(false);
  const onlineUsersRef = useRef([]); // lista actual de usuarios en línea
  const activeIdRef = useRef(null); // ref para activeId (evita race condition en listeners)
  const activeGroupIdRef = useRef(null); // ref para activeGroupId (evita race condition en listeners)
  const lastConnectedPhoneRef = useRef(null);

  // Estados para switcher de workspaces
  const [workspaceMenuOpen, setWorkspaceMenuOpen] = useState(false);

  // Estados para menú y modal de nueva conversación
  const [menuOpen, setMenuOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [modalOpen, setModalOpen] = useState(false);
  const [whatsAppManagerOpen, setWhatsAppManagerOpen] = useState(false);
  // null = desconocido, true/false = estado real de WhatsApp de esta sesión
  const [waConnected, setWaConnected] = useState(null);

  useEffect(() => {
    if (whatsAppManagerOpen) return undefined;
    let cancelled = false;
    const loadWaStatus = async () => {
      try {
        const { data } = await instance.get("/me/whatsapp/status");
        if (!cancelled) setWaConnected(Boolean(data?.connected) || data?.status === "connected");
      } catch {
        /* se deja el último estado conocido */
      }
    };
    loadWaStatus();
    const timer = setInterval(loadWaStatus, 60000);
    return () => {
      cancelled = true;
      clearInterval(timer);
    };
  }, [whatsAppManagerOpen]);
  const [accountSessionsOpen, setAccountSessionsOpen] = useState(false);
  const [newPhone, setNewPhone] = useState("");
  const [newCountry, setNewCountry] = useState(countries[0]);
  const [modalError, setModalError] = useState("");
  const [checkingContact, setCheckingContact] = useState(false);
  const [countryDropdownOpen, setCountryDropdownOpen] = useState(false);
  const [newContactName, setNewContactName] = useState("");
  const [savingContact, setSavingContact] = useState(false);
  const [savedContact, setSavedContact] = useState(false);
  const [contactModalOpen, setContactModalOpen] = useState(false);
  const [contactModalName, setContactModalName] = useState("");
  const [contactModalWorkspace, setContactModalWorkspace] =
    useState("personal");
  const [onlineUsers, setOnlineUsers] = useState([]);
  const [notificationSettings, setNotificationSettings] = useState({});
  const [savingNotificationSettings, setSavingNotificationSettings] =
    useState(false);
  const [notificationSettingsError, setNotificationSettingsError] = useState("");
  const [notificationsPanelOpen, setNotificationsPanelOpen] = useState(false);
  const [returnToSettings, setReturnToSettings] = useState(false);
  const [userLastSeen, setUserLastSeen] = useState({}); // { contactPhone: lastSeenDate }
  const [readMessages, setReadMessages] = useState(new Set()); // IDs de mensajes leídos
  const [newMessageIds, setNewMessageIds] = useState(new Set()); // Mensajes recién recibidos

  // Estados para scroll infinito (cargar más mensajes)
  const [hasMoreMessages, setHasMoreMessages] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const messagesContainerRef = useRef(null);

  // Estado para modal de confirmación de eliminar contacto
  const [deleteConfirmOpen, setDeleteConfirmOpen] = useState(false);
  const [deleteContactTarget, setDeleteContactTarget] = useState(null);

  // Estado para modal de confirmación de salir del grupo
  const [leaveGroupConfirmOpen, setLeaveGroupConfirmOpen] = useState(false);
  const [leaveGroupTarget, setLeaveGroupTarget] = useState(null);

  // Estado para toast de errores
  const [toastMsg, setToastMsg] = useState(null);
  const showToast = (msg) => {
    setToastMsg(msg);
    setTimeout(() => setToastMsg(null), 3000);
  };

  // Estados para grabadora de voz
  const [isRecording, setIsRecording] = useState(false);
  const [recordingTime, setRecordingTime] = useState(0);
  const [audioURL, setAudioURL] = useState(null);
  const [incomingAudioUrl, setIncomingAudioUrl] = useState(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [isAudioLoading, setIsAudioLoading] = useState(false);
  const [isAudioRecording, setIsAudioRecording] = useState(false);
  const [audioUploadProgress, setAudioUploadProgress] = useState(0);
  const [isSendingMessage, setIsSendingMessage] = useState(false);
  const [socketStatus, setSocketStatus] = useState("connecting"); // "connected" | "connecting" | "disconnected"
  // Estados para controlar reproducción de audio entrante
  const [currentlyPlayingAudio, setCurrentlyPlayingAudio] = useState(null);
  const [currentlyPlayingAudioUrl, setCurrentlyPlayingAudioUrl] =
    useState(null);
  const [audioCurrentTime, setAudioCurrentTime] = useState(0);
  const [audioDuration, setAudioDuration] = useState(0);
  const [transcriptions, setTranscriptions] = useState({});
  const audioRef = useRef(null);
  const mediaRecorderRef = useRef(null);
  const recordingSessionRef = useRef(0);
  const audioBlobRef = useRef(null);
  const audioObjectUrlRef = useRef(null);
  const recordingTargetRef = useRef(null);
  const pendingAudioSendRef = useRef(false);
  const audioSendTimeoutRef = useRef(null);
  const recordingIntervalRef = useRef(null);
  const isProcessingQueueRef = useRef(false);

  // Estados para envío de imágenes
  const [imagePreviews, setImagePreviews] = useState([]);
  const [pendingFiles, setPendingFiles] = useState([]);
  const [filesLoading, setFilesLoading] = useState(false);
  const [lightboxImg, setLightboxImg] = useState(null);
  const fileInputRef = useRef(null);

  // Estado para sidebar móvil
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [theme, setTheme] = useState(getStoredTheme);
  const [fontScale, setFontScale] = useState(() => {
    const savedScale = localStorage.getItem("sw_font_scale_v2");
    if (savedScale !== null) {
      const parsedScale = Number(savedScale);
      return Number.isFinite(parsedScale) ? parsedScale : 1.2;
    }

    const previousScale = Number(localStorage.getItem("sw_font_scale"));
    return previousScale && previousScale !== 1 ? previousScale : 1.2;
  });
  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    document.documentElement.style.colorScheme = THEMES.find((t) => t.id === theme)?.mode || "dark";
    localStorage.setItem("sw_theme", theme);
  }, [theme]);

  useEffect(() => {
    if (!phone) return;
    const storageKey = phone.replace(/[^\d+]/g, "_");
    const savedContacts = readLocalData(`sw_contacts_${storageKey}`, []);
    const savedMessages = readLocalData(`sw_messages_${storageKey}`, {});
    setContacts(savedContacts);
    setMessages(savedMessages);
    localDataLoadedRef.current = true;
  }, [phone]);

  useEffect(() => {
    if (!phone || !localDataLoadedRef.current) return;
    const storageKey = phone.replace(/[^\d+]/g, "_");
    localStorage.setItem(`sw_contacts_${storageKey}`, JSON.stringify(contacts));
    localStorage.setItem(`sw_messages_${storageKey}`, JSON.stringify(messages));
  }, [phone, contacts, messages]);

  useEffect(() => {
    const safeScale = Math.min(1.3, Math.max(0.9, fontScale));
    document.documentElement.style.setProperty("--sw-font-scale", String(safeScale));
    localStorage.setItem("sw_font_scale_v2", String(safeScale));
  }, [fontScale]);

  // Perfil del usuario
  const [userProfilePic, setUserProfilePic] = useState(null);
  const profilePicInputRef = useRef(null);

  // Respuestas rápidas
  const [quickRepliesOpen, setQuickRepliesOpen] = useState(false);
  const [dbReplies, setDbReplies] = useState([]);
  const [newReplyText, setNewReplyText] = useState("");
  const [newReplyEmoji, setNewReplyEmoji] = useState("💬");
  const [newReplyScope, setNewReplyScope] = useState("current"); // 'current' | 'general'
  const [addingReply, setAddingReply] = useState(false);
  const [savingReply, setSavingReply] = useState(false);

  // Estado para menú contextual (click derecho)
  const [contextMenu, setContextMenu] = useState(null);
  const contextMenuRef = useRef(null);

  // Estados para grupos
  const [groups, setGroups] = useState([]);
  const [activeGroupId, setActiveGroupId] = useState(null);
  const [groupMessages, setGroupMessages] = useState({}); // { groupId: [{from,text,time,id}] }
  const [groupInfo, setGroupInfo] = useState(null);
  const [groupMembers, setGroupMembers] = useState([]);
  const [myGroupRole, setMyGroupRole] = useState(null);
  const [myCanAddMembers, setMyCanAddMembers] = useState(false);
  const [createGroupModalOpen, setCreateGroupModalOpen] = useState(false);
  const [groupInfoPanelOpen, setGroupInfoPanelOpen] = useState(false);
  const [addMemberModalOpen, setAddMemberModalOpen] = useState(false);
  const [groupTypingUsers, setGroupTypingUsers] = useState({});
  const [groupEditingUsers, setGroupEditingUsers] = useState({});
  const groupTypingTimeoutsRef = useRef({});
  const myGroupTypingTimeoutRef = useRef(null);
  const [groupInput, setGroupInput] = useState("");
  const [contactSafetySaving, setContactSafetySaving] = useState(false);
  const [contactSafetyError, setContactSafetyError] = useState("");
  const [contactActionsOpen, setContactActionsOpen] = useState(false);
  const [contactSafetyDialogAction, setContactSafetyDialogAction] = useState(null);
  const [contactSafetyReason, setContactSafetyReason] = useState("");
  const groupInputRef = useRef(null);
  const [groupReaders, setGroupReaders] = useState({}); // { messageId: [{user_phone, name}] }
  const [showReadersFor, setShowReadersFor] = useState(null); // messageId para mostrar readers

  // ── Estados para menú contextual de mensajes (editar/eliminar/responder) ──
  const [msgContextMenu, setMsgContextMenu] = useState(null); // { x, y, msg, isGroup }
  const [editingMsg, setEditingMsg] = useState(null); // { id, text, isGroup }
  const [replyToMsg, setReplyToMsg] = useState(null); // { id, text, sender, isGroup }

  const menuRef = useRef(null);
  const themeMenuRef = useRef(null);
  const [themeMenuOpen, setThemeMenuOpen] = useState(false);
  useEffect(() => {
    if (!themeMenuOpen) return undefined;
    const close = (event) => {
      if (themeMenuRef.current && !themeMenuRef.current.contains(event.target)) setThemeMenuOpen(false);
    };
    document.addEventListener("pointerdown", close);
    return () => document.removeEventListener("pointerdown", close);
  }, [themeMenuOpen]);
  const modalCountryDropdownRef = useRef(null);
  const workspaceDropdownRef = useRef(null);

  // Cerrar menús al hacer click fuera
  useEffect(() => {
    function handleClickOutside(event) {
      if (menuRef.current && !menuRef.current.contains(event.target)) {
        setMenuOpen(false);
      }
      if (
        modalCountryDropdownRef.current &&
        !modalCountryDropdownRef.current.contains(event.target)
      ) {
        setCountryDropdownOpen(false);
      }
      if (
        workspaceDropdownRef.current &&
        !workspaceDropdownRef.current.contains(event.target)
      ) {
        setWorkspaceMenuOpen(false);
      }
      if (
        contextMenuRef.current &&
        !contextMenuRef.current.contains(event.target)
      ) {
        setContextMenu(null);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  useEffect(() => {
    const handleEscape = (event) => {
      if (event.key === "Escape") {
        setMenuOpen(false);
        setSettingsOpen(false);
        setQuickRepliesOpen(false);
      }
    };
    document.addEventListener("keydown", handleEscape);
    return () => document.removeEventListener("keydown", handleEscape);
  }, []);

  // Persistir workspace seleccionado
  useEffect(() => {
    localStorage.setItem("sw_current_workspace", currentWorkspace);
    currentWorkspaceRef.current = currentWorkspace;
    setQuickRepliesOpen(false);
  }, [currentWorkspace]);

  // Cargar workspace guardado al montar
  useEffect(() => {
    const savedWorkspace = localStorage.getItem("sw_current_workspace");
    if (savedWorkspace && WORKSPACES.some((w) => w.id === savedWorkspace)) {
      setCurrentWorkspace(savedWorkspace);
    }
  }, []);

  const syncUnreadMessages = useCallback(async () => {
    const response = await instance.get("/messages/unread");
    if (!response.data?.success || !Array.isArray(response.data.messages)) {
      throw new Error("El servidor no devolvió los mensajes pendientes.");
    }

    const messagesByContact = response.data.messages.reduce((grouped, row) => {
      if (!row.sender_phone || !row.id) {
        console.error("Se omitió un mensaje pendiente con datos incompletos:", row);
        return grouped;
      }
      const contactPhone =
        row.sender_phone === phone ? row.receiver_phone : row.sender_phone;
      if (!contactPhone) {
        console.error("Se omitió un mensaje pendiente sin contacto:", row);
        return grouped;
      }
      (grouped[contactPhone] ||= []).push(mapUnreadMessage(row, phone));
      return grouped;
    }, {});

    setMessages((previous) => {
      const next = { ...previous };
      Object.entries(messagesByContact).forEach(([contactPhone, history]) => {
        next[contactPhone] = mergeMessageLists(
          previous[contactPhone] || [],
          history,
        );
      });
      return next;
    });
  }, [phone]);

  const refreshContactsFromServer = useCallback(async () => {
    const response = await instance.get("/contacts");
    if (!response.data?.success || !Array.isArray(response.data.contacts)) {
      throw new Error("El servidor no devolvió la lista de conversaciones.");
    }

    const serverContacts = response.data.contacts.map((contact) =>
      mapContactRow(contact, phone),
    );
    const serverPhones = new Set(serverContacts.map((contact) => contact.phone));
    setContacts((previous) => [
      ...serverContacts.map((contact) => {
        const stored = previous.find((item) => item.phone === contact.phone);
        if (!stored) return contact;
        return {
          ...stored,
          ...contact,
          name:
            contact.name === contact.phone && stored.name !== stored.phone
              ? stored.name
              : contact.name,
        };
      }),
      ...previous.filter((contact) => !serverPhones.has(contact.phone)),
    ]);
  }, [phone]);

  // Cargar todos los datos del servidor de forma escalonada (evita 429)
  useEffect(() => {
    if (!phone) return;
    if (!localStorage.getItem("sw_token")) {
      setSocketStatus("disconnected");
      return;
    }
    let cancelled = false;

    const loadAllData = async () => {
      const delay = (ms) => new Promise((r) => setTimeout(r, ms));

      try {
        // 1. Perfil de usuario
        const meRes = await instance.get("/me");
        if (!cancelled && meRes.data?.success && meRes.data.user.profile_pic) {
          setUserProfilePic(meRes.data.user.profile_pic);
        }
      } catch (err) {
        console.error("Error al obtener datos del usuario", err);
      }

      await delay(150);
      if (cancelled) return;

      try {
        // 2. Contactos
        const contactsRes = await instance.get("/contacts");
        if (!cancelled && contactsRes.data?.success) {
          const list = contactsRes.data.contacts.map((contact) =>
            mapContactRow(contact, phone),
          );
          const savedContacts = readLocalData(
            `sw_contacts_${phone.replace(/[^\d+]/g, "_")}`,
            [],
          );
          const mergedContacts = list.map((contact) => {
            const saved = savedContacts.find((item) => item.phone === contact.phone);
            if (!saved) return contact;
            return {
              ...saved,
              ...contact,
              name: contact.name === contact.phone && saved.name !== saved.phone
                ? saved.name
                : contact.name,
              lastMsg: contact.lastMsg || saved.lastMsg,
              lastMessageAt: contact.lastMessageAt || saved.lastMessageAt,
            };
          });
          const serverPhones = new Set(list.map((contact) => contact.phone));
          setContacts([
            ...mergedContacts,
            ...savedContacts.filter((contact) => !serverPhones.has(contact.phone)),
          ]);
        }
      } catch (err) {
        console.error("Error al obtener contactos:", err);
      }

      await delay(150);
      if (cancelled) return;

      try {
        await syncUnreadMessages();
      } catch (err) {
        console.error("Error al sincronizar mensajes recibidos sin conexión:", err);
      }

      await delay(150);
      if (cancelled) return;

      try {
        // 3. Respuestas rápidas
        const repliesRes = await instance.get("/quick-replies");
        if (!cancelled && repliesRes.data?.success) setDbReplies(repliesRes.data.quickReplies);
      } catch (err) {
        console.error("Error al cargar respuestas rápidas:", err);
      }

      await delay(150);
      if (cancelled) return;

      try {
        // 4. Configuración de notificaciones
        const notifRes = await instance.get("/notification-settings");
        if (!cancelled && notifRes.data?.success) {
          const savedSettings = notifRes.data.notificationSettings || {};
          const timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone;
          const hydratedSettings = Object.fromEntries(
            Object.entries(NOTIFICATION_DEFAULTS).map(([workspace, defaults]) => [
              workspace,
              {
                ...defaults,
                ...savedSettings[workspace],
                timeZone: savedSettings[workspace]?.timeZone || timeZone,
              },
            ]),
          );
          setNotificationSettings(hydratedSettings);

          await Promise.all(
            Object.entries(hydratedSettings)
              .filter(([workspace]) => !savedSettings[workspace]?.timeZone)
              .map(async ([workspace, settings]) => {
                try {
                  await instance.post("/notification-settings", {
                    workspace,
                    ...settings,
                  });
                } catch (error) {
                  console.error(
                    `No se pudo sincronizar la zona horaria de notificaciones (${workspace}):`,
                    error.response?.data?.message || error.message,
                  );
                }
              }),
          );
        }
      } catch (err) {
        console.error("Error al cargar la configuración de notificaciones:", err);
      }

      await delay(150);
      if (cancelled) return;

      try {
        // 5. Grupos
        const groupsRes = await instance.get("/groups");
        if (!cancelled && groupsRes.data?.success) {
          const groupList = groupsRes.data.groups.map((g) => ({
            id: `group_${g.id}`,
            groupId: g.id,
            name: g.name,
            avatar: g.name.substring(0, 2).toUpperCase(),
            isGroup: true,
            memberCount: g.member_count,
            unread: 0,
            lastMsg: g.last_message || "",
            lastMessageAt: g.last_message_time || null,
            lastMsgFrom: g.last_message_sender ? (g.last_message_sender === phone ? "me" : "them") : null,
            time: g.last_message_time
              ? new Date(g.last_message_time).toLocaleTimeString("es-CO", { hour: "2-digit", minute: "2-digit" })
              : new Date(g.created_at).toLocaleTimeString("es-CO", { hour: "2-digit", minute: "2-digit" }),
            workspace: g.workspace || "personal",
          }));
          setGroups(groupList);
        }
      } catch (err) {
        console.error("Error al obtener grupos:", err);
      }
    };

    loadAllData();

    return () => { cancelled = true; };
  }, [phone, syncUnreadMessages]);

  // 1.5. Refrescar grupos cada 10 segundos para mantener sincronización
  useEffect(() => {
    if (!phone) return;

    const refreshGroups = () => {
      instance
        .get("/groups")
        .then((res) => {
          if (res.data && res.data.success) {
            setGroups((prev) => {
              const newGroups = res.data.groups.map((g) => {
                const existing = prev.find((x) => x.groupId === g.id);
                return {
                  id: `group_${g.id}`,
                  groupId: g.id,
                  name: g.name,
                  avatar: g.name.substring(0, 2).toUpperCase(),
                  isGroup: true,
                  memberCount: g.member_count,
                  unread: existing?.unread || 0,
                  lastMsg: g.last_message || existing?.lastMsg || "",
                  lastMsgFrom: g.last_message_sender
                    ? (g.last_message_sender === phone ? "me" : "them")
                    : existing?.lastMsgFrom || null,
                  time: g.last_message_time
                    ? new Date(g.last_message_time).toLocaleTimeString("es-CO", { hour: "2-digit", minute: "2-digit" })
                    : existing?.time || new Date(g.created_at).toLocaleTimeString("es-CO", { hour: "2-digit", minute: "2-digit" }),
                  workspace: g.workspace || existing?.workspace || "personal",
                };
              });
              return newGroups;
            });
          }
        })
        .catch(() => {});
    };

    const interval = setInterval(refreshGroups, 30000);
    return () => clearInterval(interval);
  }, [phone]);

  // Informar al servidor qué conversación está visible para respetar la
  // preferencia de no duplicar mensajes ausentes por WhatsApp.
  useEffect(() => {
    if (!phone || !socket.connected) return;

    if (activeId) {
      socket.emit("chat_open", { contactPhone: activeId });
    } else {
      socket.emit("chat_closed");
    }
  }, [phone, activeId]);

  // Cleanup de timeouts de typing al desmontar
  useEffect(() => {
    return () => {
      Object.values(typingUserTimeoutsRef.current).forEach((timeout) => {
        clearTimeout(timeout);
      });
      typingUserTimeoutsRef.current = {};
    };
  }, []);

  const activeContact = contacts.find((c) => c.phone === activeId) ?? null;
  const activeIdx = contacts.findIndex((c) => c.phone === activeId);
  const avatarColors =
    activeIdx >= 0
      ? AVATAR_COLORS[activeIdx % AVATAR_COLORS.length]
      : ["#10b981", "#059669"];

  const activeContactMessages = activeId ? messages[activeId] : undefined;
  const activeGroupMessages = activeGroupId
    ? groupMessages[activeGroupId]
    : undefined;
  const currentMsgs = activeId
    ? sortMessagesChronologically(mergeMessageLists(activeContactMessages ?? []))
    : [];
  const currentGroupMsgs = activeGroupId
    ? sortMessagesChronologically(activeGroupMessages ?? [])
    : [];

  // 1. Unirse al room del socket al montar
  useEffect(() => {
    if (!phone) return;

    const handleConnect = () => {
      const isReconnect = lastConnectedPhoneRef.current === phone;
      lastConnectedPhoneRef.current = phone;
      console.log(`🔌 Socket conectado, uniendo a sala: ${phone}`);
      socket.emit("join", phone);
      const activeContactPhone = activeIdRef.current;
      if (activeContactPhone) {
        socket.emit("chat_open", { contactPhone: activeContactPhone });
        socket.emit("load_history", {
          senderPhone: phone,
          receiverPhone: activeContactPhone,
          limit: 500,
        });
      } else {
        socket.emit("chat_closed");
      }
      setSocketStatus("connected");

      if (isReconnect) {
        Promise.all([refreshContactsFromServer(), syncUnreadMessages()]).catch(
          (error) => {
            console.error("No se pudo sincronizar al reconectar:", error);
          },
        );
      }
    };

    const handleDisconnect = (reason) => {
      console.log("🔌 Socket desconectado:", reason);
      setSocketStatus("disconnected");
    };

    // Usar .on (no .once) para que funcione en cada reconexión
    socket.on("connect", handleConnect);
    socket.on("disconnect", handleDisconnect);

    // Si ya está conectado, unirse directamente
    if (socket.connected) {
      handleConnect();
    } else {
      setSocketStatus("connecting");
      socket.connect();
    }

    return () => {
      socket.off("connect", handleConnect);
      socket.off("disconnect", handleDisconnect);
    };
  }, [phone, refreshContactsFromServer, syncUnreadMessages]);

  // ── Handlers para editar/eliminar/responder mensajes (nivel componente) ──
  const handleMessageEdited = ({ groupId, messageId, text, editedAt, type }) => {
    console.log("📝 handleMessageEdited:", { groupId, messageId, text, editedAt, type });
    if (type === "direct" || !groupId) {
      setMessages((prev) => {
        const newMsgs = { ...prev };
        for (const contactPhone of Object.keys(newMsgs)) {
          newMsgs[contactPhone] = newMsgs[contactPhone].map((m) =>
            m.id === messageId ? { ...m, text, editedAt } : m
          );
        }
        return newMsgs;
      });
    } else if (groupId) {
      setGroupMessages((prev) => ({
        ...prev,
        [groupId]: (prev[groupId] || []).map((m) =>
          m.id === messageId ? { ...m, text, editedAt } : m
        ),
      }));
    }
  };

  const handleMessageDeleted = ({ groupId, messageId, type }) => {
    if (type === "direct" || !groupId) {
      setMessages((prev) => {
        const newMsgs = { ...prev };
        for (const contactPhone of Object.keys(newMsgs)) {
          newMsgs[contactPhone] = newMsgs[contactPhone].filter((m) => m.id !== messageId);
        }
        return newMsgs;
      });
    } else if (groupId) {
      setGroupMessages((prev) => ({
        ...prev,
        [groupId]: (prev[groupId] || []).filter((m) => m.id !== messageId),
      }));
    }
  };

  const handleMessageReplied = ({ groupId, messageId, replyToId, quotedText, quotedSender, type }) => {
    const updateMsg = (msgs) =>
      msgs.map((m) => m.id === messageId ? { ...m, replyToId, quotedText, quotedSender } : m);
    if (type === "direct" || !groupId) {
      setMessages((prev) => {
        const newMsgs = { ...prev };
        for (const contactPhone of Object.keys(newMsgs)) {
          newMsgs[contactPhone] = updateMsg(newMsgs[contactPhone]);
        }
        return newMsgs;
      });
    } else if (groupId) {
      setGroupMessages((prev) => ({
        ...prev,
        [groupId]: updateMsg(prev[groupId] || []),
      }));
    }
  };

  const handleMessageError = ({ error }) => {
    if (pendingAudioSendRef.current) {
      pendingAudioSendRef.current = false;
      clearTimeout(audioSendTimeoutRef.current);
      setIsAudioLoading(false);
    }
    showToast(error || "No se pudo enviar el mensaje. Intenta de nuevo.");
  };

  const contactsRef = useRef(contacts);
  const notificationSettingsRef = useRef(notificationSettings);
  
  useEffect(() => { contactsRef.current = contacts; }, [contacts]);
  useEffect(() => { notificationSettingsRef.current = notificationSettings; }, [notificationSettings]);

  // 2. Escuchar eventos en tiempo real de Socket.io
  useEffect(() => {
    let mounted = true;

    // Escuchar mensajes entrantes
    const handleReceiveMessage = (msg) => {
      if (!mounted) return;
      console.log("recibi el mensaje");

      const sender = msg.senderPhone;
      const from = sender === phone ? "me" : "them";
      const createdAt = msg.createdAt || new Date().toISOString();
      const time = formatMessageTime({ createdAt, time: msg.time });
      // Recibir el evento no equivale a que el usuario haya leído el mensaje.
      // La lectura se confirma únicamente al cargar/abrir la conversación.
      const isCurrentChat = activeIdRef.current === sender;
      if (from === "them" && isCurrentChat) {
        incomingScrollRef.current = {
          type: "contact",
          id: sender,
          messageCount: (messages[sender] ?? []).length,
        };
      }

      // Reproducir sonido si el mensaje es de otro (no del usuario actual)
      if (from === "them") {
        const senderWorkspace =
          contactsRef.current.find((c) => c.phone === sender)?.workspace ||
          currentWorkspaceRef.current;
        const fallbackSettings = NOTIFICATION_DEFAULTS[senderWorkspace] || {
          enabled: true,
          days: ["mon", "tue", "wed", "thu", "fri", "sat", "sun"],
          startTime: "00:00",
          endTime: "23:59",
        };
        const settings =
          notificationSettingsRef.current[senderWorkspace] || fallbackSettings;
        const shouldNotify = isWithinNotificationSchedule(settings);

        if (shouldNotify) {
          if (msg.type === "audio" && msg.audio) {
            setIncomingAudioUrl(msg.audio);
          } else {
            playNotificationSound();
          }
        }
      }

      setMessages((prev) => {
        const history = prev[sender] ?? [];
        if (
          history.some(
            (m) =>
              m.id === msg.id
              || (
                msg.whatsappMessageId
                && m.whatsappMessageId === msg.whatsappMessageId
              ),
          )
        ) return prev;
        return {
          ...prev,
          [sender]: [
            ...history,
            {
              from,
              text: msg.text,
              time,
              id: msg.id,
              type: msg.type,
              audio: msg.audio,
              images: msg.images,
              files: msg.files,
              createdAt,
              whatsappMessageId: msg.whatsappMessageId,
              isRead: msg.isRead ?? isCurrentChat,
              whatsappMessageId: msg.whatsappMessageId,
            },
          ],
        };
      });

      if (from === "them") {
        setNewMessageIds((prev) => {
          const next = new Set(prev);
          next.add(msg.id);
          return next;
        });
        window.setTimeout(() => {
          setNewMessageIds((prev) => {
            const next = new Set(prev);
            next.delete(msg.id);
            return next;
          });
        }, 3000);
      }

      setContacts((prev) => {
        const exists = prev.some((c) => c.phone === sender);
        
        // Si el contacto no existe, crearlo automáticamente
        if (!exists && from === "them") {
          let preview = msg.text;
          if (msg.type === "audio") preview = "🎤 Mensaje de voz";
          else if (msg.type === "image") preview = "🖼️ Foto";
          else if (msg.type === "file") preview = "📎 Archivo";
          
          const newContact = {
            id: sender,
            name: sender,
            phone: sender,
            avatar: sender.substring(0, 2).toUpperCase(),
            status: onlineUsersRef.current.includes(sender) ? "online" : "offline",
            unread: 1,
            lastMsg: preview,
            lastMessageAt: createdAt,
            lastMsgFrom: "them",
            lastMsgRead: false,
            lastMsgId: msg.id,
            time,
            workspace: currentWorkspaceRef.current,
          };
          if (msg.contactName) newContact.name = msg.contactName;
          
          return [newContact, ...prev];
        }
        
        return prev.map((c) => {
          if (c.phone === sender) {
            const isCurrent = activeIdRef.current === sender;
            console.log(`📨 handleReceiveMessage: sender=${sender}, activeIdRef=${activeIdRef.current}, isCurrent=${isCurrent}, unread before=${c.unread || 0}`);
            let preview = msg.text;
            if (msg.type === "audio") preview = "🎤 Mensaje de voz";
            else if (msg.type === "image") preview = "🖼️ Foto";
            else if (msg.type === "file") preview = "📎 Archivo";
            return {
              ...c,
              ...(msg.contactName && (!c.name || c.name === c.phone)
                ? { name: msg.contactName, avatar: msg.contactName.substring(0, 2).toUpperCase() }
                : {}),
              lastMsg: preview,
              lastMessageAt: createdAt,
              lastMsgFrom: from,
              lastMsgRead: from === "me" ? !!msg.isRead : false,
              lastMsgId: msg.id,
              time,
              unread: isCurrent ? 0 : (c.unread || 0) + 1,
            };
          }
          return c;
        });
      });
    };

    // Escuchar confirmación de mensaje enviado
    const handleMessageSent = (msg) => {
      if (msg.type === "audio" && pendingAudioSendRef.current) {
        pendingAudioSendRef.current = false;
        clearTimeout(audioSendTimeoutRef.current);
        setIsAudioLoading(false);
        audioBlobRef.current = null;
        recordingTargetRef.current = null;
        if (audioObjectUrlRef.current) {
          URL.revokeObjectURL(audioObjectUrlRef.current);
          audioObjectUrlRef.current = null;
        }
        setAudioURL(null);
        setRecordingTime(0);
      }

      const receiver = msg.receiverPhone;
      const from = msg.senderPhone === phone ? "me" : "them";
      const createdAt = msg.createdAt || new Date().toISOString();
      const time = formatMessageTime({ createdAt, time: msg.time });

      setMessages((prev) => {
        const history = prev[receiver] ?? [];
        if (
          history.some(
            (m) =>
              m.id === msg.id
              || (
                msg.whatsappMessageId
                && m.whatsappMessageId === msg.whatsappMessageId
              ),
          )
        ) return prev;
        return {
          ...prev,
          [receiver]: [
            ...history,
            {
              from,
              text: msg.text,
              time,
              id: msg.id,
              type: msg.type,
              audio: msg.audio,
              images: msg.images,
              files: msg.files,
              createdAt,
              isRead: msg.isRead ?? false,
              whatsappDeliveryStatus: msg.whatsappDeliveryStatus,
              whatsappDeliveryError: msg.whatsappDeliveryError,
              whatsappMessageId: msg.whatsappMessageId,
            },
          ],
        };
      });

      let preview = msg.text;
      if (msg.type === "audio") preview = "🎤 Mensaje de voz";
      else if (msg.type === "image") preview = "🖼️ Foto";
      else if (msg.type === "video") preview = "🎬 Video";
      else if (msg.type === "file") preview = "📎 Archivo";

      setContacts((prev) => {
        const existing = prev.find((contact) => contact.phone === receiver);
        const updatedContact = {
          ...(existing || {
            id: receiver,
            name: receiver,
            phone: receiver,
            avatar: receiver.substring(0, 2).toUpperCase(),
            status: "offline",
            unread: 0,
            workspace: currentWorkspaceRef.current,
          }),
          lastMsg: preview,
          lastMessageAt: createdAt,
          lastMsgFrom: "me",
          lastMsgRead: !!msg.isRead,
          lastMsgId: msg.id,
          time,
        };

        return [
          updatedContact,
          ...prev.filter((contact) => contact.phone !== receiver),
        ];
      });
    };

    const handleWhatsAppMessage = (msg) => {
      const contactPhone = msg.fromMe ? msg.receiverPhone : msg.senderPhone;
      const from = msg.fromMe ? "me" : "them";
      if (!contactPhone || contactPhone === phone) return;
      const isCurrentChat = activeIdRef.current === contactPhone;
      const createdAt = msg.createdAt || new Date().toISOString();
      const time = formatMessageTime({ createdAt, time: msg.time });

      if (isCurrentChat) {
        incomingScrollRef.current = {
          type: "contact",
          id: contactPhone,
          messageCount: (messages[contactPhone] ?? []).length,
        };
      }

      setMessages((prev) => {
        const history = prev[contactPhone] ?? [];
        if (history.some((m) => m.id === msg.id || m.whatsappEventId === msg.eventId)) {
          return prev;
        }
        if (
          msg.whatsappMessageId
          && history.some((m) => m.whatsappMessageId === msg.whatsappMessageId)
        ) {
          return prev;
        }
        return {
          ...prev,
          [contactPhone]: [
            ...history,
            {
              from,
              text: msg.text,
              time,
              createdAt,
              id: msg.id,
              whatsappEventId: msg.eventId,
              whatsappMessageId: msg.whatsappMessageId || msg.eventId,
              type: msg.type || "text",
              // Enviar por WhatsApp no significa que el destinatario haya
              // leído el mensaje dentro de Swintchear.
              audio: msg.audio,
              files: msg.files,
              isRead: from === "them" && isCurrentChat,
            },
          ],
        };
      });

      setContacts((prev) => {
        const existing = prev.find((c) => c.phone === contactPhone);
        if (!existing) {
          return [{
            id: contactPhone,
            name: msg.contactName || contactPhone,
            phone: contactPhone,
            avatar: (msg.contactName || contactPhone).substring(0, 2).toUpperCase(),
            status: "offline",
            unread: from === "them" && activeIdRef.current !== contactPhone ? 1 : 0,
            lastMsg: msg.type === "file" ? "📎 Archivo" : msg.text || (msg.type === "audio" ? "🎤 Audio" : ""),
            lastMessageAt: createdAt,
            lastMsgFrom: from,
            lastMsgRead: from === "them" && activeIdRef.current === contactPhone,
            lastMsgId: msg.id,
            time,
            workspace: currentWorkspaceRef.current,
          }, ...prev];
        }
        return prev.map((contact) => contact.phone === contactPhone ? {
          ...contact,
          ...(msg.contactName && (!contact.name || contact.name === contact.phone)
            ? { name: msg.contactName, avatar: msg.contactName.substring(0, 2).toUpperCase() }
            : {}),
          lastMsg: msg.type === "file" ? "📎 Archivo" : msg.text || (msg.type === "audio" ? "🎤 Audio" : ""),
          lastMessageAt: createdAt,
          lastMsgFrom: from,
          lastMsgRead: from === "them" && activeIdRef.current === contactPhone,
          lastMsgId: msg.id,
          time,
          unread: from === "them" && activeIdRef.current !== contactPhone
            ? (contact.unread || 0) + 1
            : contact.unread,
        } : contact);
      });
    };

    const handleWhatsAppMessageError = ({ error }) => {
      showToast(`WhatsApp: ${error}`);
    };

    const handleWhatsAppDeliveryStatus = ({
      messageId,
      status,
      error: deliveryError,
    }) => {
      setMessages((prev) => {
        const next = { ...prev };
        Object.keys(next).forEach((contactPhone) => {
          next[contactPhone] = next[contactPhone].map((message) =>
            message.id === messageId
              ? {
                  ...message,
                  whatsappDeliveryStatus: status,
                  whatsappDeliveryError: deliveryError || null,
                }
              : message,
          );
        });
        return next;
      });

      if (status === "pending") {
        showToast("WhatsApp se está reconectando; el mensaje quedó pendiente.");
      } else if (status === "failed") {
        showToast(`No se pudo enviar a WhatsApp: ${deliveryError}`);
      }
    };

    // Escuchar actualizaciones de estado de mensajes (WhatsApp)
    const handleMessageStatus = ({ keyId, phone: phoneNum, status, statusLabel }) => {
      console.log(`📱 Estado del mensaje actualizado: ${phoneNum} → ${statusLabel}`);

      // Actualizar el estado del mensaje en la conversación del contacto
      setMessages((prev) => {
        const history = prev[phoneNum] ?? [];
        const updatedHistory = history.map((msg) => {
          // Buscar el mensaje por su key de WhatsApp o por coincidencia temporal
          if (msg.from === "me" && !msg.whatsappStatus) {
            return { ...msg, whatsappStatus: status, whatsappStatusLabel: statusLabel };
          }
          return msg;
        });
        return { ...prev, [phoneNum]: updatedHistory };
      });
    };

    // Escuchar carga de historial
    const handleHistoryLoaded = ({ receiverPhone, history, hasMore, offset = 0 }) => {
      if (!mounted) return;

      setLoadingMore(false);
      if (offset === 0 && activeIdRef.current === receiverPhone) {
        const target = initialScrollTargetRef.current;
        if (target?.type === "contact" && target.id === receiverPhone) {
          initialScrollTargetRef.current = { ...target, historyLoaded: true };
        }
      }

      if (offset > 0) {
        // Las páginas pueden solaparse con mensajes que llegaron mientras cargaban.
        setMessages((prev) => ({
          ...prev,
          [receiverPhone]: mergeMessageLists(
            history,
            prev[receiverPhone] || [],
          ),
        }));
        setHasMoreMessages(hasMore);
      } else {
        // El historial del servidor corrige los datos locales y conserva eventos recientes.
        setMessages((prev) => {
          const localHistory = prev[receiverPhone] || [];
          return {
            ...prev,
            [receiverPhone]: mergeMessageLists(localHistory, history),
          };
        });
        setHasMoreMessages(hasMore);
      }

      // Sincronizar la tarjeta del contacto con el último mensaje real
      const last = history[history.length - 1];
      if (last) {
        let preview = last.text;
        if (last.type === "audio") preview = "🎤 Mensaje de voz";
        else if (last.type === "image") preview = "🖼️ Foto";
        setContacts((prev) =>
          prev.map((c) =>
            c.phone === receiverPhone
              ? {
                  ...c,
                  lastMsg: preview,
                  lastMessageAt: last.createdAt || last.time || Date.now(),
                  lastMsgFrom: last.from,
                  lastMsgRead: last.from === "me" ? !!last.isRead : false,
                  lastMsgId: last.id,
                }
              : c,
          ),
        );
      }

      // Marcar mensajes recibidos como leídos SOLO cuando el usuario abre el chat
      if (offset === 0) {
        const receivedMessages = history
          .filter((m) => m.from === "them" && !m.isRead)
          .map((m) => m.id);

        if (receivedMessages.length > 0) {
          // 1. Notificar al servidor INMEDIATAMENTE (el otro ve ✓✓)
          socket.emit("mark_as_read", {
            messageIds: receivedMessages,
            senderPhone: receiverPhone,
          });

          // 2. Retrasar actualización LOCAL 3 seg para que veas el glow
          setTimeout(() => {
            if (!mounted) return;
            setMessages((prev) => {
              const currentHistory = prev[receiverPhone] ?? [];
              return {
                ...prev,
                [receiverPhone]: currentHistory.map((m) =>
                  receivedMessages.includes(m.id) ? { ...m, isRead: true } : m
                ),
              };
            });
            setContacts((prev) =>
              prev.map((c) =>
                c.phone === receiverPhone ? { ...c, lastMsgRead: true } : c
              )
            );
          }, 3000);
        }
      }

    };

    const handleActiveUsers = ({ online }) => {
      onlineUsersRef.current = online;
      setOnlineUsers(online);
      setContacts((prev) =>
        prev.map((contact) => ({
          ...contact,
          status: online.includes(contact.phone) ? "online" : "offline",
        })),
      );
    };

    const handleUserStatus = ({ phone: userPhone, status, lastSeen }) => {
      setContacts((prev) =>
        prev.map((contact) => {
          if (contact.phone !== userPhone) return contact;
          return {
            ...contact,
            status,
          };
        }),
      );

      // Mantener sincronizada la lista de usuarios en línea
      setOnlineUsers((prev) => {
        const isOnline = status === "online";
        const next = isOnline
          ? prev.includes(userPhone)
            ? prev
            : [...prev, userPhone]
          : prev.filter((p) => p !== userPhone);
        onlineUsersRef.current = next;
        return next;
      });

      // Guardar el último visto
      if (lastSeen) {
        setUserLastSeen((prev) => ({
          ...prev,
          [userPhone]: lastSeen,
        }));
      }
    };

    const handleMessagesRead = ({ messageIds }) => {
      if (!mounted) return;
      // Marcar mensajes como leídos en el estado local
      setReadMessages((prev) => {
        const updated = new Set(prev);
        messageIds.forEach((id) => updated.add(id));
        return updated;
      });

      // El remitente debe ver el doble check aunque tenga abierto este chat.
      // El retraso visual del receptor se gestiona en handleHistoryLoaded.
      setMessages((prev) => {
        const updated = { ...prev };
        Object.keys(updated).forEach((contact) => {
          updated[contact] = updated[contact].map((msg) =>
            messageIds.includes(msg.id) ? { ...msg, isRead: true } : msg,
          );
        });
        return updated;
      });

      // Marcar como leído el último mensaje del contacto correspondiente
      setContacts((prev) =>
        prev.map((contact) => {
          if (contact.lastMsgId && messageIds.includes(contact.lastMsgId)) {
            return { ...contact, lastMsgRead: true };
          }
          return contact;
        }),
      );
    };

    const handleTyping = ({ senderPhone }) => {
      // Actualizar estado global de quién está escribiendo
      setTypingUsers((prev) => ({
        ...prev,
        [senderPhone]: true,
      }));

      // Actualizar indicador en chat actual
      if (senderPhone === activeIdRef.current) setTyping(true);

      // Limpiar timeout anterior si existe
      if (typingUserTimeoutsRef.current[senderPhone]) {
        clearTimeout(typingUserTimeoutsRef.current[senderPhone]);
      }

      // Auto-reset después de 3 segundos si no recibe otro evento
      typingUserTimeoutsRef.current[senderPhone] = setTimeout(() => {
        setTypingUsers((prev) => ({
          ...prev,
          [senderPhone]: false,
        }));
        delete typingUserTimeoutsRef.current[senderPhone];
      }, 3000);
    };

    const handleStopTyping = ({ senderPhone }) => {
      // Limpiar timeout si existe
      if (typingUserTimeoutsRef.current[senderPhone]) {
        clearTimeout(typingUserTimeoutsRef.current[senderPhone]);
        delete typingUserTimeoutsRef.current[senderPhone];
      }

      setTypingUsers((prev) => ({
        ...prev,
        [senderPhone]: false,
      }));

      if (senderPhone === activeIdRef.current) setTyping(false);
    };

    // ── Editando indicador ──────────────────────────────────────────
    const editingUserTimeoutsRef = {};

    const handleTypingEdit = ({ senderPhone }) => {
      setEditingUsers((prev) => ({ ...prev, [senderPhone]: true }));

      // Actualizar indicador en chat actual
      if (senderPhone === activeIdRef.current) setEditing(true);

      if (editingUserTimeoutsRef[senderPhone]) {
        clearTimeout(editingUserTimeoutsRef[senderPhone]);
      }
      editingUserTimeoutsRef[senderPhone] = setTimeout(() => {
        setEditingUsers((prev) => ({ ...prev, [senderPhone]: false }));
        if (senderPhone === activeIdRef.current) setEditing(false);
        delete editingUserTimeoutsRef[senderPhone];
      }, 3000);
    };

    const handleStopTypingEdit = ({ senderPhone }) => {
      if (editingUserTimeoutsRef[senderPhone]) {
        clearTimeout(editingUserTimeoutsRef[senderPhone]);
        delete editingUserTimeoutsRef[senderPhone];
      }
      setEditingUsers((prev) => ({ ...prev, [senderPhone]: false }));
      if (senderPhone === activeIdRef.current) setEditing(false);
    };

    // Handler para respuesta de estado de usuario (sin callback, usa eventos)
    const handleUserStatusResponse = ({ phone: userPhone, status, lastSeen }) => {
      setContacts((prev) =>
        prev.map((contact) => {
          if (contact.phone !== userPhone) return contact;
          return { ...contact, status };
        }),
      );
      if (lastSeen) {
        setUserLastSeen((prev) => ({
          ...prev,
          [userPhone]: lastSeen,
        }));
      }
    };

    socket.on("receive_message", handleReceiveMessage);
    socket.on("message_sent", handleMessageSent);
    socket.on("whatsapp_message", handleWhatsAppMessage);
    socket.on("whatsapp_message_error", handleWhatsAppMessageError);
    socket.on("whatsapp_delivery_status", handleWhatsAppDeliveryStatus);
    socket.on("message_status", handleMessageStatus);
    socket.on("history_loaded", handleHistoryLoaded);
    socket.on("active_users", handleActiveUsers);
    socket.on("user_status", handleUserStatus);
    socket.on("user_status_response", handleUserStatusResponse);
    socket.on("typing", handleTyping);
    socket.on("stop_typing", handleStopTyping);
    socket.on("typing_edit", handleTypingEdit);
    socket.on("stop_typing_edit", handleStopTypingEdit);
    socket.on("messages_read", handleMessagesRead);
    socket.on("message_edited", handleMessageEdited);
    socket.on("message_deleted", handleMessageDeleted);
    socket.on("message_replied", handleMessageReplied);
    socket.on("message_error", handleMessageError);

    return () => {
      mounted = false;
      socket.off("receive_message", handleReceiveMessage);
      socket.off("message_sent", handleMessageSent);
      socket.off("whatsapp_message", handleWhatsAppMessage);
      socket.off("whatsapp_message_error", handleWhatsAppMessageError);
      socket.off("whatsapp_delivery_status", handleWhatsAppDeliveryStatus);
      socket.off("message_status", handleMessageStatus);
      socket.off("history_loaded", handleHistoryLoaded);
      socket.off("active_users", handleActiveUsers);
      socket.off("user_status", handleUserStatus);
      socket.off("user_status_response", handleUserStatusResponse);
      socket.off("typing", handleTyping);
      socket.off("stop_typing", handleStopTyping);
      socket.off("typing_edit", handleTypingEdit);
      socket.off("stop_typing_edit", handleStopTypingEdit);
      socket.off("messages_read", handleMessagesRead);
      socket.off("message_edited", handleMessageEdited);
      socket.off("message_deleted", handleMessageDeleted);
      socket.off("message_replied", handleMessageReplied);
      socket.off("message_error", handleMessageError);
    };
  }, [phone]); // ← SIN activeId en dependencias para evitar race condition

  // 2.5. Escuchar eventos de Socket.io para grupos
  useEffect(() => {
    if (!phone) return;

    let mounted = true;

    console.log("🔌 Registrando handlers de grupos...");

    const handleReceiveGroupMessage = (msg) => {
      if (!mounted) return;
      console.log("📩 Mensaje de grupo recibido:", msg);
      const groupId = msg.groupId;
      const sender = msg.senderPhone;
      const from = sender === phone ? "me" : sender;
      const isViewingGroup = activeGroupIdRef.current === groupId;
      if (from !== "me" && isViewingGroup) {
        incomingScrollRef.current = {
          type: "group",
          id: groupId,
          messageCount: (groupMessages[groupId] ?? []).length,
        };
      }

      // Reproducir sonido si el mensaje es de otro
      if (from !== "me") {
        playNotificationSound();
      }

      setGroupMessages((prev) => {
        const history = prev[groupId] ?? [];
        if (history.some((m) => m.id === msg.id)) return prev;
        return {
          ...prev,
          [groupId]: [
            ...history,
            {
              from,
              text: msg.text,
              time: msg.time,
              id: msg.id,
              type: msg.type,
              audio: msg.audio,
              images: msg.images,
              videos: msg.videos,
              files: msg.files,
              createdAt: msg.createdAt || new Date().toISOString(),
            },
          ],
        };
      });

      // Actualizar último mensaje en la lista de grupos
      setGroups((prev) =>
        prev.map((g) => {
          if (g.groupId !== groupId) return g;
          const isViewing = activeGroupIdRef.current === groupId;
          const isFromMe = from === "me";
          return {
            ...g,
            lastMsg: msg.type === "file" ? "📎 Archivo" : msg.text || (msg.type === "audio" ? "🎤 Audio" : msg.type === "image" ? "🖼️ Imagen" : ""),
            lastMessageAt: msg.createdAt || Date.now(),
            lastMsgFrom: from,
            time: msg.time,
            unread: isViewing || isFromMe ? 0 : (g.unread || 0) + 1,
          };
        })
      );

      // Si estoy viendo ese grupo y el mensaje es de otro, marcar como leído
      if (activeGroupIdRef.current === groupId && from !== "me" && msg.id) {
        socket.emit("mark_group_as_read", { groupId, messageIds: [msg.id] });
      }
    };

    const handleGroupMessageSent = (msg) => {
      if (msg.type === "audio" && pendingAudioSendRef.current) {
        pendingAudioSendRef.current = false;
        clearTimeout(audioSendTimeoutRef.current);
        setIsAudioLoading(false);
        audioBlobRef.current = null;
        recordingTargetRef.current = null;
        if (audioObjectUrlRef.current) {
          URL.revokeObjectURL(audioObjectUrlRef.current);
          audioObjectUrlRef.current = null;
        }
        setAudioURL(null);
        setRecordingTime(0);
      }

      const groupId = msg.groupId;
      setGroupMessages((prev) => {
        const history = prev[groupId] ?? [];
        if (history.some((m) => m.id === msg.id)) return prev;
        return {
          ...prev,
          [groupId]: [
            ...history,
            {
              from: "me",
              text: msg.text,
              time: msg.time,
              id: msg.id,
              type: msg.type,
              audio: msg.audio,
              images: msg.images,
              videos: msg.videos,
              files: msg.files,
              createdAt: msg.createdAt || new Date().toISOString(),
            },
          ],
        };
      });
    };

    const handleGroupHistoryLoaded = (data) => {
      if (!mounted) return;
      const { groupId, history } = data;
      const target = initialScrollTargetRef.current;
      if (
        activeGroupIdRef.current === groupId &&
        target?.type === "group" &&
        target.id === groupId
      ) {
        initialScrollTargetRef.current = { ...target, historyLoaded: true };
      }
      setGroupMessages((prev) => ({
        ...prev,
        [groupId]: mergeMessageLists(
          history.map((m) => ({
            ...m,
            from: m.from === phone ? "me" : m.from,
          })),
          prev[groupId] ?? [],
        ),
      }));
    };

    const handleTypingGroup = ({ groupId, senderPhone }) => {
      if (senderPhone === phone) return;
      setGroupTypingUsers((prev) => ({ ...prev, [`${groupId}_${senderPhone}`]: true }));

      // Limpiar timeout anterior
      if (groupTypingTimeoutsRef.current[`${groupId}_${senderPhone}`]) {
        clearTimeout(groupTypingTimeoutsRef.current[`${groupId}_${senderPhone}`]);
      }

      // Auto-limpiar después de 3 segundos
      groupTypingTimeoutsRef.current[`${groupId}_${senderPhone}`] = setTimeout(() => {
        setGroupTypingUsers((prev) => {
          const next = { ...prev };
          delete next[`${groupId}_${senderPhone}`];
          return next;
        });
      }, 3000);
    };

    const handleStopTypingGroup = ({ groupId, senderPhone }) => {
      setGroupTypingUsers((prev) => {
        const next = { ...prev };
        delete next[`${groupId}_${senderPhone}`];
        return next;
      });
    };

    // ── Editando indicador en grupo ─────────────────────────────────
    const groupEditingTimeoutsRef = {};

    const handleTypingEditGroup = ({ groupId, senderPhone }) => {
      if (senderPhone === phone) return;
      setGroupEditingUsers((prev) => ({ ...prev, [`${groupId}_${senderPhone}`]: true }));

      if (groupEditingTimeoutsRef[`${groupId}_${senderPhone}`]) {
        clearTimeout(groupEditingTimeoutsRef[`${groupId}_${senderPhone}`]);
      }

      groupEditingTimeoutsRef[`${groupId}_${senderPhone}`] = setTimeout(() => {
        setGroupEditingUsers((prev) => {
          const next = { ...prev };
          delete next[`${groupId}_${senderPhone}`];
          return next;
        });
      }, 3000);
    };

    const handleStopTypingEditGroup = ({ groupId, senderPhone }) => {
      if (groupEditingTimeoutsRef[`${groupId}_${senderPhone}`]) {
        clearTimeout(groupEditingTimeoutsRef[`${groupId}_${senderPhone}`]);
        delete groupEditingTimeoutsRef[`${groupId}_${senderPhone}`];
      }
      setGroupEditingUsers((prev) => {
        const next = { ...prev };
        delete next[`${groupId}_${senderPhone}`];
        return next;
      });
    };

    // Handler para cuando alguien lee mensajes del grupo
    const handleGroupMessagesRead = ({ groupId, messageIds, readers, readBy }) => {
      if (readBy === phone) return; // No actualizar si fui yo
      setGroupReaders((prev) => {
        const next = { ...prev };
        for (const msgId of messageIds) {
          const existing = next[msgId] || [];
          const reader = readers.find((r) => r.message_id === msgId && r.user_phone === readBy);
          if (reader && !existing.some((r) => r.user_phone === readBy)) {
            next[msgId] = [...existing, { user_phone: readBy }];
          }
        }
        return next;
      });
    };

    const handleGroupMemberAdded = ({ groupId, memberPhone }) => {
      // Si fui yo el agregado, traer el grupo y agregarlo a la lista
      if (memberPhone === phone) {
        instance.get(`/groups/${groupId}`).then((res) => {
          if (res.data.success) {
            const g = res.data.group;
            setGroups((prev) => {
              if (prev.some((x) => x.groupId === g.id)) return prev;
              return [
                {
                  id: `group_${g.id}`,
                  groupId: g.id,
                  name: g.name,
                  avatar: g.name.substring(0, 2).toUpperCase(),
                  isGroup: true,
                  memberCount: res.data.members.length,
                  unread: 0,
                  lastMsg: "",
                  lastMsgFrom: null,
                  time: new Date(g.created_at).toLocaleTimeString("es-CO", {
                    hour: "2-digit",
                    minute: "2-digit",
                  }),
                  workspace: g.workspace || "personal",
                },
                ...prev,
              ];
            });
          }
        });
      }
      // Si estoy viendo ese grupo, recargar info del grupo
      if (activeGroupIdRef.current === groupId) {
        instance.get(`/groups/${groupId}`).then((res) => {
          if (res.data.success) {
            setGroupMembers(res.data.members);
          }
        });
      }
    };

    const handleGroupMemberRemoved = ({ groupId, memberPhone }) => {
      if (memberPhone === phone) {
        // Fui eliminado, quitar grupo de la lista
        setGroups((prev) => prev.filter((g) => g.groupId !== groupId));
        if (activeGroupIdRef.current === groupId) {
          setActiveGroupId(null);
          activeGroupIdRef.current = null;
        }
      } else if (activeGroupIdRef.current === groupId) {
        // Recargar info del grupo
        instance.get(`/groups/${groupId}`).then((res) => {
          if (res.data.success) {
            setGroupMembers(res.data.members);
          }
        });
      }
    };

    // Handler para cuando un grupo se modifica (alguien entra/sale)
    const handleGroupUpdated = ({ groupId }) => {
      instance.get("/groups").then((res) => {
        if (res.data && res.data.success) {
          setGroups((prev) => {
            const newGroups = res.data.groups.map((g) => {
              const existing = prev.find((x) => x.groupId === g.id);
              return {
                id: `group_${g.id}`,
                groupId: g.id,
                name: g.name,
                avatar: g.name.substring(0, 2).toUpperCase(),
                isGroup: true,
                memberCount: g.member_count,
                unread: existing?.unread || 0,
                lastMsg: existing?.lastMsg || "",
                lastMsgFrom: existing?.lastMsgFrom || null,
                time: existing?.time || new Date(g.created_at).toLocaleTimeString("es-CO", {
                  hour: "2-digit",
                  minute: "2-digit",
                }),
                workspace: g.workspace || existing?.workspace || "personal",
              };
            });
            return newGroups;
          });
        }
      });
      // Si estoy viendo ese grupo, recargar miembros
      if (activeGroupIdRef.current === groupId) {
        instance.get(`/groups/${groupId}`).then((res) => {
          if (res.data.success) {
            setGroupMembers(res.data.members);
          }
        });
      }
    };

    socket.on("receive_group_message", handleReceiveGroupMessage);
    socket.on("group_message_sent", handleGroupMessageSent);
    socket.on("group_history_loaded", handleGroupHistoryLoaded);
    socket.on("typing_group", handleTypingGroup);
    socket.on("stop_typing_group", handleStopTypingGroup);
    socket.on("typing_edit_group", handleTypingEditGroup);
    socket.on("stop_typing_edit_group", handleStopTypingEditGroup);
    socket.on("group_member_added", handleGroupMemberAdded);
    socket.on("group_member_removed", handleGroupMemberRemoved);
    socket.on("group_updated", handleGroupUpdated);
    socket.on("group_messages_read", handleGroupMessagesRead);
    socket.on("message_edited", handleMessageEdited);
    socket.on("message_deleted", handleMessageDeleted);
    socket.on("message_replied", handleMessageReplied);
    console.log("✅ Handlers de grupos registrados");

    return () => {
      socket.off("receive_group_message", handleReceiveGroupMessage);
      socket.off("group_message_sent", handleGroupMessageSent);
      socket.off("group_history_loaded", handleGroupHistoryLoaded);
      socket.off("typing_group", handleTypingGroup);
      socket.off("stop_typing_group", handleStopTypingGroup);
      socket.off("typing_edit_group", handleTypingEditGroup);
      socket.off("stop_typing_edit_group", handleStopTypingEditGroup);
      socket.off("group_member_added", handleGroupMemberAdded);
      socket.off("group_member_removed", handleGroupMemberRemoved);
      socket.off("group_updated", handleGroupUpdated);
      socket.off("group_messages_read", handleGroupMessagesRead);
      socket.off("message_edited", handleMessageEdited);
      socket.off("message_deleted", handleMessageDeleted);
      socket.off("message_replied", handleMessageReplied);
      socket.off("group_updated", handleGroupUpdated);
      socket.off("group_messages_read", handleGroupMessagesRead);
      mounted = false;
    };
  }, [phone, activeGroupId]);

  /* Page Visibility API — detectar pestaña oculta / pantalla apagada */
  useEffect(() => {
    if (!phone) return;

    const handleVisibilityChange = () => {
      if (document.hidden) {
        // Pestaña oculta o pantalla apagada → marcar como ausente
        socket.emit("user_away");
        console.log("😴 Pestaña oculta, marcando como ausente...");
      } else {
        // Pestaña visible → verificar conexión y volver
        if (socket.connected) {
          socket.emit("user_back");
        } else {
          // Si se desconectó estando en background, reconectar
          socket.connect();
        }
        console.log("👁️ Pestaña visible, verificando conexión...");
      }
    };

    document.addEventListener("visibilitychange", handleVisibilityChange);

    return () => {
      document.removeEventListener("visibilitychange", handleVisibilityChange);
    };
  }, [phone]);

  /* Heartbeat — verificar conexión cada 30s */
  useEffect(() => {
    if (!phone) return;

    const interval = setInterval(() => {
      if (!socket.connected) {
        console.log("💔 Socket no conectado, intentando reconectar...");
        socket.connect();
      }
    }, 30000);

    return () => clearInterval(interval);
  }, [phone]);

  /* Al abrir un chat, mostrar una sola vez el último mensaje cargado.
     Los mensajes nuevos no deben cambiar la posición que eligió el usuario. */
  useEffect(() => {
    const target = initialScrollTargetRef.current;
    const messageCount = activeId
      ? currentMsgs.length
      : activeGroupId
        ? (activeGroupMessages ?? []).length
        : 0;

    if (!target || (messageCount === 0 && !target.historyLoaded)) return;
    if (
      (target.type === "contact" && target.id !== activeId) ||
      (target.type === "group" && target.id !== activeGroupId)
    ) {
      return;
    }

    const frame = requestAnimationFrame(() => {
      if (messagesContainerRef.current) {
        messagesContainerRef.current.scrollTop =
          messagesContainerRef.current.scrollHeight;
      }
      if (
        initialScrollTargetRef.current === target &&
        target.historyLoaded
      ) {
        initialScrollTargetRef.current = null;
      }
    });

    return () => cancelAnimationFrame(frame);
  }, [
    activeId,
    activeGroupId,
    currentMsgs.length,
    activeContactMessages,
    activeGroupMessages,
  ]);

  useEffect(() => {
    const target = incomingScrollRef.current;
    const messageCount = target?.type === "group"
      ? (groupMessages[target.id] ?? []).length
      : activeId
        ? currentMsgs.length
        : 0;

    if (!target || messageCount <= target.messageCount) return;
    if (
      (target.type === "contact" && target.id !== activeId) ||
      (target.type === "group" && target.id !== activeGroupId)
    ) {
      return;
    }

    const frame = requestAnimationFrame(() => {
      messagesContainerRef.current?.scrollTo({
        top: messagesContainerRef.current.scrollHeight,
        behavior: "smooth",
      });
      incomingScrollRef.current = null;
    });

    return () => cancelAnimationFrame(frame);
  }, [activeId, activeGroupId, currentMsgs.length, groupMessages]);

  useEffect(() => {
    const isContactTyping = Boolean(activeId && (typing || editing));
    const isGroupTyping = Boolean(
      activeGroupId &&
      (
        Object.keys(groupTypingUsers).some((key) =>
          key.startsWith(`${activeGroupId}_`),
        ) ||
        Object.keys(groupEditingUsers).some((key) =>
          key.startsWith(`${activeGroupId}_`),
        )
      ),
    );

    if (!isContactTyping && !isGroupTyping) return;

    const frame = requestAnimationFrame(() => {
      messagesContainerRef.current?.scrollTo({
        top: messagesContainerRef.current.scrollHeight,
        behavior: "smooth",
      });
    });

    return () => cancelAnimationFrame(frame);
  }, [
    activeId,
    activeGroupId,
    typing,
    editing,
    groupTypingUsers,
    groupEditingUsers,
  ]);

  useEffect(() => {
    const target = outgoingScrollRef.current;
    const messageCount = target?.type === "group"
      ? (groupMessages[target.id] ?? []).length
      : activeId
        ? currentMsgs.length
        : 0;

    if (!target || messageCount <= target.messageCount) return;
    if (
      (target.type === "contact" && target.id !== activeId) ||
      (target.type === "group" && target.id !== activeGroupId)
    ) {
      return;
    }

    const frame = requestAnimationFrame(() => {
      if (messagesContainerRef.current) {
        messagesContainerRef.current.scrollTo({
          top: messagesContainerRef.current.scrollHeight,
          behavior: "smooth",
        });
      }
      outgoingScrollRef.current = null;
    });

    return () => cancelAnimationFrame(frame);
  }, [activeId, activeGroupId, currentMsgs.length, groupMessages]);

  useEffect(() => {
    setSavedContact(false);
    setContactModalOpen(false);
    setTyping(false);
  }, [activeContact?.phone]);

  useEffect(() => {
    return () => {
      clearTimeout(typingTimeoutRef.current);
    };
  }, []);

  /* ── Scroll infinito: cargar más mensajes al hacer scroll arriba ── */
  const loadMoreMessages = () => {
    if (!activeId || loadingMore || !hasMoreMessages) return;

    const currentCount = messages[activeId]?.length || 0;
    setLoadingMore(true);

    socket.emit("load_history", {
      senderPhone: phone,
      receiverPhone: activeId,
      offset: currentCount,
      limit: 500,
    });
  };

  const handleScrollMessages = (e) => {
    if (e.target.scrollTop === 0 && hasMoreMessages && !loadingMore) {
      const prevScrollHeight = e.target.scrollHeight;
      loadMoreMessages();
      // Mantener posición después de cargar
      setTimeout(() => {
        if (messagesContainerRef.current) {
          const newScrollHeight = messagesContainerRef.current.scrollHeight;
          messagesContainerRef.current.scrollTop = newScrollHeight - prevScrollHeight;
        }
      }, 800);
    }
  };

  /* Al abrir conversación: emitir load_history */
  const openContact = (contact) => {
    setPendingFiles([]);
    setContactActionsOpen(false);
    setContactModalOpen(false);
    setActiveId(contact.phone);
    setActiveGroupId(null);
    initialScrollTargetRef.current = {
      type: "contact",
      id: contact.phone,
      historyLoaded: false,
    };
    activeIdRef.current = contact.phone; // actualizar ref inmediatamente
    activeGroupIdRef.current = null;
    incomingScrollRef.current = null;
    console.log(`📂 openContact: phone=${contact.phone}, activeIdRef=${activeIdRef.current}`);
    setSidebarOpen(false);
    setHasMoreMessages(false);
    setLoadingMore(false);
    setContacts((prev) =>
      prev.map((c) => (c.phone === contact.phone ? { ...c, unread: 0 } : c)),
    );

    const verifyActive = onlineUsersRef.current.includes(contact.phone);

    console.log(contact);

    console.log(onlineUsers);

    if (verifyActive) {
      setContacts((prev) =>
        prev.map((c) =>
          c.phone === contact.phone ? { ...c, status: "online" } : c,
        ),
      );
    } else if (!verifyActive) {
      setContacts((prev) =>
        prev.map((c) =>
          c.phone === contact.phone ? { ...c, status: "offline" } : c,
        ),
      );

      // Obtener el último visto del usuario si está offline
      socket.emit("get_user_status", {
        userPhone: contact.phone,
      });
    }

    socket.emit("load_history", {
      senderPhone: phone,
      receiverPhone: contact.phone,
      limit: 500,
    });

    setTimeout(() => inputRef.current?.focus(), 50);
  };

  /* Al abrir conversación de grupo */
  const openGroup = (group) => {
    setPendingFiles([]);
    setContactActionsOpen(false);
    setActiveGroupId(group.groupId);
    initialScrollTargetRef.current = {
      type: "group",
      id: group.groupId,
      historyLoaded: false,
    };
    activeGroupIdRef.current = group.groupId;
    setActiveId(null);
    activeIdRef.current = null;
    incomingScrollRef.current = null;
    setSidebarOpen(false);
    setGroupInfoPanelOpen(false);
    setShowReadersFor(null);
    setHasMoreMessages(false);
    setLoadingMore(false);

    // Resetear unread
    setGroups((prev) =>
      prev.map((g) => (g.groupId === group.groupId ? { ...g, unread: 0 } : g))
    );

    // Unirse a la sala del grupo
    socket.emit("join_group", { groupId: group.groupId });

    // Cargar historial del grupo
    socket.emit("load_group_history", { groupId: group.groupId, limit: 500 });

    // Cargar info del grupo y miembros
    instance
      .get(`/groups/${group.groupId}`)
      .then((res) => {
        if (res.data.success) {
          setGroupInfo(res.data.group);
          setGroupMembers(res.data.members);
          setMyGroupRole(res.data.myRole);
          setMyCanAddMembers(res.data.myCanAddMembers);
        }
      })
      .catch((err) => console.error("Error al obtener info del grupo:", err));

    // Después de cargar historial, marcar mensajes como leídos y traer readers
    setTimeout(() => {
      const msgs = groupMessages[group.groupId] ?? [];
      const unreadIds = msgs
        .filter((m) => m.from !== "me")
        .map((m) => m.id)
        .filter(Boolean);

      if (unreadIds.length > 0) {
        socket.emit("mark_group_as_read", { groupId: group.groupId, messageIds: unreadIds });

        // Traer readers de los mensajes que yo envié
        const myMsgIds = msgs.filter((m) => m.from === "me").map((m) => m.id).filter(Boolean);
        if (myMsgIds.length > 0) {
          fetchGroupReaders(group.groupId, myMsgIds);
        }
      }
    }, 500);

    setTimeout(() => groupInputRef.current?.focus(), 50);
  };

  /* Traer readers de mensajes de grupo */
  const fetchGroupReaders = (groupId, messageIds) => {
    const readersMap = {};
    let completed = 0;

    messageIds.forEach((msgId) => {
      instance.get(`/groups/${groupId}/messages/${msgId}/readers`)
        .then((res) => {
          if (res.data.success) {
            readersMap[msgId] = res.data.readers;
          }
        })
        .catch(() => {})
        .finally(() => {
          completed++;
          if (completed === messageIds.length) {
            setGroupReaders((prev) => ({ ...prev, ...readersMap }));
          }
        });
    });
  };

  /* Enviar mensaje a grupo */
  const sendGroupMessage = () => {
    if (filesLoading) return;
    if ((!groupInput.trim() && pendingFiles.length === 0) || !activeGroupId) return;

    // Si estamos editando un mensaje
    if (editingMsg) {
      if (pendingFiles.length > 0) {
        showToast("Cancela la edición antes de adjuntar un archivo.");
        return;
      }
      // Actualizar localmente INMEDIATAMENTE
      const now = new Date();
      const editedAt = now.toISOString();
      setGroupMessages((prev) => ({
        ...prev,
        [activeGroupId]: (prev[activeGroupId] || []).map((m) =>
          m.id === editingMsg.id ? { ...m, text: groupInput.trim(), editedAt } : m
        ),
      }));
      // Enviar al backend
      socket.emit("edit_message", {
        messageId: editingMsg.id,
        text: groupInput.trim(),
        senderPhone: phone,
        type: "group",
      });
      socket.emit("stop_typing_edit_group", { groupId: activeGroupId, senderPhone: phone });
      setEditingMsg(null);
      setGroupInput("");
      return;
    }

    outgoingScrollRef.current = {
      type: "group",
      id: activeGroupId,
      messageCount: (groupMessages[activeGroupId] ?? []).length,
    };

    if (pendingFiles.length > 0) {
      socket.emit("send_group_message", {
        groupId: activeGroupId,
        senderPhone: phone,
        text: groupInput.trim(),
        type: "file",
        files: pendingFiles,
        replyToId: replyToMsg?.id || undefined,
      });
      setReplyToMsg(null);
      setPendingFiles([]);
    // Si estamos respondiendo a un mensaje
    } else if (replyToMsg) {
      socket.emit("send_group_message", {
        groupId: activeGroupId,
        senderPhone: phone,
        text: groupInput.trim(),
        type: "text",
        replyToId: replyToMsg.id,
      });
      setReplyToMsg(null);
    } else {
      socket.emit("send_group_message", {
        groupId: activeGroupId,
        senderPhone: phone,
        text: groupInput.trim(),
        type: "text",
      });
    }

    setGroupInput("");
  };

  // ── Editar mensaje ────────────────────────────────────────────────
  const startEditMessage = (msg, isGroup) => {
    setEditingMsg({ id: msg.id, text: msg.text, isGroup });
    setMsgContextMenu(null);
    // Cargar el texto actual en el input para editarlo
    if (isGroup) {
      setGroupInput(msg.text);
      setTimeout(() => groupInputRef.current?.focus(), 100);
    } else {
      setInput(msg.text);
      setTimeout(() => inputRef.current?.focus(), 100);
    }
  };

  // ── Eliminar mensaje ──────────────────────────────────────────────
  const deleteMessage = (msg, isGroup) => {
    if (!window.confirm("¿Eliminar este mensaje para todos?")) return;
    socket.emit("delete_message", {
      messageId: msg.id,
      senderPhone: phone,
      type: isGroup ? "group" : "direct",
    });
    setMsgContextMenu(null);
  };

  // ── Responder mensaje ─────────────────────────────────────────────
  const startReply = (msg, isGroup) => {
    const sender = isGroup
      ? (groupMembers.find((m) => m.user_phone === msg.from)?.name || msg.from)
      : (msg.from === "me" ? "Tú" : activeId);
    setReplyToMsg({ id: msg.id, text: msg.text, sender, isGroup });
    setMsgContextMenu(null);
  };

  const cancelReply = () => {
    setReplyToMsg(null);
  };

  /* Enviar imagen a grupo */
  const sendGroupImage = async (files) => {
    if (!activeGroupId || files.length === 0) return;

    for (const file of files) {
      const formData = new FormData();
      formData.append("images", file);

      try {
        const res = await instance.post("/upload/images", formData);
        if (res.data?.success) {
          socket.emit("send_group_message", {
            groupId: activeGroupId,
            senderPhone: phone,
            text: "",
            type: "image",
            images: res.data.urls,
          });
        }
      } catch (err) {
        console.error("Error al subir imagen:", err);
      }
    }
  };

  /* Salir de un grupo */
  const leaveGroup = async (groupId) => {
    try {
      await instance.post(`/groups/${groupId}/leave`);
      setGroups((prev) => prev.filter((g) => g.groupId !== groupId));
      if (activeGroupId === groupId) {
        setActiveGroupId(null);
        activeGroupIdRef.current = null;
        setGroupInfoPanelOpen(false);
      }
    } catch (err) {
      const msg = err.response?.data?.message || "Error al salir del grupo.";
      showToast(msg);
    }
  };

  /* Eliminar grupo */
  const deleteGroup = async (groupId) => {
    try {
      await instance.delete(`/groups/${groupId}`);
      setGroups((prev) => prev.filter((g) => g.groupId !== groupId));
      if (activeGroupId === groupId) {
        setActiveGroupId(null);
        activeGroupIdRef.current = null;
        setGroupInfoPanelOpen(false);
      }
    } catch (err) {
      console.error("Error al eliminar grupo:", err);
    }
  };

  /* Eliminar miembro del grupo */
  const removeGroupMember = async (groupId, memberPhone) => {
    try {
      await instance.delete(`/groups/${groupId}/members/${encodeURIComponent(memberPhone)}`);
      // Notificar por socket
      socket.emit("group_member_removed", { groupId, memberPhone });
      // Recargar miembros
      const res = await instance.get(`/groups/${groupId}`);
      if (res.data.success) {
        setGroupMembers(res.data.members);
      }
    } catch (err) {
      console.error("Error al eliminar miembro:", err);
    }
  };

  /* Cambiar permisos de miembro */
  const toggleMemberPermission = async (groupId, memberPhone, canAdd) => {
    try {
      await instance.put(`/groups/${groupId}/members/${encodeURIComponent(memberPhone)}/permissions`, {
        can_add_members: canAdd,
      });
      // Recargar miembros
      const res = await instance.get(`/groups/${groupId}`);
      if (res.data.success) {
        setGroupMembers(res.data.members);
      }
    } catch (err) {
      console.error("Error al cambiar permisos:", err);
    }
  };

  /* Enviar mensaje real a través de Socket */
  const ensureContactSaved = (contactPhone) => {
    if (!contactPhone) return;
    const exists = contacts.some((c) => c.phone === contactPhone);
    if (exists) return;

    instance
      .post("/contacts", { phone: contactPhone, name: "" })
      .then((res) => {
        if (res.data && res.data.success) {
          const c = res.data.contact;
          setContacts((prev) => {
            if (prev.some((x) => x.phone === c.phone)) return prev;
            return [
              {
                id: c.phone,
                name: c.name || c.phone,
                phone: c.phone,
                accountStatus: c.accountStatus || null,
                isBlockedByMe: false,
                hasReported: false,
                avatar: (c.name || "U").substring(0, 2).toUpperCase(),
                status: onlineUsersRef.current.includes(c.phone)
                  ? "online"
                  : "offline",
                unread: 0,
                lastMsg: "",
                lastMsgFrom: "",
                lastMsgRead: false,
                lastMsgId: null,
                time: "",
                workspace: c.workspace || "personal",
              },
              ...prev,
            ];
          });
        }
      })
      .catch(() => {});
  };

  const sendMessage = () => {
    if (filesLoading) return;
    const text = input.trim();

    if ((!text && pendingFiles.length === 0) || !activeId) return;
    if (activeContact?.isBlockedByMe) {
      showToast("Desbloquea a este usuario para enviarle mensajes.");
      return;
    }

    // Si estamos editando un mensaje
    if (editingMsg) {
      if (pendingFiles.length > 0) {
        showToast("Cancela la edición antes de adjuntar un archivo.");
        return;
      }
      // Actualizar localmente INMEDIATAMENTE
      const now = new Date();
      const editedAt = now.toISOString();
      setMessages((prev) => {
        const newMsgs = { ...prev };
        for (const contactPhone of Object.keys(newMsgs)) {
          newMsgs[contactPhone] = newMsgs[contactPhone].map((m) =>
            m.id === editingMsg.id ? { ...m, text, editedAt } : m
          );
        }
        return newMsgs;
      });
      // Enviar al backend
      socket.emit("edit_message", {
        messageId: editingMsg.id,
        text,
        senderPhone: phone,
        type: "direct",
      });
      socket.emit("stop_typing_edit", { senderPhone: phone, receiverPhone: activeIdRef.current });
      setEditingMsg(null);
      setInput("");
      return;
    }

    outgoingScrollRef.current = {
      type: "contact",
      id: activeId,
      messageCount: currentMsgs.length,
    };

    ensureContactSaved(activeId);

    const clientMessageId = globalThis.crypto?.randomUUID?.()
      || `${Date.now()}-${Math.random().toString(36).slice(2)}`;
    socket.emit("send_message", {
      senderPhone: phone,
      receiverPhone: activeId,
      text,
      ...(pendingFiles.length > 0
        ? { type: "file", files: pendingFiles }
        : {}),
      clientMessageId,
      replyToId: replyToMsg?.id || undefined,
    });
    if (pendingFiles.length > 0) setPendingFiles([]);

    if (replyToMsg) setReplyToMsg(null);

    if (isTypingRef.current) {
      isTypingRef.current = false;
      clearTimeout(typingTimeoutRef.current);
      socket.emit("stop_typing", {
        senderPhone: phone,
        receiverPhone: activeId,
      });
    }

    setInput("");
  };

  const handleKeyDown = (e) => {
    if (
      e.key === "/" &&
      e.currentTarget.value.length === 0 &&
      !e.isComposing &&
      !editingMsg &&
      !e.ctrlKey &&
      !e.metaKey &&
      !e.altKey
    ) {
      e.preventDefault();
      setQuickRepliesOpen(true);
      setAddingReply(false);
      return;
    }
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      sendMessage();
    }
    if (e.key === "Escape" && editingMsg) {
      socket.emit("stop_typing_edit", { senderPhone: phone, receiverPhone: activeIdRef.current });
      setEditingMsg(null);
      setInput("");
    }
  };

  const chooseQuickReply = (text) => {
    if (activeGroupId) {
      setGroupInput(text);
      groupInputRef.current?.focus();
    } else {
      setInput(text);
      inputRef.current?.focus();
    }
    setQuickRepliesOpen(false);
  };

  const saveQuickReply = async () => {
    const text = newReplyText.trim();
    if (!text || savingReply) return;

    setSavingReply(true);
    try {
      const workspace =
        newReplyScope === "general" ? "general" : currentWorkspace;
      const response = await instance.post("/quick-replies", {
        emoji: newReplyEmoji.trim() || "💬",
        text,
        workspace,
      });
      if (!response.data?.success || !response.data.quickReply) {
        throw new Error(response.data?.message || "No se pudo guardar la respuesta rápida.");
      }
      setDbReplies((previous) => [...previous, response.data.quickReply]);
      setNewReplyText("");
      setNewReplyEmoji("💬");
      setAddingReply(false);
      showToast("Respuesta rápida guardada.");
    } catch (saveError) {
      console.error("Error al guardar respuesta rápida:", saveError);
      showToast(
        saveError.response?.data?.message
          || saveError.message
          || "No se pudo guardar la respuesta rápida.",
      );
    } finally {
      setSavingReply(false);
    }
  };

  const deleteQuickReply = async (reply) => {
    try {
      const response = await instance.delete(`/quick-replies/${reply.id}`);
      if (!response.data?.success) {
        throw new Error(response.data?.message || "No se pudo eliminar la respuesta rápida.");
      }
      setDbReplies((previous) => previous.filter((item) => item.id !== reply.id));
      showToast("Respuesta rápida eliminada.");
    } catch (deleteError) {
      console.error("Error al eliminar respuesta rápida:", deleteError);
      showToast(
        deleteError.response?.data?.message
          || deleteError.message
          || "No se pudo eliminar la respuesta rápida.",
      );
    }
  };

  const notifyTyping = () => {
    if (!activeIdRef.current) return;
    const isEditing = !!editingMsg;
    const eventName = isEditing ? "typing_edit" : "typing";
    const stopEventName = isEditing ? "stop_typing_edit" : "stop_typing";
    if (!isTypingRef.current) {
      isTypingRef.current = true;
      socket.emit(eventName, { senderPhone: phone, receiverPhone: activeIdRef.current });
    }
    clearTimeout(typingTimeoutRef.current);
    typingTimeoutRef.current = setTimeout(() => {
      isTypingRef.current = false;
      socket.emit(stopEventName, {
        senderPhone: phone,
        receiverPhone: activeIdRef.current,
      });
    }, 2000);
  };

  /* ── Grabadora de voz ─────────────────────────────────────── */
  const startRecording = async () => {
    let stream;
    try {
      if (!navigator.mediaDevices?.getUserMedia || !window.MediaRecorder) {
        throw new Error("Este navegador no permite grabar mensajes de voz.");
      }

      stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
        },
      });
      const audioTracks = stream.getAudioTracks();
      if (audioTracks.length === 0 || audioTracks.every((track) => !track.enabled)) {
        throw new Error("No se detectó un micrófono disponible.");
      }

      const mimeType = typeof MediaRecorder.isTypeSupported === "function"
        ? [
            "audio/webm;codecs=opus",
            "audio/webm",
            "audio/ogg;codecs=opus",
            "audio/ogg",
            "audio/mp4",
          ].find((candidate) => MediaRecorder.isTypeSupported(candidate))
        : undefined;
      const mediaRecorder = new MediaRecorder(stream, mimeType ? { mimeType } : undefined);
      mediaRecorderRef.current = mediaRecorder;
      const recordingSession = ++recordingSessionRef.current;
      const audioChunks = [];
      audioBlobRef.current = null;
      recordingTargetRef.current = activeGroupIdRef.current
        ? { type: "group", id: activeGroupIdRef.current }
        : activeIdRef.current
          ? { type: "direct", id: activeIdRef.current }
          : null;

      mediaRecorder.ondataavailable = (e) => {
        if (e.data.size > 0) audioChunks.push(e.data);
      };

      mediaRecorder.onstop = () => {
        try {
          if (recordingSession !== recordingSessionRef.current) return;
          const blob = new Blob(audioChunks, {
            type: mediaRecorder.mimeType || mimeType || "audio/webm",
          });
          if (blob.size === 0) {
            recordingTargetRef.current = null;
            showToast("La grabación quedó vacía. Revisa el micrófono e inténtalo de nuevo.");
            return;
          }
          audioBlobRef.current = blob;
          const url = URL.createObjectURL(blob);
          audioObjectUrlRef.current = url;
          setAudioURL(url);
        } finally {
          stream.getTracks().forEach((track) => track.stop());
        }
      };

      mediaRecorder.onerror = (event) => {
        if (recordingSession !== recordingSessionRef.current) return;
        console.error("Error durante la grabación:", event.error);
        stream.getTracks().forEach((track) => track.stop());
        clearInterval(recordingIntervalRef.current);
        setIsRecording(false);
        recordingTargetRef.current = null;
        showToast("Falló la grabación. Comprueba el permiso del micrófono e inténtalo de nuevo.");
      };

      mediaRecorder.start(250);
      setIsRecording(true);
      setRecordingTime(0);
      setAudioURL(null);
      if (audioObjectUrlRef.current) {
        URL.revokeObjectURL(audioObjectUrlRef.current);
        audioObjectUrlRef.current = null;
      }

      recordingIntervalRef.current = setInterval(() => {
        setRecordingTime((p) => p + 1);
      }, 1000);
    } catch (err) {
      stream?.getTracks().forEach((track) => track.stop());
      console.error("No se pudo acceder al micrófono:", err);
      showToast(
        err.name === "NotAllowedError" || err.name === "SecurityError"
          ? "Permite el acceso al micrófono en los permisos del navegador o de la app."
          : err.message || "No se pudo iniciar la grabación.",
      );
    }
  };

  const stopRecording = () => {
    if (
      mediaRecorderRef.current &&
      mediaRecorderRef.current.state !== "inactive"
    ) {
      mediaRecorderRef.current.stop();
    }
    clearInterval(recordingIntervalRef.current);
    setIsRecording(false);
  };

  const cancelRecording = () => {
    recordingSessionRef.current += 1;
    if (
      mediaRecorderRef.current &&
      mediaRecorderRef.current.state !== "inactive"
    ) {
      mediaRecorderRef.current.stop();
    }
    clearInterval(recordingIntervalRef.current);
    audioBlobRef.current = null;
    recordingTargetRef.current = null;
    pendingAudioSendRef.current = false;
    clearTimeout(audioSendTimeoutRef.current);
    setIsAudioLoading(false);
    if (audioObjectUrlRef.current) {
      URL.revokeObjectURL(audioObjectUrlRef.current);
      audioObjectUrlRef.current = null;
    }
    setAudioURL(null);
    setIsRecording(false);
    setRecordingTime(0);
  };

  const sendVoiceMessage = async () => {
    const target = recordingTargetRef.current;
    const blob = audioBlobRef.current;
    if (!blob || !target || isAudioLoading) return;
    const isTargetActive = target.type === "group"
      ? activeGroupIdRef.current === target.id
      : !activeGroupIdRef.current && activeIdRef.current === target.id;
    if (!isTargetActive) {
      showToast("Vuelve al chat donde grabaste el audio para enviarlo.");
      return;
    }
    if (
      target.type === "direct"
      && contacts.find((contact) => contact.phone === target.id)?.isBlockedByMe
    ) {
      showToast("Desbloquea a este usuario para enviarle mensajes.");
      return;
    }
    if (!socket.connected) {
      showToast("No hay conexión. El audio sigue disponible para volver a intentarlo.");
      return;
    }

    setIsAudioLoading(true);
    try {
      const base64 = await new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(reader.result);
        reader.onerror = () => reject(reader.error || new Error("No se pudo leer el audio."));
        reader.readAsDataURL(blob);
      });
      const clientMessageId = globalThis.crypto?.randomUUID?.()
        || `${Date.now()}-${Math.random().toString(36).slice(2)}`;
      pendingAudioSendRef.current = true;
      if (target.type === "group") {
        socket.emit("send_group_message", {
          groupId: target.id,
          senderPhone: phone,
          text: "",
          type: "audio",
          audio: base64,
        });
      } else {
        ensureContactSaved(target.id);
        socket.emit("send_message", {
          senderPhone: phone,
          receiverPhone: target.id,
          text: "",
          type: "audio",
          audio: base64,
          clientMessageId,
        });
      }
      audioSendTimeoutRef.current = setTimeout(() => {
        if (!pendingAudioSendRef.current) return;
        pendingAudioSendRef.current = false;
        setIsAudioLoading(false);
        showToast("No se recibió confirmación. El audio sigue disponible para volver a intentarlo.");
      }, 45000);
    } catch (err) {
      console.error("No se pudo preparar el audio para enviarlo:", err);
      pendingAudioSendRef.current = false;
      clearTimeout(audioSendTimeoutRef.current);
      showToast("No se pudo procesar el audio. Intenta de nuevo.");
      setIsAudioLoading(false);
    }
  };

  useEffect(() => () => {
    clearInterval(recordingIntervalRef.current);
    clearTimeout(audioSendTimeoutRef.current);
    recordingSessionRef.current += 1;
    if (
      mediaRecorderRef.current &&
      mediaRecorderRef.current.state !== "inactive"
    ) {
      mediaRecorderRef.current.stop();
    }
    mediaRecorderRef.current?.stream?.getTracks().forEach((track) => track.stop());
    if (audioObjectUrlRef.current) {
      URL.revokeObjectURL(audioObjectUrlRef.current);
    }
  }, []);

  /* ── Envío de imágenes ──────────────────────────────────── */
  const compressImage = (file, maxWidth = 1024, quality = 0.7) => {
    return new Promise((resolve) => {
      const reader = new FileReader();
      reader.onload = (e) => {
        const img = new Image();
        img.onload = () => {
          const canvas = document.createElement("canvas");
          let w = img.width;
          let h = img.height;
          if (w > maxWidth) {
            h = Math.round((h * maxWidth) / w);
            w = maxWidth;
          }
          canvas.width = w;
          canvas.height = h;
          const ctx = canvas.getContext("2d");
          ctx.drawImage(img, 0, 0, w, h);
          resolve(canvas.toDataURL("image/jpeg", quality));
        };
        img.src = e.target.result;
      };
      reader.readAsDataURL(file);
    });
  };

  const handleImageSelect = (e) => {
    const files = Array.from(e.target.files || []);
    const imageFiles = files.filter((f) => f.type.startsWith("image/"));
    if (imageFiles.length === 0) return;

    const newPreviews = imageFiles.map((file) => compressImage(file));

    Promise.all(newPreviews).then((results) => {
      setImagePreviews((prev) => [...prev, ...results]);
    });

    e.target.value = "";
  };

  const removeImagePreview = (index) => {
    setImagePreviews((prev) => prev.filter((_, i) => i !== index));
  };

  const cancelImages = () => {
    setImagePreviews([]);
  };

  const sendImageMessages = () => {
    if (imagePreviews.length === 0 || !activeId) return;
    if (activeContact?.isBlockedByMe) {
      showToast("Desbloquea a este usuario para enviarle mensajes.");
      return;
    }

    ensureContactSaved(activeId);

    imagePreviews.forEach((img, index) => {
      socket.emit("send_message", {
        senderPhone: phone,
        receiverPhone: activeId,
        text: index === 0 ? input.trim() : "",
        type: "image",
        images: [img],
        clientMessageId: globalThis.crypto?.randomUUID?.()
          || `${Date.now()}-${Math.random().toString(36).slice(2)}`,
      });
    });

    setImagePreviews([]);
    setInput("");
  };

  // ── Enviar archivos ───────────────────────────────────────────────
  const handleFileSelect = (e) => {
    const selectedFiles = Array.from(e.target.files || []);
    e.target.value = "";
    if (selectedFiles.length === 0) return;
    if (editingMsg) {
      showToast("Cancela la edición antes de adjuntar un archivo.");
      return;
    }

    setFilesLoading(true);
    Promise.all(
      selectedFiles.map((file) => new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve({
          name: file.name,
          base64: reader.result,
          size: file.size,
          mimeType: file.type,
        });
        reader.onerror = () => reject(reader.error || new Error("No se pudo leer el archivo."));
        reader.readAsDataURL(file);
      })),
    )
      .then((files) => setPendingFiles((current) => [...current, ...files]))
      .catch((err) => {
        console.error("No se pudieron preparar los archivos:", err);
        showToast("No se pudieron cargar los archivos seleccionados.");
      })
      .finally(() => setFilesLoading(false));
  };

  const removePendingFile = (index) => {
    setPendingFiles((files) => files.filter((_, fileIndex) => fileIndex !== index));
  };

  const formatFileSize = (bytes) => {
    if (!bytes) return "";
    if (bytes < 1024) return bytes + " B";
    if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + " KB";
    return (bytes / (1024 * 1024)).toFixed(1) + " MB";
  };

  const handleSaveContactToSession = () => {
    if (!activeContact) return;

    const displayName = contactModalName.trim();

    setSavingContact(true);
    instance
      .post("/contacts", {
        phone: activeContact.phone,
        name: displayName,
        workspace: contactModalWorkspace,
      })
      .then((res) => {
        if (res.data && res.data.success) {
          setSavedContact(true);
          setContactModalOpen(false);
          setContacts((prev) =>
            prev.map((c) =>
              c.phone === activeContact.phone
                ? {
                    ...c,
                    name: displayName || c.name || c.phone,
                    avatar: (displayName || c.name || "U")
                      .substring(0, 2)
                      .toUpperCase(),
                    status: c.status || "offline",
                    lastSeen: c.lastSeen || null,
                    workspace: contactModalWorkspace,
                  }
                : c,
            ),
          );
        }
      })
      .catch((err) => {
        console.error("Error al guardar contacto en la sesión:", err);
      })
      .finally(() => setSavingContact(false));
  };

  const handleContactSafetyAction = async (action, reason = "") => {
    if (!activeContact) return;

    setContactSafetyError("");
    setContactSafetySaving(true);
    const path = `/contacts/${encodeURIComponent(activeContact.phone)}`;
    try {
      if (action === "block") {
        await instance.patch(`${path}/block`, { reason });
        setContacts((current) =>
          current.map((contact) =>
            contact.phone === activeContact.phone
              ? { ...contact, isBlockedByMe: true }
              : contact,
          ),
        );
        showToast("Usuario bloqueado. Ya no podrán enviarse mensajes.");
      } else if (action === "unblock") {
        await instance.delete(`${path}/block`);
        setContacts((current) =>
          current.map((contact) =>
            contact.phone === activeContact.phone
              ? { ...contact, isBlockedByMe: false }
              : contact,
          ),
        );
        showToast("Usuario desbloqueado.");
      } else if (action === "report") {
        await instance.post(`${path}/reports`, { reason });
        setContacts((current) =>
          current.map((contact) =>
            contact.phone === activeContact.phone
              ? { ...contact, hasReported: true }
              : contact,
          ),
        );
        showToast("Reporte enviado. Gracias por avisarnos.");
      }
      setContactSafetyError("");
      setContactSafetyDialogAction(null);
      setContactSafetyReason("");
      setContactActionsOpen(false);
    } catch (err) {
      console.error("No se pudo completar la acción de seguridad:", err);
      const message =
        err.response?.data?.message || "No se pudo completar la acción. Intenta de nuevo.";
      setContactSafetyError(message);
      showToast(message);
    } finally {
      setContactSafetySaving(false);
    }
  };

  const openContactModal = () => {
    if (!activeContact) return;
    setContactModalName(
      activeContact.name && activeContact.name !== activeContact.phone
        ? activeContact.name
        : "",
    );
    setContactModalWorkspace(activeContact.workspace || "personal");
    setContactModalOpen(true);
  };

  const handleContextMenu = (e, item) => {
    e.preventDefault();
    setContextMenu({
      x: e.clientX,
      y: e.clientY,
      type: item.isGroup ? "group" : "contact",
      contact: item,
    });
  };

  const handleWorkspaceContextMenu = (e, workspaceId) => {
    e.preventDefault();
    setContextMenu({
      x: e.clientX,
      y: e.clientY,
      type: "workspace",
      workspaceId,
    });
  };

  useEffect(() => {
    if (!contextMenu) return;
    const handleClick = (e) => {
      if (!e.target.closest(".sw-context-menu")) {
        setContextMenu(null);
      }
    };
    document.addEventListener("click", handleClick);
    return () => document.removeEventListener("click", handleClick);
  }, [contextMenu]);

  const moveContactToWorkspace = (contact, newWorkspaceId) => {
    if (contact.workspace === newWorkspaceId) {
      setContextMenu(null);
      return;
    }
    instance
      .post("/contacts", {
        phone: contact.phone,
        name: contact.phone === phone
          ? `${contact.name || contact.phone} (Yo)`
          : contact.name,
        workspace: newWorkspaceId,
      })
      .then((res) => {
        if (res.data && res.data.success) {
          setContacts((prev) =>
            prev.map((c) =>
              c.phone === contact.phone
                ? { ...c, workspace: newWorkspaceId }
                : c,
            ),
          );
        }
      })
      .catch((err) => console.error("Error al mover contacto:", err))
      .finally(() => setContextMenu(null));
  };

  const moveGroupToWorkspace = (group, newWorkspaceId) => {
    if (group.workspace === newWorkspaceId) {
      setContextMenu(null);
      return;
    }
    instance
      .put(`/groups/${group.groupId}`, {
        workspace: newWorkspaceId,
      })
      .then((res) => {
        if (res.data && res.data.success) {
          setGroups((prev) =>
            prev.map((g) =>
              g.groupId === group.groupId
                ? { ...g, workspace: newWorkspaceId }
                : g,
            ),
          );
        }
      })
      .catch((err) => console.error("Error al mover grupo:", err))
      .finally(() => setContextMenu(null));
  };

  const deleteContact = (contact) => {
    if (!contact || !contact.phone) return;
    setContextMenu(null);
    setDeleteContactTarget(contact);
    setDeleteConfirmOpen(true);
  };

  const handleLeaveGroup = (group) => {
    if (!group || !group.groupId) return;
    setContextMenu(null);
    setLeaveGroupTarget(group);
    setLeaveGroupConfirmOpen(true);
  };

  const confirmLeaveGroup = () => {
    if (!leaveGroupTarget) return;
    setLeaveGroupConfirmOpen(false);
    leaveGroup(leaveGroupTarget.groupId);
    setLeaveGroupTarget(null);
  };

  const confirmDeleteContact = () => {
    if (!deleteContactTarget) return;

    instance
      .delete("/contacts", { data: { phone: deleteContactTarget.phone } })
      .then((res) => {
        if (res.data && res.data.success) {
          setContacts((prev) => prev.filter((c) => c.phone !== deleteContactTarget.phone));
          
          if (activeId === deleteContactTarget.phone) {
            setActiveId(null);
            activeIdRef.current = null;
            setSidebarOpen(true);
          }
        }
      })
      .catch((err) => console.error("Error al eliminar contacto:", err))
      .finally(() => {
        setDeleteConfirmOpen(false);
        setDeleteContactTarget(null);
      });
  };

  // Iniciar conversación verificando si existe el número
  const handleStartChat = (e) => {
    e.preventDefault();
    if (!newPhone.trim()) return;

    setCheckingContact(true);
    setModalError("");

    const fullPhone = `${newCountry.code}${newPhone.trim()}`;

    instance
      .post("/contacts", { phone: fullPhone, name: newContactName })
      .then((res) => {
        setCheckingContact(false);
        if (res.data && res.data.success) {
          const contact = res.data.contact;

          // Verificar si ya está en la lista de contactos local
          const exists = contacts.some((c) => c.phone === contact.phone);
          if (!exists) {
            setContacts((prev) => [
              {
                id: contact.phone,
                name: contact.phone === phone
                  ? `${contact.name || contact.phone} (Yo)`
                  : contact.name,
                phone: contact.phone,
                accountStatus: contact.accountStatus || null,
                isBlockedByMe: false,
                hasReported: false,
                avatar: contact.avatar,
                status: onlineUsersRef.current.includes(contact.phone)
                  ? "online"
                  : "offline",
                unread: 0,
                lastMsg: "",
                time: "",
              },
              ...prev,
            ]);
          } else {
            // Si ya existe, actualizamos su nombre en la lista local por si cambió
            setContacts((prev) =>
              prev.map((c) =>
                c.phone === contact.phone
                  ? {
                      ...c,
                      name: contact.name,
                      avatar: contact.avatar,
                    }
                  : c,
              ),
            );
          }

          // Abrir conversación
          setPendingFiles([]);
          setActiveId(contact.phone);
          setActiveGroupId(null);
          initialScrollTargetRef.current = {
            type: "contact",
            id: contact.phone,
            historyLoaded: false,
          };
          activeIdRef.current = contact.phone;
          activeGroupIdRef.current = null;
          socket.emit("load_history", {
            senderPhone: phone,
            receiverPhone: contact.phone,
            limit: 500,
          });

          // Resetear estados y cerrar modal
          setNewPhone("");
          setNewContactName("");
          setModalError("");
          setModalOpen(false);
        }
      })
      .catch((err) => {
        setCheckingContact(false);
        setModalError(
          err.response?.data?.message ||
            "Error al verificar el número de teléfono.",
        );
      });
  };

  // Contactos filtrados por workspace actual + grupos
  const workspaceFiltered = [
    ...contacts.filter((c) => c.workspace === currentWorkspace || c.workspace === "global"),
    ...groups.filter((g) => g.workspace === currentWorkspace || g.workspace === "global"),
  ].sort((a, b) => {
    const aTime = a.lastMessageAt ? new Date(a.lastMessageAt).getTime() : 0;
    const bTime = b.lastMessageAt ? new Date(b.lastMessageAt).getTime() : 0;
    return bTime - aTime;
  });

  const saveNotificationSettings = async (workspace, settings) => {
    if (savingNotificationSettings) return;
    setSavingNotificationSettings(true);
    setNotificationSettingsError("");

    try {
      const res = await instance.post("/notification-settings", {
        workspace,
        enabled: settings.enabled,
        days: settings.days,
        startTime: settings.startTime,
        endTime: settings.endTime,
        timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone,
      });

      if (res.data?.success) {
        setNotificationSettings((prev) => ({
          ...prev,
          ...res.data.notificationSettings,
        }));
        setNotificationsPanelOpen(false);
        if (returnToSettings) {
          setReturnToSettings(false);
          setSettingsOpen(true);
        }
      } else {
        setNotificationSettingsError(
          res.data?.message || "No se pudieron guardar los ajustes.",
        );
      }
    } catch (err) {
      console.error(
        "Error al guardar la configuración de notificaciones:",
        err,
      );
      setNotificationSettingsError(
        err.response?.data?.message || "No se pudieron guardar los ajustes. Inténtalo de nuevo.",
      );
    } finally {
      setSavingNotificationSettings(false);
    }
  };

  const updateNotificationSetting = (changes) => {
    setNotificationSettingsError("");
    setNotificationSettings((prev) => ({
      ...prev,
      [currentWorkspace]: {
        ...currentNotificationSettings,
        ...changes,
      },
    }));
  };

  const toggleNotificationDay = (day) => {
    const currentDays = currentNotificationSettings.days || [];
    const nextDays = currentDays.includes(day)
      ? currentDays.filter((d) => d !== day)
      : [...currentDays, day];

    updateNotificationSetting({ days: nextDays });
  };

  const currentNotificationSettings = notificationSettings[
    currentWorkspace
  ] || {
    enabled: true,
    days: [...NOTIFICATION_DEFAULTS[currentWorkspace].days],
    startTime: NOTIFICATION_DEFAULTS[currentWorkspace].startTime,
    endTime: NOTIFICATION_DEFAULTS[currentWorkspace].endTime,
  };

  const filtered = workspaceFiltered.filter(
    (c) =>
      (conversationFilter === "all" || c.unread > 0) &&
      (c.name.toLowerCase().includes(search.toLowerCase()) ||
        (c.phone && c.phone.includes(search))),
  );
  const totalUnread = workspaceFiltered.reduce((s, c) => s + c.unread, 0);
  const contactButtonLabel =
    activeContact &&
    activeContact.name &&
    activeContact.name !== activeContact.phone
      ? "Editar"
      : "Agregar";

  const typingIndicator = (label = "escribiendo") => (
    <span className="sw-typing-indicator" aria-label={label}>
      <span className="sw-typing-label">{label}</span>
      <span className="sw-typing-dots" aria-hidden="true">
        <i />
        <i />
        <i />
      </span>
    </span>
  );

  const formatRecordingTime = (secs) => {
    const m = String(Math.floor(secs / 60)).padStart(2, "0");
    const s = String(secs % 60).padStart(2, "0");
    return `${m}:${s}`;
  };

  // Contactos y grupos guardados agrupados por workspace
  const savedContactsByWorkspace = WORKSPACES.map((ws) => ({
    ...ws,
    items: [
      ...contacts.filter((c) => c.workspace === ws.id),
      ...groups.filter((g) => g.workspace === ws.id),
    ].filter(
      (c) =>
        c.name.toLowerCase().includes(search.toLowerCase()) ||
        (c.phone && c.phone.includes(search)),
    ),
  })).filter((ws) => ws.items.length > 0);

  // Formatear tiempo de última conexión
  const formatLastSeen = (lastSeenDate) => {
    if (!lastSeenDate) return "hace poco";

    const last = new Date(lastSeenDate);
    const now = new Date();
    const diffMs = now - last;
    const diffMins = Math.floor(diffMs / 60000);
    const diffHours = Math.floor(diffMs / 3600000);
    const diffDays = Math.floor(diffMs / 86400000);

    if (diffMins < 1) return "hace un momento";
    if (diffMins < 60) return `hace ${diffMins}m`;
    if (diffHours < 24) return `hace ${diffHours}h`;
    if (diffDays < 7) return `hace ${diffDays}d`;

    return last.toLocaleDateString("es-CO");
  };

  // Mostrar errores en UI
  // Efecto para reproducción automática y sincronizada de audio
  useEffect(() => {
    if (currentlyPlayingAudioUrl && audioRef.current) {
      const playPromise = audioRef.current.play();
      if (playPromise !== undefined) {
        playPromise
          .then(() => {
            setIsPlaying(true);
          })
          .catch((err) => {
            if (err.name === "AbortError") {
              // Interrumpido por una nueva carga de audio, no es un error crítico
              return;
            }
            console.warn(
              "Reproducción de audio bloqueada o interrumpida:",
              err,
            );
            setIsPlaying(false);
          });
      }
    }
  }, [currentlyPlayingAudioUrl]);

  // Stop playback when this view is unmounted or the browser reloads.
  useEffect(() => {
    const stopPlayback = () => {
      const audio = audioRef.current;
      if (!audio) return;
      audio.pause();
      audio.removeAttribute("src");
      audio.load();
    };

    window.addEventListener("beforeunload", stopPlayback);
    window.addEventListener("pagehide", stopPlayback);
    return () => {
      window.removeEventListener("beforeunload", stopPlayback);
      window.removeEventListener("pagehide", stopPlayback);
      stopPlayback();
    };
  }, []);

  const formatAudioTime = (seconds) => {
    if (!seconds || isNaN(seconds) || !isFinite(seconds)) return "0:00";
    const mins = Math.floor(seconds / 60);
    const secs = Math.floor(seconds % 60);
    return `${mins}:${secs < 10 ? "0" : ""}${secs}`;
  };

  const handleWaveformClick = (e, msgAudio) => {
    e.stopPropagation();
    const rect = e.currentTarget.getBoundingClientRect();
    const clickX = e.clientX - rect.left;
    const width = rect.width;
    if (width <= 0) return;
    const ratio = Math.max(0, Math.min(1, clickX / width));

    if (currentlyPlayingAudioUrl !== msgAudio) {
      setCurrentlyPlayingAudioUrl(msgAudio);
      setTimeout(() => {
        if (audioRef.current && audioRef.current.duration) {
          const targetTime = ratio * audioRef.current.duration;
          audioRef.current.currentTime = targetTime;
          setAudioCurrentTime(targetTime);
        }
      }, 150);
    } else if (audioRef.current && audioRef.current.duration) {
      const targetTime = ratio * audioRef.current.duration;
      audioRef.current.currentTime = targetTime;
      setAudioCurrentTime(targetTime);
    }
  };

  const handleTranscribeAudio = async (msgId, audioUrl) => {
    if (!msgId) return;

    if (transcriptions[msgId]?.text) {
      // Toggle ocultar transcripción
      setTranscriptions((prev) => ({
        ...prev,
        [msgId]: null,
      }));
      return;
    }

    setTranscriptions((prev) => ({
      ...prev,
      [msgId]: { loading: true, text: null, error: null },
    }));

    try {
      // Use the shared axios client so its interceptor sends the authenticated JWT.
      // Las transcripciones se encolan en el backend (una a la vez), así que el
      // timeout debe cubrir la espera en cola + la inferencia local.
      const { data } = await instance.post(
        "/transcribe",
        { audioUrl },
        { timeout: 600000 },
      );

      if (!data?.success || !data.transcription) {
        throw new Error(data?.error || "El backend no devolvió una transcripción válida");
      }

      setTranscriptions((prev) => ({
        ...prev,
        [msgId]: {
          loading: false,
          text: data.transcription,
          rawText: data.rawText,
          words: data.words,
          error: null,
        },
      }));
    } catch (err) {
      const errorMessage =
        err.response?.data?.error ||
        err.message ||
        "No se pudo transcribir el audio.";
      console.error("Error transcribiendo audio:", err);
      setTranscriptions((prev) => ({
        ...prev,
        [msgId]: { loading: false, text: null, error: errorMessage },
      }));
    }
  };

  const handleProfilePicChange = async (e) => {
    const file = e.target.files[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onloadend = async () => {
      const base64 = reader.result;
      try {
        const res = await instance.post("/profile/picture", {
          imageBase64: base64,
        });
        if (res.data.success) {
          setUserProfilePic(res.data.profile_pic);
        }
      } catch (err) {
        console.error("Error subiendo foto de perfil", err);
      }
    };
    reader.readAsDataURL(file);
  };

  const toggleAudioPlayback = (audioUrl) => {
    if (!audioUrl) return;

    if (currentlyPlayingAudioUrl === audioUrl) {
      if (audioRef.current) {
        if (audioRef.current.paused) {
          const playPromise = audioRef.current.play();
          if (playPromise !== undefined) {
            playPromise.catch((err) => {
              if (err.name === "AbortError") return;
              console.warn("Error al reanudar audio:", err);
              setIsPlaying(false);
            });
          }
        } else {
          audioRef.current.pause();
        }
      }
    } else {
      if (audioRef.current) {
        audioRef.current.pause();
        audioRef.current.currentTime = 0;
      }
      setCurrentlyPlayingAudioUrl(audioUrl);
    }
  };

  const renderRecordingBar = () => (
    <div className="sw-recording-bar">
      <button
        className="sw-recording-cancel"
        onClick={cancelRecording}
        title="Cancelar"
        disabled={isAudioLoading}
      >
        <svg
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2.5"
          strokeLinecap="round"
          strokeLinejoin="round"
          width="18"
          height="18"
        >
          <line x1="18" y1="6" x2="6" y2="18" />
          <line x1="6" y1="6" x2="18" y2="18" />
        </svg>
      </button>

      <div className="sw-recording-indicator">
        <span className="sw-recording-dot" />
        <span className="sw-recording-time">
          {formatRecordingTime(recordingTime)}
        </span>
      </div>

      {isRecording && (
        <div className="sw-recording-bars">
          {Array.from({ length: 20 }, (_, i) => (
            <span key={i} className="sw-recording-bar-item" />
          ))}
        </div>
      )}

      {audioURL && (
        <audio
          src={audioURL}
          controls
          className="sw-recording-preview"
          onError={(event) => {
            console.error(
              "No se pudo reproducir la grabación:",
              event.currentTarget.error,
            );
            showToast("No se pudo reproducir la grabación.");
          }}
        />
      )}

      <button
        className="sw-recording-send"
        onClick={isRecording ? stopRecording : sendVoiceMessage}
        title={isRecording ? "Detener" : isAudioLoading ? "Enviando..." : "Enviar"}
        disabled={isAudioLoading}
      >
        {isRecording ? (
          <svg
            viewBox="0 0 24 24"
            fill="currentColor"
            width="18"
            height="18"
          >
            <rect x="6" y="6" width="12" height="12" rx="2" />
          </svg>
        ) : (
          <svg
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.5"
            strokeLinecap="round"
            strokeLinejoin="round"
            width="18"
            height="18"
          >
            <line x1="22" y1="2" x2="11" y2="13" />
            <polygon points="22 2 15 22 11 13 2 9 22 2" />
          </svg>
        )}
      </button>
    </div>
  );

  return (
    <div className="sw-app">
      {/* ── Sidebar ──────────────────────────────── */}
      <aside className={`sw-sidebar ${sidebarOpen ? "open" : ""}`}>
        {/* Header de marca */}
        <div className="sw-sidebar-header">
          <div className="sw-brand">
            <div className="sw-brand-icon">
              <svg
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.5"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <path d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5z" />
              </svg>
            </div>
            <div>
              <h1 className="sw-brand-name">Switchear</h1>
              <p className="sw-brand-tag">Comunicación</p>
            </div>
          </div>
          <div className="sw-header-actions">
            <button
              className="sw-compose-btn"
              type="button"
              onClick={() => setModalOpen(true)}
              title="Iniciar una conversación"
            >
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M12 20h9" />
                <path d="M16.5 3.5a2.12 2.12 0 0 1 3 3L7 19l-4 1 1-4Z" />
              </svg>
              <span>Nuevo</span>
            </button>
            <div className="sw-theme-menu-wrap" ref={themeMenuRef}>
              <button
                className="sw-icon-btn sw-theme-toggle"
                type="button"
                title={`Tema: ${THEMES.find((t) => t.id === theme)?.name}`}
                aria-label="Elegir tema"
                aria-expanded={themeMenuOpen}
                aria-haspopup="menu"
                onClick={() => setThemeMenuOpen((open) => !open)}
              >
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <path d="M12 3a9 9 0 1 0 0 18c1.1 0 2-.9 2-2 0-.5-.2-1-.5-1.3-.3-.3-.5-.8-.5-1.3 0-1.1.9-2 2-2h2.4a3.6 3.6 0 0 0 3.6-3.6C21 6.6 17 3 12 3z" />
                  <circle cx="7.5" cy="11" r="1" />
                  <circle cx="10" cy="7" r="1" />
                  <circle cx="15" cy="7" r="1" />
                </svg>
              </button>
              {themeMenuOpen && (
                <div className="sw-theme-popover" role="menu" aria-label="Temas">
                  {THEMES.map((t) => (
                    <button
                      key={t.id}
                      type="button"
                      role="menuitemradio"
                      aria-checked={theme === t.id}
                      className={`sw-theme-popover-item ${theme === t.id ? "active" : ""}`}
                      onClick={() => { setTheme(t.id); setThemeMenuOpen(false); }}
                    >
                      <span className="sw-theme-dot" style={{ background: t.preview.bg, borderColor: t.preview.accent }}>
                        <i style={{ background: t.preview.accent }} />
                      </span>
                      <span>{t.name}</span>
                    </button>
                  ))}
                </div>
              )}
            </div>
            <div
              className="sw-menu-container"
              ref={menuRef}
            >
              <button
                className="sw-icon-btn"
                title="Menú"
                type="button"
                onClick={() => setMenuOpen((open) => !open)}
                aria-expanded={menuOpen}
                aria-haspopup="menu"
              >
                <svg
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <line x1="3" y1="12" x2="21" y2="12" />
                  <line x1="3" y1="6" x2="21" y2="6" />
                  <line x1="3" y1="18" x2="21" y2="18" />
                </svg>
              </button>

              {menuOpen && (
                <div className="sw-dropdown-menu">
                  <button
                    className="sw-dropdown-item"
                    onClick={() => {
                      setMenuOpen(false);
                      setModalOpen(true);
                    }}
                  >
                    <svg
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    >
                      <path d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5z" />
                    </svg>
                    <span>Enviar mensaje</span>
                  </button>
                  <button
                    className="sw-dropdown-item"
                    onClick={() => {
                      setMenuOpen(false);
                      setCreateGroupModalOpen(true);
                    }}
                  >
                    <svg
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    >
                      <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" />
                      <circle cx="9" cy="7" r="4" />
                      <line x1="19" y1="8" x2="19" y2="14" />
                      <line x1="22" y1="11" x2="16" y2="11" />
                    </svg>
                    <span>Crear grupo</span>
                  </button>
                  <button
                    className="sw-dropdown-item"
                    onClick={() => {
                      setMenuOpen(false);
                      setSettingsOpen(true);
                    }}
                  >
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                      <circle cx="12" cy="12" r="3" />
                      <path d="M19.4 15a1.7 1.7 0 0 0 .34 1.88l.06.06-1.7 1.7-.06-.06a1.7 1.7 0 0 0-1.88-.34 1.7 1.7 0 0 0-1.03 1.56V20h-2.4v-.2a1.7 1.7 0 0 0-1.03-1.56 1.7 1.7 0 0 0-1.88.34l-.06.06-1.7-1.7.06-.06A1.7 1.7 0 0 0 8.46 15a1.7 1.7 0 0 0-1.56-1.03H6v-2.4h.9A1.7 1.7 0 0 0 8.46 10a1.7 1.7 0 0 0-.34-1.88l-.06-.06 1.7-1.7.06.06a1.7 1.7 0 0 0 1.88.34A1.7 1.7 0 0 0 12.73 5.2V5h2.4v.2a1.7 1.7 0 0 0 1.03 1.56 1.7 1.7 0 0 0 1.88-.34l.06-.06 1.7 1.7-.06.06A1.7 1.7 0 0 0 19.4 10a1.7 1.7 0 0 0 1.56 1.03h.9v2.4h-.9A1.7 1.7 0 0 0 19.4 15Z" />
                    </svg>
                    <span>Configuración</span>
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Selector de Espacio de Trabajo ──────────────────────────────────── */}
        <div className="sw-workspace-switcher">
          <button
            className="sw-workspace-btn"
            onClick={() => setWorkspaceMenuOpen(!workspaceMenuOpen)}
            onContextMenu={(e) =>
              handleWorkspaceContextMenu(e, currentWorkspace)
            }
            title="Cambiar espacio de trabajo"
          >
            <span className="sw-workspace-icon">
              {WORKSPACES.find((w) => w.id === currentWorkspace)?.icon}
            </span>
            <span className="sw-workspace-name">
              {WORKSPACES.find((w) => w.id === currentWorkspace)?.name}
            </span>
            <svg
              className="sw-workspace-chevron"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <polyline points="6 9 12 15 18 9" />
            </svg>
          </button>

          {workspaceMenuOpen && (
            <div className="sw-workspace-dropdown">
              {WORKSPACES.map((ws) => (
                <button
                  key={ws.id}
                  className={`sw-workspace-option ${currentWorkspace === ws.id ? "active" : ""}`}
                  data-workspace={ws.id}
                  onClick={() => {
                    setCurrentWorkspace(ws.id);
                    setWorkspaceMenuOpen(false);
                  }}
                >
                  <span className="sw-workspace-option-icon">{ws.icon}</span>
                  <span className="sw-workspace-option-name">{ws.name}</span>
                  {currentWorkspace === ws.id && (
                    <svg
                      className="sw-workspace-check"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    >
                      <polyline points="20 6 9 17 4 12" />
                    </svg>
                  )}
                </button>
              ))}
            </div>
          )}
        </div>

        <input
          type="file"
          accept="image/*"
          ref={profilePicInputRef}
          onChange={handleProfilePicChange}
          style={{ display: "none" }}
        />
        {settingsOpen && (
          <div className="sw-settings-panel" role="dialog" aria-label="Configuración de la aplicación">
            <div className="sw-settings-header">
              <div>
                <span className="sw-settings-eyebrow">Cuenta y app</span>
                <h2>Configuración</h2>
              </div>
              <button
                type="button"
                className="sw-settings-close"
                onClick={() => setSettingsOpen(false)}
                aria-label="Cerrar configuración"
              >
                ×
              </button>
            </div>
            <div className="sw-settings-profile">
          <div
            className="sw-user-avatar"
            onClick={() => profilePicInputRef.current?.click()}
            style={{ cursor: "pointer", overflow: "hidden" }}
          >
            {userProfilePic ? (
              <img
                src={userProfilePic}
                alt="Perfil"
                style={{ width: "100%", height: "100%", objectFit: "cover" }}
              />
            ) : (
              <svg
                viewBox="0 0 24 24"
                fill="none"
                stroke="white"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                width="20"
                height="20"
              >
                <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" />
                <circle cx="12" cy="7" r="4" />
              </svg>
            )}
            <span className="sw-status-dot online" />
          </div>
          <div className="sw-user-info">
            <span className="sw-user-phone">{phone}</span>
            <span className={`sw-user-status ${socketStatus}`}>
              {socketStatus === "connected"
                ? "● En línea"
                : socketStatus === "connecting"
                  ? "○ Conectando..."
                  : "○ Sin conexión"}
            </span>
          </div>
            </div>
                <div className="sw-settings-actions">
              <button type="button" className="sw-settings-action" onClick={() => { setSettingsOpen(false); setReturnToSettings(true); setWhatsAppManagerOpen(true); }}>
                <span className="sw-settings-action-icon">◉</span>
                <span><strong>WhatsApp</strong><small>Gestionar conexión</small></span>
              </button>
              <button type="button" className="sw-settings-action" onClick={() => { setSettingsOpen(false); setReturnToSettings(true); setNotificationsPanelOpen(true); }}>
                <span className="sw-settings-action-icon">⌁</span>
                <span><strong>Notificaciones</strong><small>Horarios y alertas</small></span>
              </button>
            </div>
            <SecuritySettings phone={phone} />
            <div className="sw-theme-picker">
              <div className="sw-theme-picker-heading">
                <strong>Tema</strong>
                <small>Elige cómo se ve la aplicación</small>
              </div>
              <div className="sw-theme-options" role="radiogroup" aria-label="Tema">
                {THEMES.map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    role="radio"
                    aria-checked={theme === t.id}
                    className={`sw-theme-option ${theme === t.id ? "active" : ""}`}
                    onClick={() => setTheme(t.id)}
                    title={t.description}
                  >
                    <span className="sw-theme-swatch" style={{ background: t.preview.bg }}>
                      <span style={{ background: t.preview.panel }} />
                      <i style={{ background: t.preview.accent }} />
                    </span>
                    <span className="sw-theme-name">{t.name}</span>
                  </button>
                ))}
              </div>
            </div>
            <div className="sw-font-size-control">
              <div className="sw-font-size-heading">
                <div>
                  <strong>Tamaño del texto</strong>
                  <small>Ajusta la lectura de toda la aplicación</small>
                </div>
                <span className="sw-font-size-value">{Math.round(fontScale * 100)}%</span>
              </div>
              <div className="sw-font-size-buttons" role="group" aria-label="Tamaño de letra">
                <button type="button" onClick={() => setFontScale((value) => Math.max(0.9, value - 0.1))} aria-label="Reducir letra">A−</button>
                <input
                  type="range"
                  min="0.9"
                  max="1.3"
                  step="0.1"
                  value={fontScale}
                  onChange={(event) => setFontScale(Number(event.target.value))}
                  aria-label="Tamaño de letra"
                />
                <button type="button" onClick={() => setFontScale((value) => Math.min(1.3, value + 0.1))} aria-label="Aumentar letra">A+</button>
                <button type="button" className="sw-font-size-reset" onClick={() => setFontScale(1.2)} aria-label="Restablecer tamaño">Restablecer</button>
              </div>
            </div>
          <button
            className="sw-settings-logout"
            onClick={() => {
              setSettingsOpen(false);
              setAccountSessionsOpen(true);
            }}
            type="button"
          >
            <svg
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
              <polyline points="16 17 21 12 16 7" />
              <line x1="21" y1="12" x2="9" y2="12" />
            </svg>
            <span>
              <strong>Gestionar cuentas de Switchear</strong>
              <small>Cambiar, agregar o cerrar una sesión</small>
            </span>
          </button>
          </div>
        )}

        {/* Buscador */}
        <div className="sw-search-wrapper">
          <svg
            className="sw-search-icon"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <circle cx="11" cy="11" r="8" />
            <line x1="21" y1="21" x2="16.65" y2="16.65" />
          </svg>
          <input
            type="text"
            className="sw-search"
            placeholder="Buscar conversaciones..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            onInput={(e) => setSearch(e.target.value)}
          />
          {search && (
            <button
              className="sw-search-clear"
              type="button"
              onClick={() => setSearch("")}
              aria-label="Limpiar búsqueda"
            >
              ×
            </button>
          )}
        </div>

        <div className="sw-conversation-toolbar">
          <div className="sw-contacts-label">
            <span>{showSavedContacts ? "Contactos guardados" : "Conversaciones"}</span>
            <span className="sw-count">{showSavedContacts ? savedContactsByWorkspace.reduce((s, ws) => s + ws.items.length, 0) : filtered.length}</span>
          </div>
          {!showSavedContacts && (
            <div className="sw-filter-tabs" role="tablist" aria-label="Filtrar conversaciones">
              <button
                type="button"
                role="tab"
                aria-selected={conversationFilter === "all"}
                className={conversationFilter === "all" ? "active" : ""}
                onClick={() => setConversationFilter("all")}
              >
                Todas
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={conversationFilter === "unread"}
                className={conversationFilter === "unread" ? "active" : ""}
                onClick={() => setConversationFilter("unread")}
              >
                No leídas
                {totalUnread > 0 && <span>{totalUnread > 99 ? "99+" : totalUnread}</span>}
              </button>
            </div>
          )}
        </div>

        {/* Lista de conversaciones */}
        {!showSavedContacts && (
        <ul className="sw-contact-list">
          {filtered.map((item, i) => {
            const [from, to] = AVATAR_COLORS[i % AVATAR_COLORS.length];
            const isGroup = item.isGroup;
            const isActive = isGroup ? activeGroupId === item.groupId : activeId === item.id;

            return (
              <li
                key={item.id}
                className={`sw-contact-item ${isActive ? "active" : ""} ${item.unread > 0 ? "unread" : ""}`}
                onClick={() => isGroup ? openGroup(item) : openContact(item)}
                onContextMenu={(e) => handleContextMenu(e, item)}
                role="button"
                tabIndex={0}
                aria-current={isActive ? "page" : undefined}
                aria-label={`Abrir conversación con ${item.name}`}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === " ") {
                    e.preventDefault();
                    isGroup ? openGroup(item) : openContact(item);
                  }
                }}
              >
                {isGroup ? (
                  <div className="sw-group-icon">
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" width="20" height="20">
                      <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" />
                      <circle cx="9" cy="7" r="4" />
                      <path d="M23 21v-2a4 4 0 0 0-3-3.87" />
                      <path d="M16 3.13a4 4 0 0 1 0 7.75" />
                    </svg>
                  </div>
                ) : (
                  <div
                    className="sw-avatar"
                    style={{
                      background: `linear-gradient(135deg, ${from}, ${to})`,
                    }}
                    onClick={(e) => {
                      e.stopPropagation();
                      openContact(item);
                      setTimeout(() => openContactModal(), 10);
                    }}
                  >
                    {item.avatar}
                    <span className={`sw-status-dot ${item.status}`} />
                  </div>
                )}
                <div className="sw-contact-body">
                  <div className="sw-contact-top">
                    <span className="sw-contact-name">{item.name}</span>
                    <span className="sw-contact-time">
                      {isGroup
                        ? item.time
                        : typingUsers[item.phone] ? "ahora" : item.time}
                    </span>
                  </div>
                  <div className="sw-contact-bottom">
                    <span
                      className={`sw-contact-preview ${(isGroup && (Object.keys(groupTypingUsers).some((k) => k.startsWith(`${item.groupId}_`)) || Object.keys(groupEditingUsers).some((k) => k.startsWith(`${item.groupId}_`)))) ? "typing" : ""} ${!isGroup && (typingUsers[item.phone] || editingUsers[item.phone]) ? "typing" : ""}`}
                    >
                      {isGroup && (Object.keys(groupTypingUsers).some((k) => k.startsWith(`${item.groupId}_`)) || Object.keys(groupEditingUsers).some((k) => k.startsWith(`${item.groupId}_`)))
                        ? (() => {
                            const typingPhones = Object.keys(groupTypingUsers)
                              .filter((k) => k.startsWith(`${item.groupId}_`))
                              .map((k) => k.replace(`${item.groupId}_`, ""));
                            const editingPhones = Object.keys(groupEditingUsers)
                              .filter((k) => k.startsWith(`${item.groupId}_`))
                              .map((k) => k.replace(`${item.groupId}_`, ""));
                            const resolveName = (p) => {
                              const saved = contacts.find((c) => c.phone === p);
                              if (saved && saved.name !== saved.phone) return saved.name;
                              return p;
                            };
                            const allPhones = [...new Set([...typingPhones, ...editingPhones])];
                            const names = allPhones.map(resolveName);
                            const isEditing = editingPhones.length > 0;
                            const action = isEditing ? "editando" : "escribiendo";
                            if (names.length === 1) return `✏️ ${names[0]} ${action}...`;
                            if (names.length === 2) return `✏️ ${names[0]} y ${names[1]} ${action}...`;
                            return `✏️ ${names.length} personas ${action}...`;
                          })()
                        : !isGroup && editingUsers[item.phone]
                          ? `✏️ editando...`
                          : !isGroup && typingUsers[item.phone]
                            ? typingIndicator()
                            : !isGroup && item.lastMsgFrom === "me" && (
                                <span
                                  className={`sw-contact-read-check ${item.lastMsgRead ? "read" : ""}`}
                                >
                                  {item.lastMsgRead ? "✓✓" : "✓"}
                                </span>
                              )}
                      {!(isGroup && (Object.keys(groupTypingUsers).some((k) => k.startsWith(`${item.groupId}_`)) || Object.keys(groupEditingUsers).some((k) => k.startsWith(`${item.groupId}_`)))) && !isGroup && (typingUsers[item.phone] || editingUsers[item.phone]) ? "" : (!(isGroup && (Object.keys(groupTypingUsers).some((k) => k.startsWith(`${item.groupId}_`)) || Object.keys(groupEditingUsers).some((k) => k.startsWith(`${item.groupId}_`)))) ? item.lastMsg : "")}
                    </span>
                    {isGroup ? (
                      <span className="sw-contact-status-indicator" style={{ color: "#10b981" }}>
                        {item.memberCount} miembros
                      </span>
                    ) : (
                      <span
                        className={`sw-contact-status-indicator ${item.status}`}
                      >
                        {item.status === "online"
                          ? "● En línea"
                          : item.status === "away"
                            ? "○ Ausente"
                            : ""}
                      </span>
                    )}
                    {item.unread > 0 && (
                      <span className="sw-unread-badge">{item.unread}</span>
                    )}
                  </div>
                </div>
              </li>
            );
          })}
          {filtered.length === 0 && (
            <li className="sw-empty">
              <svg
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.5"
                strokeLinecap="round"
                strokeLinejoin="round"
                width="32"
                height="32"
              >
                <circle cx="11" cy="11" r="8" />
                <line x1="21" y1="21" x2="16.65" y2="16.65" />
              </svg>
              <span>Sin resultados</span>
            </li>
          )}
        </ul>
        )}

        {/* Contactos guardados por workspace */}
        {savedContactsByWorkspace.length > 0 && (
          <div className="sw-saved-contacts-section">
            <button
              className="sw-saved-contacts-toggle"
              onClick={() => setShowSavedContacts(!showSavedContacts)}
            >
              {showSavedContacts ? (
                <>
                  <span className="sw-saved-contacts-label">← Volver a conversaciones</span>
                </>
              ) : (
                <>
                  <span className="sw-saved-contacts-label">Contactos guardados</span>
                  <span className="sw-saved-contacts-arrow">
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" width="14" height="14">
                      <polyline points="6 9 12 15 18 9" />
                    </svg>
                  </span>
                </>
              )}
            </button>
            {showSavedContacts && (
              <div className="sw-saved-contacts-content">
                {savedContactsByWorkspace.map((ws) => (
                  <div key={ws.id} className="sw-saved-workspace-group">
                    <div className="sw-saved-workspace-header" style={{ borderLeftColor: ws.color }}>
                      <span className="sw-saved-workspace-icon">{ws.icon}</span>
                      <span className="sw-saved-workspace-name">{ws.name}</span>
                      <span className="sw-saved-workspace-count">{ws.items.length}</span>
                    </div>
                    <ul className="sw-saved-contacts-list">
                      {ws.items.map((item, i) => {
                        const isGroup = item.isGroup;
                        const colorIdx = isGroup
                          ? groups.indexOf(item)
                          : contacts.indexOf(item);
                        const [from, to] = AVATAR_COLORS[colorIdx % AVATAR_COLORS.length];
                        return (
                          <li
                            key={item.phone || item.groupId}
                            className="sw-saved-contact-item"
                            onClick={() => isGroup ? openGroup(item) : openContact(item)}
                          >
                            {isGroup ? (
                              <div className="sw-saved-avatar sw-saved-avatar-group">
                                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" width="16" height="16">
                                  <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" />
                                  <circle cx="9" cy="7" r="4" />
                                  <path d="M23 21v-2a4 4 0 0 0-3-3.87" />
                                  <path d="M16 3.13a4 4 0 0 1 0 7.75" />
                                </svg>
                              </div>
                            ) : (
                              <div
                                className="sw-saved-avatar"
                                style={{ background: `linear-gradient(135deg, ${from}, ${to})` }}
                              >
                                {item.avatar}
                              </div>
                            )}
                            <div className="sw-saved-contact-info">
                              <span className="sw-saved-contact-name">{item.name}</span>
                              <span className={`sw-saved-contact-phone ${!isGroup && (typingUsers[item.phone] || editingUsers[item.phone]) ? "typing" : ""}`}>
                                {!isGroup && editingUsers[item.phone]
                                  ? "✏️ editando..."
                                  : !isGroup && typingUsers[item.phone]
                                    ? typingIndicator()
                                    : isGroup ? `${item.memberCount} miembros` : item.phone}
                              </span>
                            </div>
                          </li>
                        );
                      })}
                    </ul>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </aside>

      <NotificationsPanel
        isOpen={notificationsPanelOpen}
        currentWorkspace={currentWorkspace}
        settings={currentNotificationSettings}
        saving={savingNotificationSettings}
        error={notificationSettingsError}
        onUpdate={updateNotificationSetting}
        onToggleDay={toggleNotificationDay}
        onSave={() => saveNotificationSettings(currentWorkspace, currentNotificationSettings)}
        onClose={() => {
          setNotificationsPanelOpen(false);
          if (returnToSettings) {
            setReturnToSettings(false);
            setSettingsOpen(true);
          }
        }}
      />

      <ContextMenu
        contextMenu={contextMenu}
        onMoveToWorkspace={moveContactToWorkspace}
        onMoveGroupToWorkspace={moveGroupToWorkspace}
        onDeleteContact={deleteContact}
        onLeaveGroup={handleLeaveGroup}
        onChangePhoto={() => profilePicInputRef.current?.click()}
        onOpenWhatsAppManager={() => {
          setReturnToSettings(false);
          setWhatsAppManagerOpen(true);
        }}
        onOpenNotifications={() => {
          setReturnToSettings(false);
          setCurrentWorkspace(contextMenu?.workspaceId);
          setNotificationsPanelOpen(true);
        }}
        onClose={() => setContextMenu(null)}
      />

      <ContactModal
        key={contactModalOpen ? activeContact?.phone || "contact" : "closed"}
        isOpen={contactModalOpen}
        contact={activeContact}
        name={contactModalName}
        workspace={contactModalWorkspace}
        saving={savingContact}
        onNameChange={setContactModalName}
        onWorkspaceChange={setContactModalWorkspace}
        onSave={handleSaveContactToSession}
        onClose={() => setContactModalOpen(false)}
      />
      {contactSafetyDialogAction && activeContact && (
        <div
          className="sw-contact-modal-overlay"
          onClick={() => {
            if (!contactSafetySaving) setContactSafetyDialogAction(null);
          }}
        >
          <form
            className="sw-contact-safety-dialog"
            role="dialog"
            aria-modal="true"
            aria-labelledby="sw-contact-safety-dialog-title"
            onSubmit={(event) => {
              event.preventDefault();
              const reason = contactSafetyReason.trim();
              if (reason.length >= 3 && reason.length <= 500) {
                void handleContactSafetyAction(contactSafetyDialogAction, reason);
              }
            }}
            onClick={(event) => event.stopPropagation()}
          >
            <div className="sw-contact-safety-dialog-header">
              <span className={`sw-contact-safety-dialog-icon ${contactSafetyDialogAction}`} aria-hidden="true">
                {contactSafetyDialogAction === "block" ? "!" : "⚑"}
              </span>
              <div>
                <h3 id="sw-contact-safety-dialog-title">
                  {contactSafetyDialogAction === "block" ? "Bloquear usuario" : "Reportar usuario"}
                </h3>
                <p>{activeContact.name} · {activeContact.phone}</p>
              </div>
              <button
                type="button"
                className="sw-contact-modal-close"
                aria-label="Cerrar"
                onClick={() => setContactSafetyDialogAction(null)}
                disabled={contactSafetySaving}
              >
                ×
              </button>
            </div>
            <label className="sw-contact-safety-form" htmlFor="sw-contact-safety-reason">
              <span>
                {contactSafetyDialogAction === "block"
                  ? "¿Por qué quieres bloquear a este usuario?"
                  : "¿Por qué quieres reportar a este usuario?"}
              </span>
              <textarea
                id="sw-contact-safety-reason"
                value={contactSafetyReason}
                onChange={(event) => setContactSafetyReason(event.target.value)}
                placeholder="Describe brevemente el motivo."
                minLength={3}
                maxLength={500}
                rows={4}
                required
                autoFocus
              />
            </label>
            <div className="sw-contact-safety-form-footer">
              <small>{contactSafetyReason.trim().length}/500</small>
              <div>
                <button
                  type="button"
                  className="sw-contact-safety-cancel"
                  onClick={() => setContactSafetyDialogAction(null)}
                  disabled={contactSafetySaving}
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className={`sw-contact-safety-submit ${contactSafetyDialogAction}`}
                  disabled={contactSafetySaving || contactSafetyReason.trim().length < 3}
                >
                  {contactSafetySaving
                    ? "Enviando…"
                    : contactSafetyDialogAction === "block"
                      ? "Confirmar bloqueo"
                      : "Enviar reporte"}
                </button>
              </div>
            </div>
            {contactSafetyError && <p className="sw-contact-safety-error" role="alert">{contactSafetyError}</p>}
          </form>
        </div>
      )}

      <DeleteContactConfirmModal
        isOpen={deleteConfirmOpen}
        contact={deleteContactTarget}
        onConfirm={confirmDeleteContact}
        onCancel={() => {
          setDeleteConfirmOpen(false);
          setDeleteContactTarget(null);
        }}
      />

      <LeaveGroupConfirmModal
        isOpen={leaveGroupConfirmOpen}
        group={leaveGroupTarget}
        onConfirm={confirmLeaveGroup}
        onCancel={() => {
          setLeaveGroupConfirmOpen(false);
          setLeaveGroupTarget(null);
        }}
      />

      <main className="sw-main">
        {/* Overlay de conexión */}
        {socketStatus === "connecting" && (
          <div className="sw-connecting-overlay">
            <div className="sw-connecting-spinner" />
            <span className="sw-connecting-text">Conectando...</span>
          </div>
        )}
        {activeContact ? (
          <div className="sw-chat-window">
            {/* Cabecera del chat */}
            <div className="sw-chat-header">
              <button
                className="sw-back-btn"
                onClick={() => {
                  setPendingFiles([]);
                  setSidebarOpen(true);
                  setActiveId(null);
                  activeIdRef.current = null;
                }}
                title="Volver"
              >
                <svg
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2.5"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  width="20"
                  height="20"
                >
                  <polyline points="15 18 9 12 15 6" />
                </svg>
              </button>
              <div
                className="sw-chat-avatar-sm"
                style={{
                  background: `linear-gradient(135deg, ${avatarColors[0]}, ${avatarColors[1]})`,
                  cursor: "pointer",
                }}
                onClick={openContactModal}
              >
                {activeContact.avatar}
              </div>
              <div className="sw-chat-header-info">
                <div
                  style={{ display: "flex", alignItems: "center", gap: "8px" }}
                >
                  <span
                    className="sw-chat-header-name"
                    onClick={openContactModal}
                    style={{ cursor: "pointer" }}
                  >
                    {activeContact.name}
                  </span>
                  <button
                    className="sw-add-contact-btn"
                    onClick={openContactModal}
                    disabled={savingContact}
                    title="Agregar o editar contacto"
                  >
                    {savingContact
                      ? "Guardando..."
                      : savedContact
                        ? "✓ Guardado"
                        : contactButtonLabel}
                  </button>
                </div>
                <span
                  className={`sw-chat-header-status ${activeContact.status}`}
                >
                  {typing
                    ? typingIndicator()
                    : activeContact.status === "online"
                      ? "● En línea"
                      : activeContact.status === "away"
                        ? "○ Ausente"
                        : userLastSeen[activeId]
                          ? `○ Visto hace ${formatLastSeen(userLastSeen[activeId])}`
                          : "○ Desconectado"}
                </span>
              </div>
              <div className="sw-chat-header-actions">
                <button className="sw-icon-btn" title="Llamada de voz">
                  <svg
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  >
                    <path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07A19.5 19.5 0 0 1 4.69 12 19.79 19.79 0 0 1 1.61 3.4 2 2 0 0 1 3.6 1.22h3a2 2 0 0 1 2 1.72c.127.96.361 1.903.7 2.81a2 2 0 0 1-.45 2.11L7.91 8.78a16 16 0 0 0 6.29 6.29l1.42-1.42a2 2 0 0 1 2.11-.45c.907.339 1.85.573 2.81.7A2 2 0 0 1 22 16.92z" />
                  </svg>
                </button>
                <button className="sw-icon-btn" title="Videollamada">
                  <svg
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  >
                    <polygon points="23 7 16 12 23 17 23 7" />
                    <rect x="1" y="5" width="15" height="14" rx="2" ry="2" />
                  </svg>
                </button>
                <div className="sw-contact-actions-menu-wrap">
                  <button
                    type="button"
                    className={`sw-icon-btn sw-contact-actions-toggle ${contactActionsOpen ? "active" : ""}`}
                    title="Más opciones"
                    aria-label="Más opciones de la conversación"
                    aria-haspopup="menu"
                    aria-expanded={contactActionsOpen}
                    onClick={() => setContactActionsOpen((open) => !open)}
                  >
                    <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                      <circle cx="5" cy="12" r="1.8" />
                      <circle cx="12" cy="12" r="1.8" />
                      <circle cx="19" cy="12" r="1.8" />
                    </svg>
                  </button>
                  {contactActionsOpen && (
                    <div
                      className="sw-contact-actions-menu"
                      role="menu"
                      aria-label="Seguridad y privacidad"
                      onBlur={(event) => {
                        if (!event.currentTarget.contains(event.relatedTarget)) {
                          setContactActionsOpen(false);
                        }
                      }}
                    >
                      <p className="sw-contact-actions-menu-title">Seguridad y privacidad</p>
                      {activeContact.isBlockedByMe && (
                        <p className="sw-contact-actions-menu-status" role="status">
                          Bloqueaste a este usuario
                        </p>
                      )}
                      {activeContact.hasReported && (
                        <p className="sw-contact-actions-menu-reported" role="status">
                          Ya reportaste esta cuenta
                        </p>
                      )}
                      {activeContact.accountStatus === "active" && activeContact.phone !== phone && (
                        <>
                          <button
                            type="button"
                            role="menuitem"
                            className={activeContact.isBlockedByMe ? "unblock" : "block"}
                            disabled={contactSafetySaving}
                            onClick={() => {
                              setContactActionsOpen(false);
                              setContactSafetyError("");
                              if (activeContact.isBlockedByMe) {
                                void handleContactSafetyAction("unblock");
                              } else {
                                setContactSafetyReason("");
                                setContactSafetyDialogAction("block");
                              }
                            }}
                          >
                            {activeContact.isBlockedByMe ? "Desbloquear usuario" : "Bloquear usuario"}
                          </button>
                          <button
                            type="button"
                            role="menuitem"
                            className="report"
                            onClick={() => {
                              setContactActionsOpen(false);
                              setContactSafetyError("");
                              setContactSafetyReason("");
                              setContactSafetyDialogAction("report");
                            }}
                          >
                            {activeContact.hasReported ? "Actualizar reporte" : "Reportar usuario"}
                          </button>
                        </>
                      )}
                    </div>
                  )}
                </div>
              </div>
            </div>

            <div
              className="sw-messages"
              ref={messagesContainerRef}
              onScroll={handleScrollMessages}
            >
              {loadingMore && (
                <div style={{ textAlign: "center", padding: "8px", color: "#999", fontSize: "13px" }}>
                  Cargando mensajes anteriores...
                </div>
              )}
{currentMsgs.map((msg, idx) => {
                const dateKey = getMessageDateKey(msg);
                const startsNewDate =
                  idx === 0 || dateKey !== getMessageDateKey(currentMsgs[idx - 1]);
                return (
                  <React.Fragment key={msg.id ?? idx}>
                    {startsNewDate && (
                      <div className="sw-message-date-separator" role="separator">
                        <span>{formatMessageDate(msg)}</span>
                      </div>
                    )}
                    <MessageBubble
                      whatsappConnected={waConnected}
                      msg={msg}
                      idx={idx}
                      activeContact={activeContact}
                      avatarColors={avatarColors}
                      newMessageIds={newMessageIds}
                      setMsgContextMenu={setMsgContextMenu}
                      currentlyPlayingAudioUrl={currentlyPlayingAudioUrl}
                      isPlaying={isPlaying}
                      audioDuration={audioDuration}
                      audioCurrentTime={audioCurrentTime}
                      toggleAudioPlayback={toggleAudioPlayback}
                      handleWaveformClick={handleWaveformClick}
                      formatAudioTime={formatAudioTime}
                      handleTranscribeAudio={handleTranscribeAudio}
                      transcriptions={transcriptions}
                      setLightboxImg={setLightboxImg}
                      formatFileSize={formatFileSize}
                    />
                  </React.Fragment>
                );
                /*
                const isMe = msg.from === "me";
                const senderName = isMe ? "Tú" : (activeContact?.name || "Contacto");
                const senderInitial = senderName.substring(0, 2).toUpperCase();
                const [c1, c2] = avatarColors;

                return (
                  <div
                    key={msg.id ?? idx}
                    className={`sw-group-msg-row ${isMe ? "me" : "them"} ${msg.from === "them" && !msg.isRead ? "unread" : ""} ${newMessageIds.has(msg.id) ? "new-message" : ""}`}
                    onContextMenu={(e) => {
                      e.preventDefault();
                      if (msg.from === "me") {
                        setMsgContextMenu({ x: e.clientX, y: e.clientY, msg, isGroup: false });
                      }
                    }}
                  >
                    {!isMe && (
                      <div
                        className="sw-group-msg-avatar"
                        style={{ background: `linear-gradient(135deg, ${c1}, ${c2})` }}
                      >
                        {senderInitial}
                      </div>
                    )}
                    <div className="sw-group-msg-content">
                      {!isMe && (
                        <span className="sw-group-msg-sender" style={{ color: c1 }}>
                          {senderName}
                        </span>
                      )}
                      <div className={`sw-group-bubble ${isMe ? "me" : "them"} ${msg.type === "audio" ? "sw-bubble-audio" : ""} ${msg.type === "image" ? "sw-bubble-image" : ""}`}>
                        {msg.type === "audio" && msg.audio ? (
                          <div className="sw-voice-message">
                            <div className="sw-voice-main-row">
                              <button
                                className={`sw-voice-play-btn ${currentlyPlayingAudioUrl === msg.audio ? "active" : ""}`}
                                onClick={() => toggleAudioPlayback(msg.audio)}
                              >
                                {currentlyPlayingAudioUrl === msg.audio &&
                                isPlaying ? (
                                  <i
                                    className="ri-pause-line"
                                    style={{ fontSize: "18px" }}
                                  ></i>
                                ) : (
                                  <i
                                    className="ri-play-large-line"
                                    style={{ fontSize: "18px" }}
                                  ></i>
                                )}
                              </button>
                              <div
                                className="sw-voice-waveform"
                                onClick={(e) => handleWaveformClick(e, msg.audio)}
                                title="Haz clic para adelantar o retroceder"
                              >
                                {Array.from({ length: 28 }, (_, i) => {
                                  const isCurrent =
                                    currentlyPlayingAudioUrl === msg.audio;
                                  const progressRatio =
                                    isCurrent && audioDuration > 0
                                      ? audioCurrentTime / audioDuration
                                      : 0;
                                  const barRatio = i / 28;
                                  const isPlayed =
                                    isCurrent && barRatio <= progressRatio;
                                  const barHeight = [
                                    40, 70, 30, 90, 60, 80, 45, 100, 50, 75, 35, 85,
                                    65, 95, 40, 80, 55, 90, 70, 30, 85, 60, 75, 45,
                                    95, 50, 80, 60,
                                  ][i % 28];

                                  return (
                                    <span
                                      key={i}
                                      className={`sw-voice-bar ${isPlayed ? "played" : ""}`}
                                      style={{
                                        height: `${barHeight}%`,
                                      }}
                                    />
                                  );
                                ))}
                              </div>
                              {currentlyPlayingAudioUrl === msg.audio && (
                                <span className="sw-voice-duration">
                                  {formatAudioTime(audioCurrentTime)}
                                </span>
                              )}
                              <svg
                                className="sw-voice-mic-icon"
                                viewBox="0 0 24 24"
                                fill="none"
                                stroke="currentColor"
                                strokeWidth="2"
                                strokeLinecap="round"
                                strokeLinejoin="round"
                                width="14"
                                height="14"
                              >
                                <path d="M12 1a3 3 0 0 0-3 3v8a3 3 0 0 0 6 0V4a3 3 0 0 0-3-3z" />
                                <path d="M19 10v2a7 7 0 0 1-14 0v-2" />
                                <line x1="12" y1="19" x2="12" y2="23" />
                                <line x1="8" y1="23" x2="16" y2="23" />
                              </svg>
                              {currentlyPlayingAudioUrl === msg.audio &&
                                isPlaying && (
                                  <div className="sw-audio-playing-indicator">
                                    <div className="sw-audio-wave"></div>
                                  </div>
                                )}
                            </div>
                            <button
                              className="sw-transcribe-btn"
                              onClick={() =>
                                handleTranscribeAudio(msg.id, msg.audio)
                              }
                              disabled={transcriptions[msg.id]?.loading}
                              title="Transcribir mensaje de voz"
                            >
                              <i className="ri-file-text-line" />
                              <span>
                                {transcriptions[msg.id]?.loading
                                  ? "Transcribiendo..."
                                  : transcriptions[msg.id]?.text
                                    ? "Ocultar transcripción"
                                    : "Transcribir"}
                              </span>
                            </button>
                            {transcriptions[msg.id]?.text && (
                              <div className="sw-transcription-box">
                                <div className="sw-transcription-header">
                                  <i className="ri-quill-pen-line" />
                                  <span>Transcripción</span>
                                </div>
                                <p className="sw-transcription-text">
                                  "{transcriptions[msg.id].text}"
                                </p>
                              </div>
                            )}
                          </div>
                        ) : msg.type === "image" &&
                          (msg.image || (msg.images && msg.images[0])) ? (
                          <div className="sw-image-message">
                            <img
                              src={msg.image || (msg.images && msg.images[0])}
                              alt="Imagen"
                              className="sw-image-msg"
                              onClick={() =>
                                setLightboxImg(
                                  msg.image || (msg.images && msg.images[0]),
                                )
                              }
                            />
                          </div>
                        ) : msg.type === "video" &&
                          (msg.video ||
                            (msg.videos && msg.videos[0]) ||
                            (msg.images && msg.images[0])) ? (
                          <div className="sw-video-message">
                            <video
                              src={
                                msg.video ||
                                (msg.videos && msg.videos[0]) ||
                                (msg.images && msg.images[0])
                              }
                              controls
                              className="sw-video-msg"
                              style={{ maxWidth: "100%", borderRadius: "8px" }}
                            />
                          </div>
                        ) : msg.type === "file" && msg.files ? (
                          <div className="sw-files-list">
                            {(Array.isArray(msg.files) ? msg.files : []).map((file, fi) => (
                              <a
                                key={fi}
                                href={file.url}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="sw-file-item"
                                style={{
                                  display: "flex", alignItems: "center", gap: "8px",
                                  padding: "8px 12px", background: "rgba(255,255,255,0.06)",
                                  borderRadius: "8px", textDecoration: "none", color: "#e2e8f0",
                                  marginBottom: "4px",
                                }}
                              >
                                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" width="20" height="20" style={{ flexShrink: 0 }}>
                                  <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
                                  <polyline points="14 2 14 8 20 8" />
                                </svg>
                                <div style={{ minWidth: 0, flex: 1 }}>
                                  <div style={{ fontSize: "13px", fontWeight: 500, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{file.name}</div>
                                  <div style={{ fontSize: "11px", opacity: 0.6 }}>{formatFileSize(file.size)}</div>
                                </div>
                              </a>
                            ))}
                          </div>
                        ) : (
                          <span className="sw-group-bubble-text">{msg.text}</span>
                        )}
                      </div>
                      <div className="sw-group-msg-meta">
                        <span className="sw-group-msg-time">
                          {msg.editedAt ? "editado · " : ""}{msg.time}
                        </span>
                        {isMe && (
                          <span
                            className={msg.isRead ? "sw-double-check-blue" : "sw-single-check"}
                          >
                            {msg.isRead ? "✓✓" : "✓"}
                          </span>
                        )}
                        {isMe && (
                          <span
                            className="sw-msg-options-btn"
                            onClick={(e) => {
                              e.stopPropagation();
                              const rect = e.currentTarget.getBoundingClientRect();
                              setMsgContextMenu({
                                x: Math.min(rect.left, window.innerWidth - 180),
                                y: rect.top - 120,
                                msg,
                                isGroup: false,
                              });
                            }}
                            style={{
                              cursor: "pointer", color: "rgba(255,255,255,0.5)",
                              fontSize: "14px", padding: "0 2px", marginLeft: "4px",
                              lineHeight: 1, userSelect: "none",
                            }}
                          >⋯</span>
                        )}
                      </div>
                    </div>
                  </div>
                );
                */
                return null;
              })}
              {/* Audio oculto para reproducción */}
              <audio
                ref={audioRef}
                src={currentlyPlayingAudioUrl || undefined}
                onPlay={() => {
                  setIsPlaying(true);
                  setCurrentlyPlayingAudio(true);
                }}
                onPause={() => {
                  setIsPlaying(false);
                  setCurrentlyPlayingAudio(false);
                }}
                onTimeUpdate={() => {
                  if (audioRef.current) {
                    setAudioCurrentTime(audioRef.current.currentTime);
                  }
                }}
                onLoadedMetadata={() => {
                  if (audioRef.current) {
                    setAudioDuration(audioRef.current.duration);
                  }
                }}
                onEnded={() => {
                  setIsPlaying(false);
                  setCurrentlyPlayingAudio(false);
                  setAudioCurrentTime(0);
                  setCurrentlyPlayingAudioUrl(null);
                }}
                onError={(e) => {
                  const audioError = e.currentTarget.error;
                  console.error("Error en reproductor de audio:", {
                    code: audioError?.code,
                    message: audioError?.message,
                    source: e.currentTarget.currentSrc,
                  });
                  setIsPlaying(false);
                  setCurrentlyPlayingAudio(false);
                  setAudioCurrentTime(0);
                  setCurrentlyPlayingAudioUrl(null);
                  showToast("No se pudo reproducir este audio. Intenta de nuevo.");
                }}
              />

              {/* Indicador de escritura/editando */}
              {(typing || editing) && (
                <div className="sw-msg-row them">
                  <div
                    className="sw-msg-avatar"
                    style={{
                      background: `linear-gradient(135deg, ${avatarColors[0]}, ${avatarColors[1]})`,
                    }}
                  >
                    {activeContact.avatar}
                  </div>
                  <div className="sw-bubble them sw-typing-bubble">
                    {editing ? (
                      <span style={{ color: "#94a3b8", fontSize: "13px", fontStyle: "italic" }}>✏️ editando...</span>
                    ) : (
                      <>
                        <span className="sw-dot" />
                        <span className="sw-dot" />
                        <span className="sw-dot" />
                      </>
                    )}
                  </div>
                </div>
              )}
              <div ref={messagesEndRef} />
            </div>

            {/* Barra de respuesta/edición */}
            {(replyToMsg || editingMsg) && (
              <div className="sw-reply-bar" style={{
                display: "flex", alignItems: "center", gap: "8px",
                padding: "8px 16px", background: "rgba(16, 185, 129, 0.1)",
                borderTop: "1px solid rgba(16, 185, 129, 0.2)", fontSize: "12px",
                color: "#94a3b8"
              }}>
                <div style={{ flex: 1, minWidth: 0 }}>
                  {replyToMsg && (
                    <>
                      <div style={{ fontWeight: 600, color: "#10b981", marginBottom: "2px" }}>
                        ↩ Respondiendo a {replyToMsg.sender}
                      </div>
                      <div style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                        {replyToMsg.text}
                      </div>
                    </>
                  )}
                  {editingMsg && (
                    <>
                      <div style={{ fontWeight: 600, color: "#10b981", marginBottom: "2px" }}>
                        ✏️ Editando mensaje
                      </div>
                      <div style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                        {editingMsg.text}
                      </div>
                    </>
                  )}
                </div>
                <button
                  onClick={() => {
                    if (editingMsg) {
                      socket.emit("stop_typing_edit", { senderPhone: phone, receiverPhone: activeIdRef.current });
                    }
                    setReplyToMsg(null);
                    setEditingMsg(null);
                  }}
                  style={{ color: "#94a3b8", background: "none", border: "none", cursor: "pointer", fontSize: "16px", padding: "2px 6px" }}
                >✕</button>
              </div>
            )}

            {activeContact.isBlockedByMe && (
              <div className="sw-chat-blocked-notice" role="status">
                <span>Bloqueaste a {activeContact.name}. No puedes enviarle mensajes.</span>
                <button
                  type="button"
                  onClick={() => handleContactSafetyAction("unblock")}
                  disabled={contactSafetySaving}
                >
                  {contactSafetySaving ? "Procesando…" : "Desbloquear"}
                </button>
              </div>
            )}
            {(pendingFiles.length > 0 || filesLoading) && (
              <div className="sw-pending-files" aria-live="polite">
                {filesLoading && <span className="sw-pending-files-loading">Preparando archivos…</span>}
                {pendingFiles.map((file, index) => (
                  <span className="sw-pending-file" key={`${file.name}-${index}`}>
                    <i className="ri-attachment-2" aria-hidden="true" />
                    <span title={file.name}>{file.name}</span>
                    <button
                      type="button"
                      onClick={() => removePendingFile(index)}
                      aria-label={`Quitar ${file.name}`}
                    >
                      ×
                    </button>
                  </span>
                ))}
              </div>
            )}

            {/* Input de mensaje */}
            <div className={`sw-chat-input-bar ${activeContact.isBlockedByMe ? "is-blocked" : ""}`}>
              {imagePreviews.length > 0 ? (
                <div className="sw-image-preview-bar">
                  <div className="sw-image-preview-grid">
                    {imagePreviews.map((img, idx) => (
                      <div key={idx} className="sw-image-preview-item">
                        <img
                          src={img}
                          alt={`Preview ${idx + 1}`}
                          className="sw-image-preview-img"
                        />
                        <button
                          className="sw-image-preview-remove"
                          onClick={() => removeImagePreview(idx)}
                          title="Eliminar"
                        >
                          <svg
                            viewBox="0 0 24 24"
                            fill="none"
                            stroke="currentColor"
                            strokeWidth="2.5"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            width="12"
                            height="12"
                          >
                            <line x1="18" y1="6" x2="6" y2="18" />
                            <line x1="6" y1="6" x2="18" y2="18" />
                          </svg>
                        </button>
                      </div>
                    ))}
                    <label className="sw-image-preview-add" title="Agregar más">
                      <svg
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="2"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        width="20"
                        height="20"
                      >
                        <line x1="12" y1="5" x2="12" y2="19" />
                        <line x1="5" y1="12" x2="19" y2="12" />
                      </svg>
                      <input
                        type="file"
                        accept="image/*"
                        multiple
                        onChange={handleImageSelect}
                        style={{ display: "none" }}
                      />
                    </label>
                  </div>
                  <div className="sw-image-preview-caption">
                    <EmojiPicker
                      onSelect={(emoji) => {
                        setInput((value) => `${value}${emoji}`);
                        requestAnimationFrame(() => inputRef.current?.focus());
                      }}
                    />
                    <input
                      ref={inputRef}
                      type="text"
                      className="sw-chat-input"
                      placeholder="Añade un mensaje (opcional)..."
                      value={input}
                      onChange={(event) => setInput(event.target.value)}
                    />
                  </div>
                  <div className="sw-image-preview-actions">
                    <span className="sw-image-preview-count">
                      {imagePreviews.length} imagen
                      {imagePreviews.length > 1 ? "es" : ""}
                    </span>
                    <button
                      className="sw-btn sw-btn-secondary"
                      onClick={cancelImages}
                    >
                      Cancelar
                    </button>
                    <button
                      className="sw-btn sw-btn-primary"
                      onClick={sendImageMessages}
                      disabled={activeContact.isBlockedByMe}
                    >
                      <svg
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="2.5"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        width="16"
                        height="16"
                      >
                        <line x1="22" y1="2" x2="11" y2="13" />
                        <polygon points="22 2 15 22 11 13 2 9 22 2" />
                      </svg>
                      Enviar
                      {imagePreviews.length > 1
                        ? ` (${imagePreviews.length})`
                        : ""}
                    </button>
                  </div>
                </div>
              ) : isRecording || audioURL ? (
                renderRecordingBar()
              ) : (
                <>
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/*"
                    multiple
                    onChange={handleImageSelect}
                    style={{ display: "none" }}
                  />
                  <input
                    id="doc-file-input"
                    type="file"
                    accept=".pdf,.doc,.docx,.xls,.xlsx,.ppt,.pptx,.txt,.csv,.zip,.rar,.7z"
                    multiple
                    onChange={handleFileSelect}
                    style={{ display: "none" }}
                  />
                  <button
                    className="sw-icon-btn"
                    title="Adjuntar imagen"
                    onClick={() => fileInputRef.current?.click()}
                  >
                    <svg
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    >
                      <path d="M21.44 11.05l-9.19 9.19a6 6 0 0 1-8.49-8.49l9.19-9.19a4 4 0 0 1 5.66 5.66l-9.2 9.19a2 2 0 0 1-2.83-2.83l8.49-8.48" />
                    </svg>
                  </button>
                  <button
                    className="sw-icon-btn"
                    title="Adjuntar archivo"
                    onClick={() => document.getElementById("doc-file-input")?.click()}
                  >
                    <svg
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    >
                      <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
                      <polyline points="14 2 14 8 20 8" />
                    </svg>
                  </button>
                  <button
                    className={`sw-icon-btn sw-quick-replies-btn ${quickRepliesOpen ? "active" : ""}`}
                    title="Respuestas rápidas (atajo: / en el campo vacío)"
                    onClick={() => setQuickRepliesOpen((v) => !v)}
                  >
                    <svg
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    >
                      <polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2" />
                    </svg>
                  </button>
                  <EmojiPicker
                    onSelect={(emoji) => {
                      setInput((value) => `${value}${emoji}`);
                      requestAnimationFrame(() => inputRef.current?.focus());
                    }}
                  />
                  <input
                    ref={inputRef}
                    type="text"
                    className="sw-chat-input"
                    placeholder={filesLoading ? "Preparando archivo..." : "Escribe un mensaje..."}
                    value={input}
                    disabled={activeContact.isBlockedByMe || filesLoading}
                    onChange={(e) => {
                      setInput(e.target.value);
                      notifyTyping();
                    }}
                    onKeyDown={handleKeyDown}
                  />
                  {editingMsg ? (
                    <div style={{ display: "flex", gap: "6px" }}>
                      <button
                        className="sw-send-btn active"
                        onClick={sendMessage}
                        title="Confirmar edición (Enter)"
                        style={{ borderRadius: "8px", padding: "8px 14px", fontSize: "13px" }}
                      >
                        ✏️ Editar
                      </button>
                      <button
                        className="sw-send-btn"
                        onClick={() => {
                          socket.emit("stop_typing_edit", { senderPhone: phone, receiverPhone: activeIdRef.current });
                          setEditingMsg(null);
                          setInput("");
                        }}
                        title="Cancelar (Esc)"
                        style={{ borderRadius: "8px", padding: "8px 14px", fontSize: "13px", background: "rgba(100,116,139,0.3)" }}
                      >
                        ✕ Cancelar
                      </button>
                    </div>
                  ) : input.trim() || pendingFiles.length > 0 ? (
                    <button
                      className="sw-send-btn active"
                      onClick={sendMessage}
                      disabled={filesLoading || activeContact.isBlockedByMe}
                    >
                      <svg
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="2"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      >
                        <line x1="22" y1="2" x2="11" y2="13" />
                        <polygon points="22 2 15 22 11 13 2 9 22 2" />
                      </svg>
                    </button>
                  ) : (
                    <button
                      className="sw-mic-btn"
                      onClick={startRecording}
                      title="Grabar mensaje de voz"
                    >
                      <svg
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="2"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      >
                        <path d="M12 1a3 3 0 0 0-3 3v8a3 3 0 0 0 6 0V4a3 3 0 0 0-3-3z" />
                        <path d="M19 10v2a7 7 0 0 1-14 0v-2" />
                        <line x1="12" y1="19" x2="12" y2="23" />
                        <line x1="8" y1="23" x2="16" y2="23" />
                      </svg>
                    </button>
                  )}
                </>
              )}
            </div>
          </div>
        ) : activeGroupId ? (
          <div className="sw-chat-window">
            {/* Cabecera del grupo */}
            <div className="sw-chat-header">
              <button
                className="sw-back-btn"
                onClick={() => {
                  setSidebarOpen(true);
                  setActiveGroupId(null);
                  activeGroupIdRef.current = null;
                }}
                title="Volver"
              >
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" width="20" height="20">
                  <polyline points="15 18 9 12 15 6" />
                </svg>
              </button>
              <div
                className="sw-chat-avatar-sm"
                style={{
                  background: "linear-gradient(135deg, #10b981, #06b6d4)",
                  cursor: "pointer",
                }}
                onClick={() => setGroupInfoPanelOpen(true)}
              >
                {groupInfo?.avatar ? (
                  <img src={groupInfo.avatar} alt="" style={{ width: "100%", height: "100%", borderRadius: "50%", objectFit: "cover" }} />
                ) : (
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" width="20" height="20" style={{ color: "white" }}>
                    <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" />
                    <circle cx="9" cy="7" r="4" />
                    <path d="M23 21v-2a4 4 0 0 0-3-3.87" />
                    <path d="M16 3.13a4 4 0 0 1 0 7.75" />
                  </svg>
                )}
              </div>
              <div className="sw-chat-header-info">
                <span className="sw-chat-header-name">{groupInfo?.name || "Grupo"}</span>
                <span className={`sw-chat-header-status ${(Object.keys(groupTypingUsers).some((k) => k.startsWith(`${activeGroupId}_`)) || Object.keys(groupEditingUsers).some((k) => k.startsWith(`${activeGroupId}_`))) ? "typing" : "online"}`}>
                  {(Object.keys(groupTypingUsers).some((k) => k.startsWith(`${activeGroupId}_`)) || Object.keys(groupEditingUsers).some((k) => k.startsWith(`${activeGroupId}_`)))
                    ? (() => {
                        const typingPhones = Object.keys(groupTypingUsers)
                          .filter((k) => k.startsWith(`${activeGroupId}_`))
                          .map((k) => k.replace(`${activeGroupId}_`, ""));
                        const editingPhones = Object.keys(groupEditingUsers)
                          .filter((k) => k.startsWith(`${activeGroupId}_`))
                          .map((k) => k.replace(`${activeGroupId}_`, ""));
                        const resolveName = (p) => {
                          const saved = contacts.find((c) => c.phone === p);
                          if (saved && saved.name !== saved.phone) return saved.name;
                          const member = groupMembers.find((m) => m.user_phone === p);
                          if (member && member.name) return member.name;
                          return p;
                        };
                        const allPhones = [...new Set([...typingPhones, ...editingPhones])];
                        const names = allPhones.map(resolveName);
                        const isEditing = editingPhones.length > 0;
                        const action = isEditing ? "editando" : "escribiendo";
                        if (names.length === 1) return `✏️ ${names[0]} ${action}...`;
                        if (names.length === 2) return `✏️ ${names[0]} y ${names[1]} ${action}...`;
                        return `✏️ ${names.length} personas ${action}...`;
                      })()
                    : `${groupMembers.length} miembro${groupMembers.length !== 1 ? "s" : ""}`}
                </span>
              </div>
              <div className="sw-chat-header-actions">
                <button
                  className="sw-icon-btn"
                  onClick={() => setGroupInfoPanelOpen(!groupInfoPanelOpen)}
                  title="Info del grupo"
                >
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" width="18" height="18">
                    <circle cx="12" cy="12" r="10" />
                    <line x1="12" y1="16" x2="12" y2="12" />
                    <line x1="12" y1="8" x2="12.01" y2="8" />
                  </svg>
                </button>
              </div>
            </div>

            {/* Área de mensajes del grupo */}
            <div
              className="sw-messages"
              ref={messagesContainerRef}
              onScroll={handleScrollMessages}
            >
              {currentGroupMsgs.map((msg, i) => {
                const dateKey = getMessageDateKey(msg);
                const startsNewDate =
                  i === 0 || dateKey !== getMessageDateKey(currentGroupMsgs[i - 1]);
                return (
                  <React.Fragment key={msg.id ?? i}>
                    {startsNewDate && (
                      <div className="sw-message-date-separator" role="separator">
                        <span>{formatMessageDate(msg)}</span>
                      </div>
                    )}
                    <GroupMessageBubble
                      msg={msg}
                      idx={i}
                      groupMembers={groupMembers}
                      phone={phone}
                      contacts={contacts}
                      groupReaders={groupReaders}
                      setMsgContextMenu={setMsgContextMenu}
                      setLightboxImg={setLightboxImg}
                      formatFileSize={formatFileSize}
                      showReadersFor={showReadersFor}
                      setShowReadersFor={setShowReadersFor}
                    />
                  </React.Fragment>
                );
              })}
              <div ref={messagesEndRef} />
            </div>

            {/* Indicador de typing/editing en grupo */}
            {(Object.keys(groupTypingUsers).some((k) => k.startsWith(`${activeGroupId}_`)) || Object.keys(groupEditingUsers).some((k) => k.startsWith(`${activeGroupId}_`))) && (
              <div className="sw-group-msg-row them">
                {(() => {
                  const typingPhones = Object.keys(groupTypingUsers)
                    .filter((k) => k.startsWith(`${activeGroupId}_`))
                    .map((k) => k.replace(`${activeGroupId}_`, ""));
                  const editingPhones = Object.keys(groupEditingUsers)
                    .filter((k) => k.startsWith(`${activeGroupId}_`))
                    .map((k) => k.replace(`${activeGroupId}_`, ""));

                  // Resolver nombre: contacts → groupMembers → teléfono
                  const resolveName = (p) => {
                    const saved = contacts.find((c) => c.phone === p);
                    if (saved && saved.name !== saved.phone) return saved.name;
                    const member = groupMembers.find((m) => m.user_phone === p);
                    if (member && member.name) return member.name;
                    return p;
                  };

                  const allPhones = [...new Set([...typingPhones, ...editingPhones])];
                  const typingNames = allPhones.map(resolveName);
                  const isEditing = editingPhones.length > 0;
                  const action = isEditing ? "editando" : "escribiendo";
                  const colorIdx = groupMembers.findIndex((m) => m.user_phone === allPhones[0]);
                  const [tc1, tc2] = AVATAR_COLORS[colorIdx >= 0 ? colorIdx % AVATAR_COLORS.length : 0];

                  let label = "";
                  if (typingNames.length === 1) {
                    label = `${typingNames[0]} ${action}...`;
                  } else if (typingNames.length === 2) {
                    label = `${typingNames[0]} y ${typingNames[1]} ${action}...`;
                  } else if (typingNames.length <= 4) {
                    label = `${typingNames.slice(0, -1).join(", ")} y ${typingNames[typingNames.length - 1]} ${action}...`;
                  } else {
                    label = `${typingNames.length} personas ${action}...`;
                  }

                  const firstName = typingNames[0] || "??";
                  return (
                    <>
                      <div
                        className="sw-group-msg-avatar"
                        style={{ background: `linear-gradient(135deg, ${tc1}, ${tc2})` }}
                      >
                        {firstName.substring(0, 2).toUpperCase()}
                      </div>
                      <div className="sw-group-msg-content">
                        <span className="sw-group-msg-sender" style={{ color: tc1 }}>
                          {typingNames.length === 1 ? firstName : `${typingNames.length} personas`}
                        </span>
                        <div className="sw-group-bubble them sw-typing-bubble">
                          {isEditing ? (
                            <span style={{ color: "#94a3b8", fontSize: "13px", fontStyle: "italic" }}>✏️ {label}</span>
                          ) : (
                            <>
                              <span className="sw-dot" />
                              <span className="sw-dot" />
                              <span className="sw-dot" />
                            </>
                          )}
                        </div>
                        <span className="sw-group-typing-label">{label}</span>
                      </div>
                    </>
                  );
                })()}
              </div>
            )}

            {/* Input del grupo */}
            {(replyToMsg || editingMsg) && activeGroupId && (
              <div className="sw-reply-bar" style={{
                display: "flex", alignItems: "center", gap: "8px",
                padding: "8px 16px", background: "rgba(16, 185, 129, 0.1)",
                borderTop: "1px solid rgba(16, 185, 129, 0.2)", fontSize: "12px",
                color: "#94a3b8"
              }}>
                <div style={{ flex: 1, minWidth: 0 }}>
                  {replyToMsg && (
                    <>
                      <div style={{ fontWeight: 600, color: "#10b981", marginBottom: "2px" }}>
                        ↩ Respondiendo a {replyToMsg.sender}
                      </div>
                      <div style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                        {replyToMsg.text}
                      </div>
                    </>
                  )}
                  {editingMsg && (
                    <>
                      <div style={{ fontWeight: 600, color: "#10b981", marginBottom: "2px" }}>
                        ✏️ Editando mensaje
                      </div>
                      <div style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                        {editingMsg.text}
                      </div>
                    </>
                  )}
                </div>
                <button
                  onClick={() => {
                    if (editingMsg) {
                      socket.emit("stop_typing_edit_group", { groupId: activeGroupId, senderPhone: phone });
                    }
                    setReplyToMsg(null);
                    setEditingMsg(null);
                  }}
                  style={{ color: "#94a3b8", background: "none", border: "none", cursor: "pointer", fontSize: "16px", padding: "2px 6px" }}
                >✕</button>
              </div>
            )}
            {(pendingFiles.length > 0 || filesLoading) && (
              <div className="sw-pending-files" aria-live="polite">
                {filesLoading && <span className="sw-pending-files-loading">Preparando archivos…</span>}
                {pendingFiles.map((file, index) => (
                  <span className="sw-pending-file" key={`${file.name}-${index}`}>
                    <i className="ri-attachment-2" aria-hidden="true" />
                    <span title={file.name}>{file.name}</span>
                    <button
                      type="button"
                      onClick={() => removePendingFile(index)}
                      aria-label={`Quitar ${file.name}`}
                    >
                      ×
                    </button>
                  </span>
                ))}
              </div>
            )}
            <div className="sw-chat-input-bar">
              {isRecording || audioURL ? (
                renderRecordingBar()
              ) : (
                <>
              <input
                id="group-doc-file-input"
                type="file"
                accept=".pdf,.doc,.docx,.xls,.xlsx,.ppt,.pptx,.txt,.csv,.zip,.rar,.7z"
                multiple
                onChange={handleFileSelect}
                style={{ display: "none" }}
              />
              <button
                className="sw-icon-btn"
                title="Adjuntar archivo"
                onClick={() => document.getElementById("group-doc-file-input")?.click()}
                style={{ color: "#94a3b8", background: "none", border: "none", cursor: "pointer", padding: "4px" }}
              >
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" width="20" height="20">
                  <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
                  <polyline points="14 2 14 8 20 8" />
                </svg>
              </button>
              <button
                className={`sw-icon-btn sw-quick-replies-btn ${quickRepliesOpen ? "active" : ""}`}
                title="Respuestas rápidas (atajo: / en el campo vacío)"
                onClick={() => setQuickRepliesOpen((open) => !open)}
                aria-label="Abrir respuestas rápidas"
              >
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" width="20" height="20">
                  <polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2" />
                </svg>
              </button>
              <EmojiPicker
                onSelect={(emoji) => {
                  setGroupInput((value) => `${value}${emoji}`);
                  requestAnimationFrame(() => groupInputRef.current?.focus());
                }}
              />
              <input
                ref={groupInputRef}
                type="text"
                className="sw-chat-input"
                placeholder={filesLoading ? "Preparando archivo..." : "Escribe un mensaje..."}
                value={groupInput}
                disabled={filesLoading}
                onChange={(e) => {
                  setGroupInput(e.target.value);
                  const isEditing = !!editingMsg;
                  socket.emit(isEditing ? "typing_edit_group" : "typing_group", { groupId: activeGroupId, senderPhone: phone });

                  // Enviar stop_typing después de 2 segundos sin escribir
                  if (myGroupTypingTimeoutRef.current) {
                    clearTimeout(myGroupTypingTimeoutRef.current);
                  }
                  myGroupTypingTimeoutRef.current = setTimeout(() => {
                    socket.emit(isEditing ? "stop_typing_edit_group" : "stop_typing_group", { groupId: activeGroupId, senderPhone: phone });
                  }, 2000);
                }}
                onKeyDown={(e) => {
                  if (
                    e.key === "/" &&
                    e.currentTarget.value.length === 0 &&
                    !e.isComposing &&
                    !editingMsg &&
                    !e.ctrlKey &&
                    !e.metaKey &&
                    !e.altKey
                  ) {
                    e.preventDefault();
                    setQuickRepliesOpen(true);
                    setAddingReply(false);
                    return;
                  }
                  if (e.key === "Enter" && !e.shiftKey) {
                    e.preventDefault();
                    sendGroupMessage();
                  }
                  if (e.key === "Escape" && editingMsg) {
                    socket.emit("stop_typing_edit_group", { groupId: activeGroupId, senderPhone: phone });
                    setEditingMsg(null);
                    setGroupInput("");
                  }
                }}
              />
              {editingMsg ? (
                <div style={{ display: "flex", gap: "6px" }}>
                  <button
                    className="sw-send-btn active"
                    onClick={sendGroupMessage}
                    title="Confirmar edición (Enter)"
                    style={{ borderRadius: "8px", padding: "8px 14px", fontSize: "13px" }}
                  >
                    ✏️ Editar
                  </button>
                  <button
                    className="sw-send-btn"
                    onClick={() => {
                      socket.emit("stop_typing_edit_group", { groupId: activeGroupId, senderPhone: phone });
                      setEditingMsg(null);
                      setGroupInput("");
                    }}
                    title="Cancelar (Esc)"
                    style={{ borderRadius: "8px", padding: "8px 14px", fontSize: "13px", background: "rgba(100,116,139,0.3)" }}
                  >
                    ✕ Cancelar
                  </button>
                </div>
              ) : groupInput.trim() || pendingFiles.length > 0 ? (
                <button
                  className="sw-send-btn active"
                  onClick={sendGroupMessage}
                  disabled={filesLoading}
                >
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" width="20" height="20">
                    <line x1="22" y1="2" x2="11" y2="13" />
                    <polygon points="22 2 15 22 11 13 2 9 22 2" />
                  </svg>
                </button>
              ) : (
                <button
                  className="sw-mic-btn"
                  onClick={startRecording}
                  title="Grabar mensaje de voz"
                  disabled={filesLoading}
                >
                  <svg
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  >
                    <path d="M12 1a3 3 0 0 0-3 3v8a3 3 0 0 0 6 0V4a3 3 0 0 0-3-3z" />
                    <path d="M19 10v2a7 7 0 0 1-14 0v-2" />
                    <line x1="12" y1="19" x2="12" y2="23" />
                    <line x1="8" y1="23" x2="16" y2="23" />
                  </svg>
                </button>
              )}
                </>
              )}
            </div>

            {/* Panel de info del grupo */}
            {groupInfoPanelOpen && (
              <GroupInfoPanel
                group={groupInfo}
                members={groupMembers}
                myRole={myGroupRole}
                myCanAddMembers={myCanAddMembers}
                currentUserPhone={phone}
                onClose={() => setGroupInfoPanelOpen(false)}
                onAddMember={() => setAddMemberModalOpen(true)}
                onRemoveMember={(memberPhone) => removeGroupMember(activeGroupId, memberPhone)}
                onTogglePermission={(memberPhone, canAdd) => toggleMemberPermission(activeGroupId, memberPhone, canAdd)}
                onLeaveGroup={() => leaveGroup(activeGroupId)}
                onDeleteGroup={() => deleteGroup(activeGroupId)}
                onEditGroup={() => {/* TODO: Edit group modal */}}
              />
            )}
          </div>
        ) : (
          <div className="sw-welcome">
            <div className="sw-welcome-icon">
              <svg
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.5"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <path d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5z" />
              </svg>
            </div>
            <h2>Bienvenido a Switchear</h2>
            <p>Selecciona una conversación para comenzar</p>
          </div>
        )}
      </main>

      {quickRepliesOpen && (
        <div
          className="sw-quick-replies-overlay"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) setQuickRepliesOpen(false);
          }}
        >
          <section
            className="sw-quick-replies-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="sw-quick-replies-title"
          >
            <header className="sw-quick-replies-modal-header">
              <div>
                <h2 id="sw-quick-replies-title">Respuestas rápidas</h2>
                <p>Elige una para agregarla al mensaje, o crea una nueva.</p>
              </div>
              <button
                className="sw-quick-replies-close"
                onClick={() => setQuickRepliesOpen(false)}
                aria-label="Cerrar respuestas rápidas"
              >
                ×
              </button>
            </header>
            <div className="sw-quick-replies-list">
              {(QUICK_REPLIES[currentWorkspace] || []).map((reply) => (
                <button
                  key={reply.id}
                  className="sw-quick-reply-chip"
                  onClick={() => chooseQuickReply(reply.text)}
                >
                  <span className="sw-quick-reply-emoji">{reply.emoji}</span>
                  <span className="sw-quick-reply-text">{reply.text}</span>
                </button>
              ))}
              {dbReplies
                .filter((reply) =>
                  reply.workspace === currentWorkspace || reply.workspace === "general",
                )
                .map((reply) => (
                  <div key={reply.id} className="sw-quick-reply-chip sw-quick-reply-custom">
                    <button
                      className="sw-quick-reply-use-btn"
                      onClick={() => chooseQuickReply(reply.text)}
                    >
                      <span className="sw-quick-reply-emoji">{reply.emoji}</span>
                      <span className="sw-quick-reply-text">{reply.text}</span>
                    </button>
                    {reply.workspace === "general" && (
                      <span className="sw-qr-badge-general">General</span>
                    )}
                    <button
                      className="sw-quick-reply-delete"
                      title="Eliminar respuesta"
                      aria-label="Eliminar respuesta rápida"
                      onClick={() => deleteQuickReply(reply)}
                    >
                      ×
                    </button>
                  </div>
                ))}
              {dbReplies.filter((reply) =>
                reply.workspace === currentWorkspace || reply.workspace === "general",
              ).length === 0 && (QUICK_REPLIES[currentWorkspace] || []).length === 0 && (
                <p className="sw-quick-replies-empty">Aún no hay respuestas rápidas.</p>
              )}
            </div>
            {addingReply ? (
              <form
                className="sw-quick-reply-add-form"
                onSubmit={(event) => {
                  event.preventDefault();
                  saveQuickReply();
                }}
              >
                <div className="sw-quick-reply-add-row">
                  <input
                    type="text"
                    className="sw-quick-reply-emoji-input"
                    value={newReplyEmoji}
                    onChange={(event) => setNewReplyEmoji(event.target.value)}
                    maxLength={2}
                    placeholder="💬"
                    aria-label="Emoji de la respuesta"
                  />
                  <input
                    type="text"
                    className="sw-quick-reply-text-input"
                    value={newReplyText}
                    onChange={(event) => setNewReplyText(event.target.value)}
                    placeholder="Escribe tu respuesta rápida..."
                    autoFocus
                    maxLength={2000}
                  />
                </div>
                <div className="sw-qr-scope-row">
                  <span className="sw-qr-scope-label">Guardar en:</span>
                  <button
                    type="button"
                    className={`sw-qr-scope-btn ${newReplyScope === "current" ? "active" : ""}`}
                    onClick={() => setNewReplyScope("current")}
                  >
                    {WORKSPACES.find((workspace) => workspace.id === currentWorkspace)?.icon}{" "}
                    {WORKSPACES.find((workspace) => workspace.id === currentWorkspace)?.name}
                  </button>
                  <button
                    type="button"
                    className={`sw-qr-scope-btn ${newReplyScope === "general" ? "active" : ""}`}
                    onClick={() => setNewReplyScope("general")}
                  >
                    🌐 General (todos)
                  </button>
                </div>
                <div className="sw-quick-reply-add-actions">
                  <button
                    type="button"
                    className="sw-qr-cancel"
                    disabled={savingReply}
                    onClick={() => {
                      setAddingReply(false);
                      setNewReplyText("");
                    }}
                  >
                    Cancelar
                  </button>
                  <button
                    type="submit"
                    className="sw-qr-save"
                    disabled={!newReplyText.trim() || savingReply}
                  >
                    {savingReply ? "Guardando..." : "Guardar"}
                  </button>
                </div>
              </form>
            ) : (
              <button
                className="sw-quick-reply-add-btn"
                onClick={() => setAddingReply(true)}
              >
                <span aria-hidden="true">＋</span> Agregar respuesta
              </button>
            )}
            <p className="sw-quick-replies-shortcut">Atajo: escribe / con el campo de mensaje vacío.</p>
          </section>
        </div>
      )}

      <NewConversationModal
        isOpen={modalOpen}
        newPhone={newPhone}
        newCountry={newCountry}
        newContactName={newContactName}
        modalError={modalError}
        checkingContact={checkingContact}
        countryDropdownOpen={countryDropdownOpen}
        onPhoneChange={(val) => {
          if (modalError) setModalError("");
          const clean = val.replace(/\D/g, "");
          if (clean.length <= newCountry.maxLength) setNewPhone(clean);
        }}
        onCountryChange={(c) => {
          setNewCountry(c);
          setCountryDropdownOpen(false);
          setNewPhone("");
        }}
        onContactNameChange={setNewContactName}
        onSubmit={handleStartChat}
        onClose={() => {
          setModalOpen(false);
          setNewPhone("");
          setNewContactName("");
          setModalError("");
        }}
        onToggleCountryDropdown={() => setCountryDropdownOpen(!countryDropdownOpen)}
      />

      <ImageLightbox
        imageUrl={lightboxImg}
        onClose={() => setLightboxImg(null)}
      />

      <CreateGroupModal
        isOpen={createGroupModalOpen}
        onClose={() => setCreateGroupModalOpen(false)}
        onGroupCreated={(group) => {
          // Agregar el grupo a la lista
          setGroups((prev) => [
            {
              id: `group_${group.id}`,
              groupId: group.id,
              name: group.name,
              avatar: group.name.substring(0, 2).toUpperCase(),
              isGroup: true,
              memberCount: 1,
              unread: 0,
              lastMsg: "",
              lastMsgFrom: null,
              time: new Date().toLocaleTimeString("es-CO", {
                hour: "2-digit",
                minute: "2-digit",
              }),
              workspace: group.workspace || "personal",
            },
            ...prev,
          ]);
          // Abrir el grupo recién creado
          openGroup({
            groupId: group.id,
            name: group.name,
          });
        }}
      />

      <AddMemberModal
        isOpen={addMemberModalOpen}
        groupId={activeGroupId}
        existingMembers={groupMembers}
        onClose={() => setAddMemberModalOpen(false)}
        onMemberAdded={() => {
          // Recargar miembros
          if (activeGroupId) {
            instance.get(`/groups/${activeGroupId}`).then((res) => {
              if (res.data.success) {
                setGroupMembers(res.data.members);
              }
            });
          }
        }}
      />

      {/* ── WhatsApp Manager Modal ──────────────────────── */}
      <WhatsAppManager
        isOpen={whatsAppManagerOpen}
        registeredPhone={phone}
        onClose={() => {
          setWhatsAppManagerOpen(false);
          if (returnToSettings) {
            setReturnToSettings(false);
            setSettingsOpen(true);
          }
        }}
      />

      {accountSessionsOpen && (
        <AccountSessions
          currentPhone={phone}
          onClose={() => {
            setAccountSessionsOpen(false);
            setSettingsOpen(true);
          }}
          onAdd={() => {
            setAccountSessionsOpen(false);
            onAddSession();
          }}
          onSwitch={(session) => {
            setAccountSessionsOpen(false);
            onSwitchSession(session);
          }}
          onLogout={onLogout}
        />
      )}

      {/* Menú contextual de mensajes */}
      {msgContextMenu && (
        <>
          <div
            style={{ position: "fixed", inset: 0, zIndex: 9998 }}
            onClick={() => setMsgContextMenu(null)}
          />
          <div
            style={{
              position: "fixed",
              left: msgContextMenu.x,
              top: msgContextMenu.y,
              background: "rgba(15, 23, 42, 0.98)",
              border: "1px solid rgba(255, 255, 255, 0.12)",
              borderRadius: "12px",
              padding: "6px",
              zIndex: 9999,
              minWidth: "160px",
              boxShadow: "0 10px 30px rgba(0, 0, 0, 0.5)",
            }}
          >
            <button
              style={{
                display: "flex", alignItems: "center", gap: "8px",
                width: "100%", padding: "8px 12px", border: "none",
                background: "transparent", color: "#e2e8f0", cursor: "pointer",
                borderRadius: "8px", fontSize: "13px", textAlign: "left",
              }}
              onMouseEnter={(e) => e.target.style.background = "rgba(255,255,255,0.06)"}
              onMouseLeave={(e) => e.target.style.background = "transparent"}
              onClick={() => startReply(msgContextMenu.msg, msgContextMenu.isGroup)}
            >
              ↩ Responder
            </button>
            <button
              style={{
                display: "flex", alignItems: "center", gap: "8px",
                width: "100%", padding: "8px 12px", border: "none",
                background: "transparent", color: "#e2e8f0", cursor: "pointer",
                borderRadius: "8px", fontSize: "13px", textAlign: "left",
              }}
              onMouseEnter={(e) => e.target.style.background = "rgba(255,255,255,0.06)"}
              onMouseLeave={(e) => e.target.style.background = "transparent"}
              onClick={() => startEditMessage(msgContextMenu.msg, msgContextMenu.isGroup)}
            >
              ✏️ Editar
            </button>
            <button
              style={{
                display: "flex", alignItems: "center", gap: "8px",
                width: "100%", padding: "8px 12px", border: "none",
                background: "transparent", color: "#ef4444", cursor: "pointer",
                borderRadius: "8px", fontSize: "13px", textAlign: "left",
              }}
              onMouseEnter={(e) => e.target.style.background = "rgba(239,68,68,0.1)"}
              onMouseLeave={(e) => e.target.style.background = "transparent"}
              onClick={() => deleteMessage(msgContextMenu.msg, msgContextMenu.isGroup)}
            >
              🗑️ Eliminar
            </button>
          </div>
        </>
      )}

      {toastMsg && (
        <div className="sw-toast">{toastMsg}</div>
      )}
    </div>
  );
}

export default Header;
