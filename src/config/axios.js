import axios from "axios";

const getBaseUrl = () => {
  // 1. Si estás en producción (desplegado), usa Render. Si es local, usa localhost.
  const defaultUrl = import.meta.env.PROD
    ? "https://swintchear-back.onrender.com/api"
    : "http://localhost:4000/api";

  // 2. Si existe VITE_API_URL en el .env la usa, si no, usa el default según el entorno
  const configured = import.meta.env.VITE_API_URL || defaultUrl;
  console.log("Confi " + configured);

  return configured.endsWith("/api") ? configured : `${configured}/api`;
};

const instance = axios.create({
  baseURL: getBaseUrl(),
  withCredentials: true,
});

// Interceptor: Se ejecuta ANTES de cada petición al backend
instance.interceptors.request.use(
  (config) => {
    // 1. Buscamos el token en localStorage (donde lo guardaste al hacer login)
    const token = localStorage.getItem("sw_token");

    // 2. Si existe el token, se lo agregamos a los headers de la petición
    if (token) {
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
    if (status === 401) {
      // Token expirado o inválido: limpiar y redirigir al inicio
      try {
        localStorage.removeItem("sw_token");
      } catch (e) {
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
