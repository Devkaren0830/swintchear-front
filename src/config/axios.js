import axios from "axios";
import { getActiveToken } from "../services/sessionStore.js";

const getBaseUrl = () => {
  const configuredUrl =
    import.meta.env.VITE_API_URL || "http://localhost:4000/api";
  const normalizedUrl = configuredUrl.replace(/\/+$/, "");

  return normalizedUrl.endsWith("/api")
    ? normalizedUrl
    : `${normalizedUrl}/api`;
};

const instance = axios.create({
  baseURL: getBaseUrl(),
  withCredentials: true,
  timeout: 10000,
});

// Interceptor: Se ejecuta ANTES de cada petición al backend
instance.interceptors.request.use(
  (config) => {
    // OTP es un flujo público: no debe recibir el token de otra cuenta.
    if (config.skipAuth) return config;

    const token = getActiveToken();

    if (token && !config.headers.Authorization) {
      config.headers.Authorization = token;
    }

    return config;
  },
  (error) => {
    return Promise.reject(error);
  },
);

// Interceptor: Se ejecuta DESPUÉS de cada respuesta del backend
instance.interceptors.response.use(
  (response) => response,
  (error) => {
    const status = error?.response?.status;
    if (status === 401 && error.config?.skipAuth !== true) {
      // Token expirado o inválido: limpiar y redirigir al inicio
      try {
        localStorage.removeItem("sw_token");
      } catch {
        /* ignore */
      }
      // Forzar recarga / redirección a home/login
      if (typeof window !== "undefined") {
        window.location.href = "/";
      }
    }
    return Promise.reject(error);
  },
);

export default instance;
