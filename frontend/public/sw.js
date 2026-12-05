/**
 * Service worker do Cafezinho (Fase 6 — P2-6): cache básico do app
 * shell para "adicionar à tela inicial" funcionar offline no primeiro
 * acesso. Estratégia simples e segura:
 * - install: guarda o shell (/, /explorar, manifest, ícones);
 * - navegações: rede primeiro, com fallback para o cache quando offline;
 * - estáticos (/_next/static, /icons, /manifest.json): cache primeiro.
 * Nada de cache de API: apoios, metas e painel são sempre rede.
 */
const CACHE_NAME = "cafezinho-shell-v1";
const APP_SHELL = ["/", "/explorar", "/manifest.json", "/icons/icon-192.png", "/icons/icon-512.png"];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(CACHE_NAME)
      .then((cache) => cache.addAll(APP_SHELL))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((key) => key !== CACHE_NAME).map((key) => caches.delete(key))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET") return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;
  if (url.pathname.startsWith("/api/") || url.pathname.startsWith("/uploads/")) return;

  // Estáticos: cache primeiro (o hash do Next invalida sozinho).
  if (url.pathname.startsWith("/_next/static") || url.pathname.startsWith("/icons/") || url.pathname === "/manifest.json") {
    event.respondWith(
      caches.match(request).then(
        (cached) =>
          cached ??
          fetch(request).then((response) => {
            const copy = response.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(request, copy));
            return response;
          }),
      ),
    );
    return;
  }

  // Navegações: rede primeiro, cache quando offline.
  if (request.mode === "navigate") {
    event.respondWith(
      fetch(request)
        .then((response) => {
          const copy = response.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(request, copy));
          return response;
        })
        .catch(() => caches.match(request).then((cached) => cached ?? caches.match("/"))),
    );
  }
});
