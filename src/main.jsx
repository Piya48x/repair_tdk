import React from "react";
import ReactDOM from "react-dom/client";
import App from "./App";
import "./index.css";
import { fontFamily } from "./theme/typography";
import { LanguageProvider } from "./i18n/LanguageProvider";

if (typeof document !== "undefined") {
  document.documentElement.style.setProperty("--app-font-family", fontFamily.primary);
}

if (typeof window !== "undefined" && "serviceWorker" in navigator) {
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("/push-sw.js").catch((error) => {
      console.warn("Push service worker registration failed:", error);
    });
  });

  navigator.serviceWorker.addEventListener("message", (event) => {
    if (event.data?.type !== "TDK_PUSH_NOTIFICATION_CLICK") return;
    window.dispatchEvent(new CustomEvent("tdk:push-notification", { detail: event.data }));
  });
}

ReactDOM.createRoot(document.getElementById("root")).render(
  <React.StrictMode>
    <LanguageProvider>
      <App />
    </LanguageProvider>
  </React.StrictMode>
);
