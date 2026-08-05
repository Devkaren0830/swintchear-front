// src/services/socket.js
import { io } from "socket.io-client";

const getSocketUrl = () => {
  return "https://swintchear-back.onrender.com";
};

const SOCKET_URL = getSocketUrl();

// Conectamos una sola vez al cargar la aplicación
export const socket = io(SOCKET_URL, {
  transports: ["websocket"],
  autoConnect: true,
  upgrade: false,
  secure: false,
});
