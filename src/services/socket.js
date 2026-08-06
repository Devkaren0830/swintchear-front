// src/services/socket.js
import { io } from "socket.io-client";

const getSocketUrl = () => {
  return import.meta.env.DEV
    ? "http://localhost:4000"
    : "https://swintchear-back-1.onrender.com";
};

const SOCKET_URL = getSocketUrl();

// Conectamos una sola vez al cargar la aplicación
export const socket = io(SOCKET_URL, {
  transports: ["websocket"],
  autoConnect: true,
  upgrade: false,
  secure: true,
});
