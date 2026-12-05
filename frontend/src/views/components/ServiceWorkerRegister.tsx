"use client";

import { useEffect } from "react";

/**
 * Registra o service worker do PWA (Fase 6 — P2-6) quando o navegador
 * suporta. O registro é silencioso: sem ele, o site continua igual.
 */
export function ServiceWorkerRegister() {
  useEffect(() => {
    if (typeof window === "undefined" || !("serviceWorker" in navigator)) return;
    navigator.serviceWorker.register("/sw.js").catch(() => undefined);
  }, []);
  return null;
}
