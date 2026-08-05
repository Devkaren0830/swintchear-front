// src/services/socket.js
import { io } from "socket.io-client";

const SOCKET_URL = (
  import.meta.env.VITE_SOCKET_URL || "http://localhost:4000"
).replace(/\/$/, "");

// Conectamos una sola vez al cargar la aplicación
export const socket = io(SOCKET_URL, {
  transports: ["websocket"],
  autoConnect: true,
  upgrade: false,
  secure: false,
});
