/* eslint-disable no-restricted-globals */
/**
 * Service Worker de ObraPro Chile.
 *
 * ── Por qué es un archivo a mano y no `@ducanh2912/next-pwa` (oct-2026) ──────
 *
 * `next.config.ts` envolvía la config con `withPWA`, pero esa librería genera
 * el service worker con `workbox-webpack-plugin`, que **solo funciona con
 * webpack**. Este proyecto compila con **Turbopack** (`next build --turbopack`
 * por defecto en Next 16, y `next.config.ts` lo configura explícitamente), así
 * que el plugin se registraba y nunca se ejecutaba: no existía `public/sw.js`
 * tras el build.
 *
 * El `manifest.json` estaba impecable — display standalone, iconos 192/512 — pero
 * **sin service worker Android nunca muestra el prompt de instalación**, y la
 * app no abre sin señal. Para un maestro de obra en una faena con mala
 * cobertura, eso no es una mejora de UX: es que el producto no existe.
 *
 * Escribirlo a mano además elimina la dependencia: no depende del bundler, así
 * que no se puede volver a romper en silencio si Next cambia de bundler.
 *
 * ── Estrategia: deliberadamente conservadora ────────────────────────────────
 *
 * Este es un ERP con dinero y datos personales. Cachear de más acá no es un
 * problema de rendimiento, es un problema LEGAL: mostrar un estado de pago viejo
 * es tan grave como mostrar uno equivocado.
 *
 *   · `/_next/static/*` → **cache-first**. Llevan hash de contenido en el
 *     nombre: si el nombre no cambia, el archivo no cambia. Es la única cosa
 *     que tiene sentido cachear de forma indefinida.
 *   · Navegaciones (documentos) → **network-first** con respaldo offline. Se
 *     intenta la red siempre; la caché es el plan B, no el plan A.
 *   · API, Firebase, WebSocket → **nunca**. Ni un solo dato financiero o
 *     personal se sirve desde caché.
 *
 * Nunca se cachea nada bajo `/api/`, `*.firebaseio.com` ni `googleapis.com`.
 */

// Versión: cambiar el número invalida las cachés antiguas al activar.
const VERSION = "v1";
const CACHE_ESTATICO = `oprapro-estatico-${VERSION}`;
const CACHE_PAGINAS = `oprapro-paginas-${VERSION}`;

const PRECACHE = [
  "/offline.html",
  "/manifest.json",
  "/icon-192.png",
  "/icon-512.png",
];

/** Rutas que jamás se tocan: dinero, datos personales y tiempo real. */
function esEstaticoInmutable(url) {
  return url.pathname.startsWith("/_next/static/");
}

function esNavegacion(request) {
  return request.mode === "navigate";
}

/** Cualquier cosa bajo API o infra en tiempo real: siempre red. */
function esProhibidoCachear(url) {
  return (
    url.pathname.startsWith("/api/") ||
    url.hostname.includes("firebaseio.com") ||
    url.hostname.includes("googleapis.com") ||
    url.hostname.includes("google.com") ||
    url.hostname.includes("sentry.io")
  );
}

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(CACHE_ESTATICO)
      .then((cache) => cache.addAll(PRECACHE))
      .then(() => self.skipWaiting())
      .catch(() => self.skipWaiting()),
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((nombres) =>
        Promise.all(
          nombres
            .filter((n) => n !== CACHE_ESTATICO && n !== CACHE_PAGINAS)
            .map((n) => caches.delete(n)),
        ),
      )
      .then(() => self.clients.claim()),
  );
});

self.addEventListener("fetch", (event) => {
  const request = event.request;

  if (request.method !== "GET") return;

  let url;
  try {
    url = new URL(request.url);
  } catch {
    return;
  }

  // SoloSame-origin: los recursos de terceros los handles el navegador.
  if (url.origin !== self.location.origin) return;

  // Dinero y datos personales: ni una respuesta cacheada.
  if (esProhibidoCachear(url)) return;

  // ── Estáticos con hash de contenido: cache-first ──────────────────────────
  if (esEstaticoInmutable(url)) {
    event.respondWith(
      caches.match(request).then((enCache) => {
        if (enCache) return enCache;
        return fetch(request).then((respuesta) => {
          if (respuesta && respuesta.status === 200) {
            const copia = respuesta.clone();
            caches.open(CACHE_ESTATICO).then((c) => c.put(request, copia));
          }
          return respuesta;
        });
      }),
    );
    return;
  }

  // ── Navegaciones: network-first, respaldo offline ────────────────────────
  if (esNavegacion(request)) {
    event.respondWith(
      fetch(request)
        .then((respuesta) => {
          if (respuesta && respuesta.status === 200) {
            const copia = respuesta.clone();
            caches.open(CACHE_PAGINAS).then((c) => c.put(request, copia));
          }
          return respuesta;
        })
        .catch(async () => {
          const enCache = await caches.match(request);
          if (enCache) return enCache;
          const offline = await caches.match("/offline.html");
          if (offline) return offline;
          return new Response(
            "<!doctype html><html lang='es'><meta charset='utf-8'>" +
              "<title>Sin conexión</title>" +
              "<body style='font-family:system-ui;padding:2rem;text-align:center'>" +
              "<h1>Sin conexión</h1>" +
              "<p>No pudimos acceder a la red. Los datos que ya habías abierto siguen disponibles.</p>" +
              "</body></html>",
            {
              status: 503,
              headers: { "Content-Type": "text/html; charset=utf-8" },
            },
          );
        }),
    );
  }
});

/**
 * Background Sync: cuando el navegador lo soporta, reintenta las escrituras
 * pendientes cuando vuelve la señal.
 *
 * Esto es la mitad del trabajo offline — la otra mitad es que la app encole
 * las operaciones (`lib/services/offlineQueueService.ts`). Sin la primera,
 * este handler nunca tiene nada que reintentar.
 */
self.addEventListener("sync", (event) => {
  if (event.tag !== "oprapro-outbox") return;
  event.waitUntil(
    self.clients.matchAll({ type: "window" }).then((clients) => {
      clients.forEach((c) => c.postMessage({ type: "OPRAPRO_SYNC_PENDIENTE" }));
    }),
  );
});
