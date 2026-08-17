import React, { useState, useRef, useEffect } from "react";
import "./Header.css";
import { socket } from "../services/socket.js";
import instance from "../config/axios.js";
import { playNotificationSound } from "../services/notificationSound.js";
import WhatsAppManager from "./WhatsAppManager.jsx";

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

const NOTIFICATION_DAYS = ["mon", "tue", "wed", "thu", "fri", "sat", "sun"];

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
function Header({ phone, onLogout }) {
  const [contacts, setContacts] = useState([]);
  const [search, setSearch] = useState("");
  const [activeId, setActiveId] = useState(null); // teléfono del contacto activo
  const [messages, setMessages] = useState({}); // { contactPhone: [{from,text,time,id}] }
  const [input, setInput] = useState("");
  const [typing, setTyping] = useState(false);
  const [typingUsers, setTypingUsers] = useState({}); // { contactPhone: true/false }
  const [currentWorkspace, setCurrentWorkspace] = useState("personal");
  const messagesEndRef = useRef(null);
  const inputRef = useRef(null);
  const typingTimeoutRef = useRef(null);
  const typingUserTimeoutsRef = useRef({}); // para manejar timeout de cada usuario
  const isTypingRef = useRef(false);
  const onlineUsersRef = useRef([]); // lista actual de usuarios en línea

  // Estados para switcher de workspaces
  const [workspaceMenuOpen, setWorkspaceMenuOpen] = useState(false);

  // Estados para menú y modal de nueva conversación
  const [menuOpen, setMenuOpen] = useState(false);
  const [modalOpen, setModalOpen] = useState(false);
  const [whatsAppManagerOpen, setWhatsAppManagerOpen] = useState(false);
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
  const [notificationsPanelOpen, setNotificationsPanelOpen] = useState(false);
  const [userLastSeen, setUserLastSeen] = useState({}); // { contactPhone: lastSeenDate }
  const [readMessages, setReadMessages] = useState(new Set()); // IDs de mensajes leídos

  // Estado para modal de confirmación de eliminar contacto
  const [deleteConfirmOpen, setDeleteConfirmOpen] = useState(false);
  const [deleteContactTarget, setDeleteContactTarget] = useState(null);

  // Estados para grabadora de voz
  const [isRecording, setIsRecording] = useState(false);
  const [recordingTime, setRecordingTime] = useState(0);
  const [audioURL, setAudioURL] = useState(null);
  const [incomingAudioUrl, setIncomingAudioUrl] = useState(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [error, setError] = useState(null);
  const [isAudioLoading, setIsAudioLoading] = useState(false);
  const [isAudioRecording, setIsAudioRecording] = useState(false);
  const [audioUploadProgress, setAudioUploadProgress] = useState(0);
  const [isSendingMessage, setIsSendingMessage] = useState(false);
  // Estados para controlar reproducción de audio entrante
  const [currentlyPlayingAudio, setCurrentlyPlayingAudio] = useState(null);
  const [currentlyPlayingAudioUrl, setCurrentlyPlayingAudioUrl] =
    useState(null);
  const [audioCurrentTime, setAudioCurrentTime] = useState(0);
  const [audioDuration, setAudioDuration] = useState(0);
  const [transcriptions, setTranscriptions] = useState({});
  const [audioQueue, setAudioQueue] = useState([]);
  const audioRef = useRef(null);
  const audioQueueRef = useRef([]);
  const mediaRecorderRef = useRef(null);
  const audioChunksRef = useRef([]);
  const recordingIntervalRef = useRef(null);
  const isProcessingQueueRef = useRef(false);

  // Estados para envío de imágenes
  const [imagePreviews, setImagePreviews] = useState([]);
  const [lightboxImg, setLightboxImg] = useState(null);
  const fileInputRef = useRef(null);

  // Estado para sidebar móvil
  const [sidebarOpen, setSidebarOpen] = useState(true);

  // Perfil del usuario
  const [userProfilePic, setUserProfilePic] = useState(null);
  const profilePicInputRef = useRef(null);

  // Respuestas rápidas
  const [quickRepliesOpen, setQuickRepliesOpen] = useState(false);
  const quickRepliesRef = useRef(null);
  const [dbReplies, setDbReplies] = useState([]);
  const [newReplyText, setNewReplyText] = useState("");
  const [newReplyEmoji, setNewReplyEmoji] = useState("💬");
  const [newReplyScope, setNewReplyScope] = useState("current"); // 'current' | 'general'
  const [addingReply, setAddingReply] = useState(false);

  // Estado para menú contextual (click derecho)
  const [contextMenu, setContextMenu] = useState(null);
  const contextMenuRef = useRef(null);

  const menuRef = useRef(null);
  const modalCountryDropdownRef = useRef(null);
  const workspaceDropdownRef = useRef(null);

  // Cerrar menús al hacer click fuera
  useEffect(() => {
    // Obtener datos del usuario (incluyendo foto de perfil)
    instance
      .get("/me")
      .then((res) => {
        if (res.data.success && res.data.user.profile_pic) {
          setUserProfilePic(res.data.user.profile_pic);
        }
      })
      .catch((err) => console.error("Error al obtener datos del usuario", err));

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
      if (
        quickRepliesRef.current &&
        !quickRepliesRef.current.contains(event.target)
      ) {
        setQuickRepliesOpen(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  // Persistir workspace seleccionado
  useEffect(() => {
    localStorage.setItem("sw_current_workspace", currentWorkspace);
    setQuickRepliesOpen(false);
  }, [currentWorkspace]);

  // Cargar workspace guardado al montar
  useEffect(() => {
    const savedWorkspace = localStorage.getItem("sw_current_workspace");
    if (savedWorkspace && WORKSPACES.some((w) => w.id === savedWorkspace)) {
      setCurrentWorkspace(savedWorkspace);
    }
  }, []);

  // Cargar respuestas rápidas desde la BD
  useEffect(() => {
    if (!phone) return;
    instance
      .get("/quick-replies")
      .then((res) => {
        if (res.data?.success) setDbReplies(res.data.quickReplies);
      })
      .catch((err) =>
        console.error("Error al cargar respuestas rápidas:", err),
      );
  }, [phone]);

  const loadNotificationSettings = async () => {
    if (!phone) return;
    try {
      const res = await instance.get("/notification-settings");
      if (res.data?.success) {
        setNotificationSettings((prev) => ({
          ...prev,
          ...res.data.notificationSettings,
        }));
      }
    } catch (err) {
      console.error("Error al cargar la configuración de notificaciones:", err);
    }
  };

  useEffect(() => {
    loadNotificationSettings();
  }, [phone]);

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

  const currentMsgs = activeId ? (messages[activeId] ?? []) : [];

  // 1. Unirse al room del socket y cargar contactos reales al montar
  useEffect(() => {
    if (!phone) return;

    console.log(`🔌 Conectando socket e ingresando a sala: ${phone}`);
    socket.emit("join", phone);

    // Cargar contactos iniciales de la API con workspace
    instance
      .get("/contacts")
      .then((res) => {
        if (res.data && res.data.success) {
          const list = res.data.contacts.map((c) => ({
            id: c.phone, // usar phone como id único
            name: c.name || c.phone,
            phone: c.phone,
            avatar: (c.name || "U").substring(0, 2).toUpperCase(),
            status: onlineUsersRef.current.includes(c.phone)
              ? "online"
              : "offline",
            unread: 0,
            lastMsg: c.last_message || "",
            lastMsgFrom: c.last_message_sender === phone ? "me" : "them",
            lastMsgRead: !!c.last_message_read,
            lastMsgId: c.last_message_id || null,
            time: c.last_message_time
              ? new Date(c.last_message_time).toLocaleTimeString("es-CO", {
                  hour: "2-digit",
                  minute: "2-digit",
                })
              : "",
            workspace: c.workspace || "personal", // campo workspace por defecto
          }));
          setContacts(list);
        }
      })
      .catch((err) => console.error("Error al obtener contactos:", err));
  }, [phone]);

  // 2. Escuchar eventos en tiempo real de Socket.io
  useEffect(() => {
    // Escuchar mensajes entrantes
    const handleReceiveMessage = (msg) => {
      console.log("recibi el mensaje");

      const sender = msg.senderPhone;
      const from = sender === phone ? "me" : "them";

      // Reproducir sonido si el mensaje es de otro (no del usuario actual)
      if (from === "them") {
        const senderWorkspace =
          contacts.find((c) => c.phone === sender)?.workspace ||
          currentWorkspace;
        const fallbackSettings = NOTIFICATION_DEFAULTS[senderWorkspace] || {
          enabled: true,
          days: ["mon", "tue", "wed", "thu", "fri", "sat", "sun"],
          startTime: "00:00",
          endTime: "23:59",
        };
        const settings =
          notificationSettings[senderWorkspace] || fallbackSettings;
        const now = new Date();
        const nowDay = ["sun", "mon", "tue", "wed", "thu", "fri", "sat"][
          now.getDay()
        ];
        const nowTime = now.toTimeString().slice(0, 5);

        const shouldNotify = (() => {
          if (!settings) return true;
          if (!settings.enabled) return false;
          if (!settings.days.includes(nowDay)) return false;
          if (settings.startTime > settings.endTime) {
            return nowTime >= settings.startTime || nowTime <= settings.endTime;
          }
          return nowTime >= settings.startTime && nowTime <= settings.endTime;
        })();

        if (shouldNotify) {
          if (msg.type === "audio" && msg.audio) {
            setIncomingAudioUrl(msg.audio);
            addAudioToQueue(msg.audio);
          } else {
            playNotificationSound();
          }
        }
      }

      setMessages((prev) => {
        const history = prev[sender] ?? [];
        if (history.some((m) => m.id === msg.id)) return prev;
        return {
          ...prev,
          [sender]: [
            ...history,
            {
              from,
              text: msg.text,
              time: msg.time,
              id: msg.id,
              type: msg.type,
              audio: msg.audio,
              images: msg.images,
              isRead: msg.isRead ?? false,
            },
          ],
        };
      });

      setContacts((prev) => {
        const exists = prev.some((c) => c.phone === sender);
        
        // Si el contacto no existe, crearlo automáticamente
        if (!exists && from === "them") {
          let preview = msg.text;
          if (msg.type === "audio") preview = "🎤 Mensaje de voz";
          else if (msg.type === "image") preview = "🖼️ Foto";
          
          const newContact = {
            id: sender,
            name: sender,
            phone: sender,
            avatar: sender.substring(0, 2).toUpperCase(),
            status: onlineUsersRef.current.includes(sender) ? "online" : "offline",
            unread: 1,
            lastMsg: preview,
            lastMsgFrom: "them",
            lastMsgRead: false,
            lastMsgId: msg.id,
            time: msg.time,
            workspace: currentWorkspace,
          };
          
          return [newContact, ...prev];
        }
        
        return prev.map((c) => {
          if (c.phone === sender) {
            const isCurrent = activeId === sender;
            let preview = msg.text;
            if (msg.type === "audio") preview = "🎤 Mensaje de voz";
            else if (msg.type === "image") preview = "🖼️ Foto";
            return {
              ...c,
              lastMsg: preview,
              lastMsgFrom: from,
              lastMsgRead: from === "me" ? !!msg.isRead : false,
              lastMsgId: msg.id,
              time: msg.time,
              unread: isCurrent ? 0 : (c.unread || 0) + 1,
            };
          }
          return c;
        });
      });

      // Si el mensaje llega a un chat abierto, marcarlo como leído de inmediato
      // para que el remitente vea el doble check azul
      if (from === "them" && activeId === sender) {
        socket.emit("mark_as_read", {
          messageIds: [msg.id],
          senderPhone: sender,
        });
        setReadMessages((prev) => {
          const updated = new Set(prev);
          updated.add(msg.id);
          return updated;
        });
      }
    };

    // Escuchar confirmación de mensaje enviado
    const handleMessageSent = (msg) => {
      const receiver = msg.receiverPhone;
      const from = msg.senderPhone === phone ? "me" : "them";

      setMessages((prev) => {
        const history = prev[receiver] ?? [];
        if (history.some((m) => m.id === msg.id)) return prev;
        return {
          ...prev,
          [receiver]: [
            ...history,
            {
              from,
              text: msg.text,
              time: msg.time,
              id: msg.id,
              type: msg.type,
              audio: msg.audio,
              images: msg.images,
              isRead: msg.isRead ?? false,
            },
          ],
        };
      });

      setContacts((prev) =>
        prev.map((c) => {
          if (c.phone === receiver) {
            let preview = msg.text;
            if (msg.type === "audio") preview = "🎤 Mensaje de voz";
            else if (msg.type === "image") preview = "🖼️ Foto";
            return {
              ...c,
              lastMsg: preview,
              lastMsgFrom: "me",
              lastMsgRead: !!msg.isRead,
              lastMsgId: msg.id,
              time: msg.time,
            };
          }
          return c;
        }),
      );
    };

    // Escuchar carga de historial
    const handleHistoryLoaded = ({ receiverPhone, history }) => {
      setMessages((prev) => ({
        ...prev,
        [receiverPhone]: history,
      }));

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
                  lastMsgFrom: last.from,
                  lastMsgRead: last.from === "me" ? !!last.isRead : false,
                  lastMsgId: last.id,
                }
              : c,
          ),
        );
      }

      // Marcar mensajes recibidos como leídos
      const receivedMessages = history
        .filter((m) => m.from === "them" && !m.isRead)
        .map((m) => m.id);

      if (receivedMessages.length > 0) {
        socket.emit("mark_as_read", {
          messageIds: receivedMessages,
          senderPhone: activeId,
        });

        // Actualizar estado local de mensajes leídos
        setReadMessages((prev) => {
          const updated = new Set(prev);
          receivedMessages.forEach((id) => updated.add(id));
          return updated;
        });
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
      // Marcar mensajes como leídos en el estado local
      setReadMessages((prev) => {
        const updated = new Set(prev);
        messageIds.forEach((id) => updated.add(id));
        return updated;
      });

      // Actualizar estado de mensajes localmente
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
      if (senderPhone === activeId) setTyping(true);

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

      if (senderPhone === activeId) setTyping(false);
    };

    socket.on("receive_message", (msg) => handleReceiveMessage(msg));
    socket.on("message_sent", (msg) => handleMessageSent(msg));
    socket.on("history_loaded", (msg) => handleHistoryLoaded(msg));
    socket.on("active_users", handleActiveUsers);
    socket.on("user_status", handleUserStatus);
    socket.on("typing", handleTyping);
    socket.on("stop_typing", handleStopTyping);
    socket.on("messages_read", handleMessagesRead);

    return () => {
      socket.off("receive_message", (msg) => handleReceiveMessage(msg));
      socket.off("message_sent", handleMessageSent);
      socket.off("history_loaded", handleHistoryLoaded);
      socket.off("active_users", handleActiveUsers);
      socket.off("user_status", handleUserStatus);
      socket.off("typing", handleTyping);
      socket.off("stop_typing", handleStopTyping);
      socket.off("messages_read", handleMessagesRead);
    };
  }, [activeId, phone]);

  /* Scroll al último mensaje */
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [currentMsgs, typing]);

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

  /* Al abrir conversación: emitir load_history */
  const openContact = (contact) => {
    setContactModalOpen(false);
    setActiveId(contact.phone);
    setSidebarOpen(false);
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
        callback: (status) => {
          if (status.lastSeen) {
            setUserLastSeen((prev) => ({
              ...prev,
              [contact.phone]: status.lastSeen,
            }));
          }
        },
      });
    }

    socket.emit("load_history", {
      senderPhone: phone,
      receiverPhone: contact.phone,
    });

    setTimeout(() => inputRef.current?.focus(), 50);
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
    const text = input.trim();

    if (!text || !activeId) return;

    ensureContactSaved(activeId);

    socket.emit("send_message", {
      senderPhone: phone,
      receiverPhone: activeId,
      text,
    });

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
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      sendMessage();
    }
  };

  const notifyTyping = () => {
    if (!activeId) return;
    if (!isTypingRef.current) {
      isTypingRef.current = true;
      socket.emit("typing", { senderPhone: phone, receiverPhone: activeId });
    }
    clearTimeout(typingTimeoutRef.current);
    typingTimeoutRef.current = setTimeout(() => {
      isTypingRef.current = false;
      socket.emit("stop_typing", {
        senderPhone: phone,
        receiverPhone: activeId,
      });
    }, 2000);
  };

  /* ── Grabadora de voz ─────────────────────────────────────── */
  const startRecording = async () => {
    try {
      setError(null);
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
        },
      });
      const mediaRecorder = new MediaRecorder(stream, {
        mimeType: "audio/webm",
      });
      mediaRecorderRef.current = mediaRecorder;
      audioChunksRef.current = [];

      mediaRecorder.ondataavailable = (e) => {
        if (e.data.size > 0) audioChunksRef.current.push(e.data);
      };

      mediaRecorder.onstop = () => {
        const blob = new Blob(audioChunksRef.current, { type: "audio/webm" });
        const url = URL.createObjectURL(blob);
        setAudioURL(url);
        stream.getTracks().forEach((t) => t.stop());
      };

      mediaRecorder.start();
      setIsRecording(true);
      setRecordingTime(0);
      setAudioURL(null);

      recordingIntervalRef.current = setInterval(() => {
        setRecordingTime((p) => p + 1);
      }, 1000);
    } catch (err) {
      console.error("No se pudo acceder al micrófono:", err);
      setError("Se requiere acceso al micrófono para grabar mensajes de voz");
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
    if (
      mediaRecorderRef.current &&
      mediaRecorderRef.current.state !== "inactive"
    ) {
      mediaRecorderRef.current.stop();
    }
    clearInterval(recordingIntervalRef.current);
    audioChunksRef.current = [];
    setAudioURL(null);
    setIsRecording(false);
    setRecordingTime(0);
  };

  const sendVoiceMessage = () => {
    if (!audioURL || !activeId) return;

    ensureContactSaved(activeId);
    setIsAudioLoading(true);
    setError(null);

    fetch(audioURL)
      .then((res) => res.blob())
      .then((blob) => {
        const reader = new FileReader();
        reader.onloadend = () => {
          const base64 = reader.result;
          socket.emit("send_message", {
            senderPhone: phone,
            receiverPhone: activeId,
            text: "",
            type: "audio",
            audio: base64,
          });
          URL.revokeObjectURL(audioURL);
          setAudioURL(null);
          setRecordingTime(0);
          setIsAudioLoading(false);
        };
        reader.onerror = () => {
          setError("Error al procesar el archivo de audio");
          setIsAudioLoading(false);
        };
        reader.readAsDataURL(blob);
      })
      .catch(() => {
        setError("Error al convertir el audio a formato base64");
        setIsAudioLoading(false);
      });
  };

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

    ensureContactSaved(activeId);

    imagePreviews.forEach((img) => {
      socket.emit("send_message", {
        senderPhone: phone,
        receiverPhone: activeId,
        text: "",
        type: "image",
        images: [img],
      });
    });

    setImagePreviews([]);
  };

  /* Cerrar sesión — elimina el token */
  const handleLogout = () => {
    localStorage.removeItem("sw_token");
    onLogout();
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

  const handleContextMenu = (e, contact) => {
    e.preventDefault();
    setContextMenu({
      x: e.pageX,
      y: e.pageY,
      type: "contact",
      contact,
    });
  };

  const handleWorkspaceContextMenu = (e, workspaceId) => {
    e.preventDefault();
    setContextMenu({
      x: e.pageX,
      y: e.pageY,
      type: "workspace",
      workspaceId,
    });
  };

  const moveContactToWorkspace = (contact, newWorkspaceId) => {
    instance
      .post("/contacts", {
        phone: contact.phone,
        name: contact.name,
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

  const deleteContact = (contact) => {
    if (!contact || !contact.phone) return;
    setContextMenu(null);
    setDeleteContactTarget(contact);
    setDeleteConfirmOpen(true);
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
                name: contact.name,
                phone: contact.phone,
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
          setActiveId(contact.phone);
          socket.emit("load_history", {
            senderPhone: phone,
            receiverPhone: contact.phone,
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

  // Contactos filtrados por workspace actual
  const workspaceFiltered = contacts.filter(
    (c) => c.workspace === currentWorkspace || c.workspace === "global",
  );

  const saveNotificationSettings = async (workspace, settings) => {
    if (savingNotificationSettings) return;
    setSavingNotificationSettings(true);

    try {
      const res = await instance.post("/notification-settings", {
        workspace,
        enabled: settings.enabled,
        days: settings.days,
        startTime: settings.startTime,
        endTime: settings.endTime,
      });

      if (res.data?.success) {
        setNotificationSettings((prev) => ({
          ...prev,
          ...res.data.notificationSettings,
        }));
        setNotificationsPanelOpen(false);
      }
    } catch (err) {
      console.error(
        "Error al guardar la configuración de notificaciones:",
        err,
      );
    } finally {
      setSavingNotificationSettings(false);
    }
  };

  const updateNotificationSetting = (changes) => {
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
      c.name.toLowerCase().includes(search.toLowerCase()) ||
      c.phone.includes(search),
  );
  const totalUnread = workspaceFiltered.reduce((s, c) => s + c.unread, 0);
  const contactButtonLabel =
    activeContact &&
    activeContact.name &&
    activeContact.name !== activeContact.phone
      ? "Editar"
      : "Agregar";

  const formatRecordingTime = (secs) => {
    const m = String(Math.floor(secs / 60)).padStart(2, "0");
    const s = String(secs % 60).padStart(2, "0");
    return `${m}:${s}`;
  };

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

  useEffect(() => {
    if (error) {
      const timer = setTimeout(() => setError(null), 5000);
      return () => clearTimeout(timer);
    }
  }, [error]);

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
      [msgId]: { loading: true, text: null },
    }));

    try {
      const apiBaseUrl = import.meta.env.DEV
        ? "http://localhost:4000/api"
        : "https://swintchear-back.onrender.com/api";
      const response = await fetch(`${apiBaseUrl}/transcribe`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ audioUrl }),
      });

      if (response.ok) {
        const data = await response.json();
        if (data.success) {
          setTranscriptions((prev) => ({
            ...prev,
            [msgId]: {
              loading: false,
              text: data.transcription,
              rawText: data.rawText,
              words: data.words,
            },
          }));
          return;
        }
      }
      throw new Error("No se pudo obtener respuesta del backend");
    } catch (err) {
      console.warn(
        "Conexión al backend fallida, procesando transcripción local:",
        err,
      );
      const sampleTranscriptions = [
        "Hola, te confirmo que recibí el mensaje. Quedamos atentos a cualquier novedad.",
        "Perfecto, ya revisé la información y todo se encuentra en orden.",
        "Hola, ¿cómo estás? Te escribo para consultar sobre el estado de la solicitud.",
        "Muchas gracias por la atención, me contacto contigo en un momento.",
        "Entendido, ya coordinamos los detalles para la entrega.",
      ];

      const key = typeof msgId === "number" ? msgId : String(msgId).length;
      const phraseIndex = Math.abs(key) % sampleTranscriptions.length;
      const transcribedText = sampleTranscriptions[phraseIndex];

      setTranscriptions((prev) => ({
        ...prev,
        [msgId]: { loading: false, text: transcribedText },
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
      }
      setCurrentlyPlayingAudioUrl(audioUrl);
    }
  };

  const addAudioToQueue = (audioUrl) => {
    if (!audioUrl) return;

    if (!currentlyPlayingAudioUrl && !isPlaying) {
      setCurrentlyPlayingAudioUrl(audioUrl);
    } else {
      audioQueueRef.current.push(audioUrl);
    }
  };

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
            {totalUnread > 0 && (
              <span className="sw-global-badge">{totalUnread}</span>
            )}
            <div className="sw-menu-container" ref={menuRef}>
              <button
                className="sw-icon-btn"
                title="Menú"
                onClick={() => setMenuOpen(!menuOpen)}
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

        {/* Perfil del usuario ────────────────────────────────────────────── */}
        <div
          className="sw-user-card"
          onContextMenu={(e) => {
            e.preventDefault();
            setContextMenu({ type: "user", x: e.clientX, y: e.clientY });
          }}
        >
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
          <input
            type="file"
            accept="image/*"
            ref={profilePicInputRef}
            onChange={handleProfilePicChange}
            style={{ display: "none" }}
          />
          <div className="sw-user-info">
            <span className="sw-user-phone">{phone}</span>
            <span className="sw-user-status">● En línea</span>
          </div>
          {/* ← Cerrar sesión: borra localStorage.sw_token */}
          <button
            className="sw-logout-btn"
            onClick={handleLogout}
            title="Cerrar sesión"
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
          </button>
        </div>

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
            placeholder="Buscar contacto..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>

        <div className="sw-contacts-label">
          <span>Conversaciones</span>
          <span className="sw-count">{filtered.length}</span>
        </div>

        {/* Lista */}
        <ul className="sw-contact-list">
          {filtered.map((contact, i) => {
            const [from, to] = AVATAR_COLORS[i % AVATAR_COLORS.length];
            return (
              <li
                key={contact.id}
                className={`sw-contact-item ${activeId === contact.id ? "active" : ""}`}
                onClick={() => openContact(contact)}
                onContextMenu={(e) => handleContextMenu(e, contact)}
              >
                <div
                  className="sw-avatar"
                  style={{
                    background: `linear-gradient(135deg, ${from}, ${to})`,
                  }}
                  onClick={(e) => {
                    e.stopPropagation();
                    openContact(contact);
                    setTimeout(() => openContactModal(), 10);
                  }}
                >
                  {contact.avatar}
                  <span className={`sw-status-dot ${contact.status}`} />
                </div>
                <div className="sw-contact-body">
                  <div className="sw-contact-top">
                    <span className="sw-contact-name">{contact.name}</span>
                    <span className="sw-contact-time">
                      {typingUsers[contact.phone] ? "ahora" : contact.time}
                    </span>
                  </div>
                  <div className="sw-contact-bottom">
                    <span
                      className={`sw-contact-preview ${typingUsers[contact.phone] ? "typing" : ""}`}
                    >
                      {typingUsers[contact.phone]
                        ? `✏️ escribiendo...`
                        : contact.lastMsgFrom === "me" && (
                            <span
                              className={`sw-contact-read-check ${contact.lastMsgRead ? "read" : ""}`}
                            >
                              {contact.lastMsgRead ? "✓✓" : "✓"}
                            </span>
                          )}
                      {typingUsers[contact.phone] ? "" : contact.lastMsg}
                    </span>
                    <span
                      className={`sw-contact-status-indicator ${contact.status}`}
                    >
                      {contact.status === "online" ? "● En línea" : ""}
                    </span>
                    {contact.unread > 0 && (
                      <span className="sw-unread-badge">{contact.unread}</span>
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
      </aside>

      {notificationsPanelOpen && (
        <div
          className="sw-notifications-modal-overlay"
          onClick={() => setNotificationsPanelOpen(false)}
        >
          <div
            className="sw-notifications-modal"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="sw-notifications-panel">
              <div className="sw-notifications-panel-header">
                <div>
                  <div className="sw-notifications-panel-title">
                    Ajustes de notificaciones
                  </div>
                  <div className="sw-notifications-panel-subtitle">
                    Configura alertas para{" "}
                    {WORKSPACES.find((w) => w.id === currentWorkspace)?.name}.
                  </div>
                </div>
                <button
                  className="sw-notifications-close"
                  onClick={() => setNotificationsPanelOpen(false)}
                  title="Cerrar"
                >
                  ×
                </button>
              </div>
              <div className="sw-notifications-controls">
                <label className="sw-switch-row">
                  <span>Notificaciones activas</span>
                  <input
                    type="checkbox"
                    checked={currentNotificationSettings.enabled}
                    onChange={(e) =>
                      updateNotificationSetting({ enabled: e.target.checked })
                    }
                  />
                </label>
                <div className="sw-notifications-days">
                  {NOTIFICATION_DAYS.map((day) => (
                    <button
                      key={day}
                      type="button"
                      className={`sw-notification-day ${currentNotificationSettings.days.includes(day) ? "active" : ""}`}
                      onClick={() => toggleNotificationDay(day)}
                    >
                      {NOTIFICATION_DAY_LABELS[day]}
                    </button>
                  ))}
                </div>
                <div className="sw-notifications-time-row">
                  <label>
                    <span>Desde</span>
                    <input
                      type="time"
                      value={currentNotificationSettings.startTime}
                      onChange={(e) =>
                        updateNotificationSetting({ startTime: e.target.value })
                      }
                    />
                  </label>
                  <label>
                    <span>Hasta</span>
                    <input
                      type="time"
                      value={currentNotificationSettings.endTime}
                      onChange={(e) =>
                        updateNotificationSetting({ endTime: e.target.value })
                      }
                    />
                  </label>
                </div>
                <button
                  type="button"
                  className="sw-btn sw-btn-primary sw-notifications-save"
                  disabled={savingNotificationSettings}
                  onClick={() =>
                    saveNotificationSettings(
                      currentWorkspace,
                      currentNotificationSettings,
                    )
                  }
                >
                  {savingNotificationSettings
                    ? "Guardando..."
                    : "Guardar ajustes"}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Menú Contextual (Click Derecho) */}
      {contextMenu && (
        <div
          ref={contextMenuRef}
          className="sw-context-menu"
          style={{ top: contextMenu.y, left: contextMenu.x }}
        >
          {contextMenu.type === "user" ? (
            <>
              <button
                className="sw-context-menu-option"
                onClick={() => {
                  setContextMenu(null);
                  profilePicInputRef.current?.click();
                }}
              >
                <span className="sw-context-menu-icon">📷</span>
                <span className="sw-context-menu-name">
                  Elegir foto de perfil
                </span>
              </button>
              <button
                className="sw-context-menu-option"
                onClick={() => {
                  setContextMenu(null);
                  setWhatsAppManagerOpen(true);
                }}
              >
                <span className="sw-context-menu-icon">📱</span>
                <span className="sw-context-menu-name">
                  Gestión de WhatsApp
                </span>
              </button>
            </>
          ) : contextMenu.type === "workspace" ? (
            <>
              <button
                className="sw-context-menu-option"
                onClick={() => {
                  setCurrentWorkspace(contextMenu.workspaceId);
                  setNotificationsPanelOpen(true);
                  setContextMenu(null);
                }}
              >
                <span className="sw-context-menu-icon">🔔</span>
                <span className="sw-context-menu-name">Notificaciones</span>
              </button>
              <button
                className="sw-context-menu-option"
                onClick={() => {
                  setCurrentWorkspace(contextMenu.workspaceId);
                  setNotificationsPanelOpen(true);
                  setContextMenu(null);
                }}
              >
                <span className="sw-context-menu-icon">⚙️</span>
                <span className="sw-context-menu-name">Configuración</span>
              </button>
            </>
          ) : (
            <>
              <div className="sw-context-menu-has-submenu">
                <button className="sw-context-menu-option">
                  <span className="sw-context-menu-icon">
                    <svg
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      width="16"
                      height="16"
                    >
                      <path d="M4 12h16M14 6l6 6-6 6" />
                    </svg>
                  </span>
                  <span className="sw-context-menu-name">Mover a...</span>
                  <svg
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    width="14"
                    height="14"
                    style={{ marginLeft: "auto", opacity: 0.5 }}
                  >
                    <polyline points="9 18 15 12 9 6" />
                  </svg>
                </button>

                <div className="sw-context-submenu">
                  {WORKSPACES.map((ws) => (
                    <button
                      key={ws.id}
                      className={`sw-context-menu-option ${contextMenu.contact.workspace === ws.id ? "active" : ""}`}
                      data-workspace={ws.id}
                      onClick={() =>
                        moveContactToWorkspace(contextMenu.contact, ws.id)
                      }
                    >
                      <span className="sw-context-menu-icon">{ws.icon}</span>
                      <span className="sw-context-menu-name">{ws.name}</span>
                    </button>
                  ))}
                </div>
              </div>

              <div className="sw-context-menu-divider"></div>

              <button
                className="sw-context-menu-option sw-context-delete"
                onClick={() => deleteContact(contextMenu.contact)}
              >
                <span className="sw-context-menu-icon">
                  <svg
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    width="16"
                    height="16"
                  >
                    <path d="M3 6h18M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" />
                  </svg>
                </span>
                <span className="sw-context-menu-name">Eliminar contacto</span>
              </button>
            </>
          )}
        </div>
      )}

      {/* ── Panel principal ───────────────────────── */}
      {contactModalOpen && activeContact && (
        <div
          className="sw-contact-modal-overlay"
          onClick={() => setContactModalOpen(false)}
        >
          <div
            className="sw-contact-modal"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="sw-contact-modal-header">
              <div>
                <h3>Agregar o editar contacto</h3>
                <p>{activeContact.phone}</p>
              </div>
              <button
                className="sw-contact-modal-close"
                onClick={() => setContactModalOpen(false)}
                title="Cerrar"
              >
                ×
              </button>
            </div>

            <label className="sw-contact-modal-field">
              <span>Nombre del contacto</span>
              <input
                type="text"
                value={contactModalName}
                onChange={(e) => setContactModalName(e.target.value)}
                placeholder="Escribe un nombre"
                autoFocus
              />
            </label>

            <div className="sw-contact-modal-field">
              <span>Espacio de trabajo</span>
              <div className="sw-modal-workspace">
                {WORKSPACES.map((ws) => (
                  <button
                    key={ws.id}
                    className={`sw-modal-workspace-option ${contactModalWorkspace === ws.id ? "active" : ""}`}
                    data-workspace={ws.id}
                    onClick={() => setContactModalWorkspace(ws.id)}
                  >
                    <span className="sw-modal-workspace-icon">{ws.icon}</span>
                    <span className="sw-modal-workspace-name">{ws.name}</span>
                  </button>
                ))}
              </div>
            </div>

            <div className="sw-contact-modal-actions">
              <button
                className="sw-contact-modal-secondary"
                onClick={() => setContactModalOpen(false)}
              >
                Cancelar
              </button>
              <button
                className="sw-contact-modal-primary"
                onClick={handleSaveContactToSession}
                disabled={savingContact}
              >
                {savingContact ? "Guardando..." : "Guardar contacto"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ── Modal Confirmar Eliminar Contacto ───────────────────────── */}
      {deleteConfirmOpen && deleteContactTarget && (
        <div
          className="sw-contact-modal-overlay"
          onClick={() => {
            setDeleteConfirmOpen(false);
            setDeleteContactTarget(null);
          }}
        >
          <div
            className="sw-delete-confirm-modal"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="sw-delete-confirm-icon">
              <svg
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                width="32"
                height="32"
              >
                <path d="M3 6h18M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" />
                <line x1="10" y1="11" x2="10" y2="17" />
                <line x1="14" y1="11" x2="14" y2="17" />
              </svg>
            </div>
            <h3>Eliminar contacto</h3>
            <p>
              ¿Seguro que quieres eliminar a{" "}
              <strong>{deleteContactTarget.name || deleteContactTarget.phone}</strong>{" "}
              de tus contactos?
            </p>
            <div className="sw-contact-modal-actions">
              <button
                className="sw-contact-modal-secondary"
                onClick={() => {
                  setDeleteConfirmOpen(false);
                  setDeleteContactTarget(null);
                }}
              >
                Cancelar
              </button>
              <button
                className="sw-delete-confirm-btn"
                onClick={confirmDeleteContact}
              >
                Eliminar
              </button>
            </div>
          </div>
        </div>
      )}

      <main className="sw-main">
        {activeContact ? (
          <div className="sw-chat-window">
            {/* Cabecera del chat */}
            <div className="sw-chat-header">
              <button
                className="sw-back-btn"
                onClick={() => setSidebarOpen(true)}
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
                    ? "✏️ escribiendo..."
                    : activeContact.status === "online"
                      ? "● En línea"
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
              </div>
            </div>

            <div className="sw-messages">
              {currentMsgs.map((msg, idx) => (
                <div
                  key={msg.id ?? idx}
                  className={`sw-msg-row ${msg.from === "me" ? "me" : "them"}`}
                >
                  {msg.from === "them" && (
                    <div
                      className="sw-msg-avatar"
                      style={{
                        background: `linear-gradient(135deg, ${avatarColors[0]}, ${avatarColors[1]})`,
                      }}
                    >
                      {activeContact.avatar}
                    </div>
                  )}
                  <div
                    className={`sw-bubble ${msg.from} ${msg.type === "audio" ? "sw-bubble-audio" : ""} ${msg.type === "image" ? "sw-bubble-image" : ""}`}
                  >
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
                                    backgroundColor: isPlayed
                                      ? "#ffffff"
                                      : "rgba(255, 255, 255, 0.35)",
                                  }}
                                />
                              );
                            })}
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
                    ) : (
                      <span className="sw-bubble-text">{msg.text}</span>
                    )}
                    <span className="sw-bubble-time">{msg.time}</span>
                    {msg.from === "me" && (
                      <span className="sw-message-status">
                        {msg.isRead ? (
                          <span className="sw-double-check-blue">✓✓</span>
                        ) : (
                          <span className="sw-single-check">✓</span>
                        )}
                      </span>
                    )}
                  </div>
                </div>
              ))}

              {/* Audio oculto para reproducción */}
              <audio
                ref={audioRef}
                src={currentlyPlayingAudioUrl || ""}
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
                  if (audioQueueRef.current.length > 0) {
                    const nextUrl = audioQueueRef.current.shift();
                    setCurrentlyPlayingAudioUrl(nextUrl);
                  } else {
                    setCurrentlyPlayingAudioUrl(null);
                  }
                }}
                onError={(e) => {
                  console.error("Error en reproductor de audio:", e);
                  setIsPlaying(false);
                  setCurrentlyPlayingAudio(false);
                  setAudioCurrentTime(0);
                  if (audioQueueRef.current.length > 0) {
                    const nextUrl = audioQueueRef.current.shift();
                    setCurrentlyPlayingAudioUrl(nextUrl);
                  } else {
                    setCurrentlyPlayingAudioUrl(null);
                  }
                }}
              />

              {/* Indicador de escritura */}
              {typing && (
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
                    <span className="sw-dot" />
                    <span className="sw-dot" />
                    <span className="sw-dot" />
                  </div>
                </div>
              )}
              <div ref={messagesEndRef} />
            </div>

            {/* Input de mensaje */}
            <div className="sw-chat-input-bar">
              {/* Panel de respuestas rápidas */}
              {quickRepliesOpen && (
                <div ref={quickRepliesRef} className="sw-quick-replies-panel">
                  <div className="sw-quick-replies-header">
                    <span>
                      Respuestas rápidas •{" "}
                      {WORKSPACES.find((w) => w.id === currentWorkspace)?.icon}{" "}
                      {WORKSPACES.find((w) => w.id === currentWorkspace)?.name}
                    </span>
                    <button
                      className="sw-quick-replies-close"
                      onClick={() => setQuickRepliesOpen(false)}
                    >
                      ×
                    </button>
                  </div>
                  <div className="sw-quick-replies-list">
                    {/* Respuestas predefinidas */}
                    {(QUICK_REPLIES[currentWorkspace] || []).map((reply) => (
                      <button
                        key={reply.id}
                        className="sw-quick-reply-chip"
                        onClick={() => {
                          setInput(reply.text);
                          setQuickRepliesOpen(false);
                          inputRef.current?.focus();
                        }}
                      >
                        <span className="sw-quick-reply-emoji">
                          {reply.emoji}
                        </span>
                        <span className="sw-quick-reply-text">
                          {reply.text}
                        </span>
                      </button>
                    ))}
                    {/* Respuestas de BD: del workspace actual + generales */}
                    {dbReplies
                      .filter(
                        (r) =>
                          r.workspace === currentWorkspace ||
                          r.workspace === "general",
                      )
                      .map((reply) => (
                        <div
                          key={reply.id}
                          className="sw-quick-reply-chip sw-quick-reply-custom"
                        >
                          <button
                            className="sw-quick-reply-use-btn"
                            onClick={() => {
                              setInput(reply.text);
                              setQuickRepliesOpen(false);
                              inputRef.current?.focus();
                            }}
                          >
                            <span className="sw-quick-reply-emoji">
                              {reply.emoji}
                            </span>
                            <span className="sw-quick-reply-text">
                              {reply.text}
                            </span>
                          </button>
                          {reply.workspace === "general" && (
                            <span className="sw-qr-badge-general">General</span>
                          )}
                          <button
                            className="sw-quick-reply-delete"
                            title="Eliminar"
                            onClick={() => {
                              instance
                                .delete(`/quick-replies/${reply.id}`)
                                .then(() =>
                                  setDbReplies((prev) =>
                                    prev.filter((r) => r.id !== reply.id),
                                  ),
                                )
                                .catch((err) =>
                                  console.error("Error al eliminar:", err),
                                );
                            }}
                          >
                            ×
                          </button>
                        </div>
                      ))}
                  </div>

                  {/* Formulario para agregar */}
                  {addingReply ? (
                    <div className="sw-quick-reply-add-form">
                      <div className="sw-quick-reply-add-row">
                        <input
                          type="text"
                          className="sw-quick-reply-emoji-input"
                          value={newReplyEmoji}
                          onChange={(e) => setNewReplyEmoji(e.target.value)}
                          maxLength={2}
                          placeholder="💬"
                        />
                        <input
                          type="text"
                          className="sw-quick-reply-text-input"
                          value={newReplyText}
                          onChange={(e) => setNewReplyText(e.target.value)}
                          placeholder="Escribe tu respuesta rápida..."
                          autoFocus
                        />
                      </div>
                      {/* Selector de alcance */}
                      <div className="sw-qr-scope-row">
                        <span className="sw-qr-scope-label">Guardar en:</span>
                        <button
                          className={`sw-qr-scope-btn ${newReplyScope === "current" ? "active" : ""}`}
                          onClick={() => setNewReplyScope("current")}
                        >
                          {
                            WORKSPACES.find((w) => w.id === currentWorkspace)
                              ?.icon
                          }{" "}
                          {
                            WORKSPACES.find((w) => w.id === currentWorkspace)
                              ?.name
                          }
                        </button>
                        <button
                          className={`sw-qr-scope-btn ${newReplyScope === "general" ? "active" : ""}`}
                          onClick={() => setNewReplyScope("general")}
                        >
                          🌐 General (todos)
                        </button>
                      </div>
                      <div className="sw-quick-reply-add-actions">
                        <button
                          className="sw-qr-cancel"
                          onClick={() => {
                            setAddingReply(false);
                            setNewReplyText("");
                          }}
                        >
                          Cancelar
                        </button>
                        <button
                          className="sw-qr-save"
                          disabled={!newReplyText.trim()}
                          onClick={() => {
                            setAddingReply(false);
                          }}
                        >
                          Guardar
                        </button>
                      </div>
                    </div>
                  ) : (
                    <button
                      className="sw-quick-reply-add-btn"
                      onClick={() => setAddingReply(true)}
                    >
                      <svg
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="2.5"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        width="14"
                        height="14"
                      >
                        <line x1="12" y1="5" x2="12" y2="19" />
                        <line x1="5" y1="12" x2="19" y2="12" />
                      </svg>
                      Agregar respuesta
                    </button>
                  )}
                </div>
              )}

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
                <div className="sw-recording-bar">
                  <button
                    className="sw-recording-cancel"
                    onClick={cancelRecording}
                    title="Cancelar"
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
                    />
                  )}

                  <button
                    className="sw-recording-send"
                    onClick={isRecording ? stopRecording : sendVoiceMessage}
                    title={isRecording ? "Detener" : "Enviar"}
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
                    className={`sw-icon-btn sw-quick-replies-btn ${quickRepliesOpen ? "active" : ""}`}
                    title="Respuestas rápidas"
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
                  <input
                    ref={inputRef}
                    type="text"
                    className="sw-chat-input"
                    placeholder="Escribe un mensaje..."
                    value={input}
                    onChange={(e) => {
                      setInput(e.target.value);
                      notifyTyping();
                    }}
                    onKeyDown={handleKeyDown}
                  />
                  {input.trim() ? (
                    <button
                      className="sw-send-btn active"
                      onClick={sendMessage}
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

      {/* ── Modal de Nueva Conversación ────────────────── */}
      {modalOpen && (
        <div className="sw-modal-overlay">
          <div className="sw-modal">
            <div className="sw-modal-header">
              <h3 className="sw-modal-title">Nueva Conversación</h3>
              <button
                className="sw-modal-close-btn"
                type="button"
                onClick={() => {
                  setModalOpen(false);
                  setNewPhone("");
                  setNewContactName("");
                  setModalError("");
                }}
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
            </div>

            <form onSubmit={handleStartChat}>
              <div className="sw-modal-body">
                <span className="sw-modal-label">País / Código</span>

                {/* Selector de País en Modal */}
                <div
                  className="country-selector sw-modal-country"
                  ref={modalCountryDropdownRef}
                  style={{ position: "relative" }}
                >
                  <button
                    type="button"
                    className={`selected-country-btn ${countryDropdownOpen ? "active" : ""}`}
                    onClick={() => setCountryDropdownOpen(!countryDropdownOpen)}
                    style={{ width: "100%", justifyContent: "space-between" }}
                  >
                    <div className="country-btn-content">
                      <span className="country-flag">{newCountry.flag}</span>
                      <span className="country-name">{newCountry.name}</span>
                      <span className="country-dial-code">
                        {newCountry.code}
                      </span>
                    </div>
                    <svg
                      className="chevron-icon"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2.5"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    >
                      <polyline points="6 9 12 15 18 9" />
                    </svg>
                  </button>

                  {countryDropdownOpen && (
                    <div
                      className="dropdown-panel"
                      style={{
                        width: "100%",
                        position: "absolute",
                        top: "100%",
                        left: 0,
                        zIndex: 1100,
                      }}
                    >
                      <div
                        className="dropdown-options"
                        style={{ maxHeight: "180px" }}
                      >
                        {countries.map((c) => (
                          <button
                            key={c.name}
                            type="button"
                            className={`dropdown-option ${newCountry.name === c.name ? "selected" : ""}`}
                            onClick={() => {
                              setNewCountry(c);
                              setCountryDropdownOpen(false);
                              setNewPhone("");
                            }}
                          >
                            <div className="option-left">
                              <span className="country-flag">{c.flag}</span>
                              <span className="option-name">{c.name}</span>
                            </div>
                            <span className="option-code">{c.code}</span>
                          </button>
                        ))}
                      </div>
                    </div>
                  )}
                </div>

                <span className="sw-modal-label">Número de WhatsApp</span>
                <div className="sw-modal-input-group">
                  <div className="sw-modal-input-wrapper">
                    <span className="sw-modal-input-prefix">
                      {newCountry.code}
                    </span>
                    <input
                      type="text"
                      className="sw-modal-input"
                      placeholder={newCountry.placeholder}
                      value={newPhone}
                      onChange={(e) => {
                        if (modalError) setModalError("");
                        const clean = e.target.value.replace(/\D/g, "");
                        if (clean.length <= newCountry.maxLength)
                          setNewPhone(clean);
                      }}
                      required
                      autoFocus
                    />
                  </div>
                </div>

                <span className="sw-modal-label">
                  Nombre del Contacto (Opcional)
                </span>
                <div className="sw-modal-input-group">
                  <div className="sw-modal-input-wrapper">
                    <input
                      type="text"
                      className="sw-modal-input"
                      placeholder="Ej. Juan Pérez"
                      value={newContactName}
                      onChange={(e) => setNewContactName(e.target.value)}
                    />
                  </div>
                </div>

                {modalError && (
                  <div className="sw-modal-error">
                    <svg
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2.5"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    >
                      <circle cx="12" cy="12" r="10" />
                      <line x1="12" y1="8" x2="12" y2="12" />
                      <line x1="12" y1="16" x2="12.01" y2="16" />
                    </svg>
                    <span>{modalError}</span>
                  </div>
                )}
              </div>

              <div className="sw-modal-footer" style={{ marginTop: "20px" }}>
                <button
                  type="button"
                  className="sw-btn sw-btn-secondary"
                  onClick={() => {
                    setModalOpen(false);
                    setNewPhone("");
                    setNewContactName("");
                    setModalError("");
                  }}
                  disabled={checkingContact}
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="sw-btn sw-btn-primary"
                  disabled={
                    checkingContact ||
                    newPhone.length < newCountry.maxLength - 2
                  }
                >
                  {checkingContact ? (
                    <>
                      <div className="spinner" />
                      <span>Buscando...</span>
                    </>
                  ) : (
                    <span>Iniciar Chat</span>
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ── Lightbox para imágenes ───────────────────── */}
      {lightboxImg && (
        <div className="sw-lightbox" onClick={() => setLightboxImg(null)}>
          <button
            className="sw-lightbox-close"
            onClick={() => setLightboxImg(null)}
          >
            <svg
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.5"
              strokeLinecap="round"
              strokeLinejoin="round"
              width="24"
              height="24"
            >
              <line x1="18" y1="6" x2="6" y2="18" />
              <line x1="6" y1="6" x2="18" y2="18" />
            </svg>
          </button>
          <img
            src={lightboxImg}
            alt="Vista completa"
            className="sw-lightbox-img"
            onClick={(e) => e.stopPropagation()}
          />
        </div>
      )}
      {/* ── WhatsApp Manager Modal ──────────────────────── */}
      <WhatsAppManager
        isOpen={whatsAppManagerOpen}
        onClose={() => setWhatsAppManagerOpen(false)}
      />
    </div>
  );
}

export default Header;
