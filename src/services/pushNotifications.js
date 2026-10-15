import { Capacitor } from "@capacitor/core";
import { PushNotifications } from "@capacitor/push-notifications";
import instance from "../config/axios.js";
import { getActiveToken } from "./sessionStore.js";

const PUSH_TOKEN_KEY = "sw_push_token";
const NOTIFICATION_STYLE_VERSION = 2;
let listenersPromise;

async function registerTokenWithBackend(token) {
  localStorage.setItem(PUSH_TOKEN_KEY, token);
  try {
    await instance.post("/me/push-tokens", {
      token,
      platform: Capacitor.getPlatform(),
      notificationStyleVersion: NOTIFICATION_STYLE_VERSION,
    });
  } catch (error) {
    console.error(
      "No se pudo registrar el teléfono para notificaciones:",
      error.response?.data?.message || error.message,
    );
  }
}

async function ensurePushListeners() {
  if (!listenersPromise) {
    listenersPromise = Promise.all([
      PushNotifications.addListener("registration", ({ value }) =>
        registerTokenWithBackend(value),
      ),
      PushNotifications.addListener("registrationError", (error) => {
        console.error("No se pudo obtener el token push de Firebase:", error);
      }),
    ]);
  }
  await listenersPromise;
}

export async function getDevicePushPermission() {
  if (!Capacitor.isNativePlatform() || Capacitor.getPlatform() !== "android") {
    return "unsupported";
  }

  const permission = await PushNotifications.checkPermissions();
  return permission.receive;
}

export async function registerDevicePushNotifications() {
  if (!Capacitor.isNativePlatform() || Capacitor.getPlatform() !== "android") {
    return false;
  }

  await ensurePushListeners();

  const permission = await PushNotifications.checkPermissions();
  if (permission.receive !== "granted") {
    console.info("Notificaciones push no autorizadas en este dispositivo.");
    return false;
  }

  const cachedToken = localStorage.getItem(PUSH_TOKEN_KEY);
  if (cachedToken) await registerTokenWithBackend(cachedToken);

  await PushNotifications.register();
  return true;
}

export async function requestDevicePushNotifications() {
  if (!Capacitor.isNativePlatform() || Capacitor.getPlatform() !== "android") {
    return false;
  }

  await ensurePushListeners();
  const permission = await PushNotifications.requestPermissions();
  if (permission.receive !== "granted") return false;

  return registerDevicePushNotifications();
}

export async function unregisterDevicePushNotifications() {
  const token = localStorage.getItem(PUSH_TOKEN_KEY);
  const authorization = getActiveToken();
  if (!token || !authorization) return;

  try {
    await instance.delete("/me/push-tokens", {
      data: { token },
      headers: { Authorization: authorization },
    });
  } catch (error) {
    console.error(
      "No se pudo desactivar la notificación de este dispositivo:",
      error.response?.data?.message || error.message,
    );
  }
}
