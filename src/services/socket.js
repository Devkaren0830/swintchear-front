// src/services/socket.js
import { io } from "socket.io-client";

const getSocketUrl = () => {
  if (import.meta.env.VITE_SOCKET_URL) return import.meta.env.VITE_SOCKET_URL;
  console.log(import.meta.DEV + ' DEv ');
  console.log(import.meta.env.VITE_SOCKET_URL + 'URL SOCKET');
  return import.meta.env.DEV
    ? "http://localhost:4000"
    : "https://swintchear-back.onrender.com";
};

const SOCKET_URL = getSocketUrl();

// Conectamos una sola vez al cargar la aplicación
export const socket = io(SOCKET_URL, {
  transports: ["websocket"],
  autoConnect: true,
  upgrade: false,
});
