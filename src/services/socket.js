// src/services/socket.js
import { io } from "socket.io-client";

const SOCKET_URL = "https://swintchear-back.onrender.com";

// Conectamos una sola vez al cargar la aplicación
export const socket = io(SOCKET_URL, {
  transports: ["websocket"],
  autoConnect: true,
  upgrade: false,
});
