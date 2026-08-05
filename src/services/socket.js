// src/services/socket.js
import { io } from "socket.io-client";

const getSocketUrl = () => {
  const defaultUrl = import.meta.env.PROD
    ? "https://swintchear-back.onrender.com"
    : "http://localhost:4000";
  const configured = import.meta.env.VITE_SOCKET_URL || defaultUrl;
  console.log("confi socket: " + configured);

  return configured.endsWith("/api") ? configured : `${configured}/api`;
};

const SOCKET_URL = getSocketUrl();

// Conectamos una sola vez al cargar la aplicación
export const socket = io(SOCKET_URL, {
  transports: ["websocket"],
  autoConnect: true,
  upgrade: false,
  secure: false,
});
