import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { App as CapacitorApp } from "@capacitor/app";
import { Capacitor } from "@capacitor/core";
import "./index.css";
import App from "./App.jsx";
import { getStoredTheme } from "./themes.js";
import "./light-auto.css";
import "./light.css";
import "./nebula-auto.css";
import "./nebula.css";
import { registerSW } from "virtual:pwa-register";

registerSW({ immediate: true });

document.documentElement.dataset.theme = getStoredTheme();

if (Capacitor.isNativePlatform()) {
  document.documentElement.classList.add("sw-native-app");
  CapacitorApp.addListener("backButton", ({ canGoBack }) => {
    if (canGoBack && window.history.length > 1) {
      window.history.back();
    }
  });
}

createRoot(document.getElementById("root")).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
