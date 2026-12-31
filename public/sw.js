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
 *   · Activos públicos del mismo origen (iconos, logos, imágenes, fuentes)
 *     → **stale-while-revalidate**: sin señal se ven igual; con señal se
 *     refrescan en segundo plano.
 *
 * Nunca se cachea nada bajo `/api/`, `*.firebaseio.com` ni `googleapis.com`.
 *
 * ── Red lenta (v2, oct-2026) ─────────────────────────────────────────────────
 *
 *   · Las navegaciones esperan la red a lo más `ESPERA_RED_MS`; si no llega,
 *     se sirve la copia guardada (o `offline.html`) y la respuesta de red, si
 *     llega después, actualiza la copia para la próxima vez. Antes, con 2G de
 *     faena, la pantalla quedaba en blanco hasta que el navegador se rendía.
 *   · Navigation Preload adelanta la petición mientras arranca el SW.
 *   · El precache es tolerante: si un archivo falla, los demás quedan.
 *   · Las cachés tienen tope de entradas: no crecen sin límite con cada build.
 *   · Al cerrar sesión la app borra las páginas guardadas (mensaje
 *     `OBRAPRO_LIMPIAR_PAGINAS`): el siguiente usuario del equipo no ve el
 *     HTML del anterior.
 *
 * ── Pantallas listas antes de perder la señal (v3, 30-dic-2026) ──────────────
 *
 *   · Hasta v2 solo abría sin señal una pantalla que ya se hubiera visitado
 *     con señal. Ahora, tras iniciar sesión y con buena señal, la app pide
 *     (mensaje `OBRAPRO_PRECALENTAR`, desde `lib/pwa/precalentar.ts`) que se
 *     guarden de antemano las pantallas de uso diario en obra: el HTML y los
 *     JS/CSS que esa página carga. Las páginas del panel son cascarones sin
 *     datos (los datos los trae Firestore desde su propia copia), y se borran
 *     al cerrar sesión como cualquier otra página guardada.
 *   · Solo rutas del mismo origen bajo `/dashboard` o `/portal`, a lo más
 *     `MAX_PRECALENTAR`, y nunca una respuesta redirigida (sin sesión el
 *     servidor redirige a /login y no se guarda nada).
 *
 * ── Una versión publicada, unas pantallas guardadas (31-dic-2026) ────────────
 *
 *   · El archivo se registra como `/sw.js?v=<commit>`: cada despliegue es un
 *     service worker nuevo para el navegador, y la caché de páginas lleva el
 *     commit en el nombre, así que al activarse borra el HTML de la versión
 *     anterior. Antes, con red lenta (más de `ESPERA_RED_MS`), se servía el
 *     HTML guardado de una versión vieja junto con sus JS, y el usuario veía
 *     la aplicación de antes sin saberlo.
 *   · La pestaña abierta carga la versión nueva sola (`lib/pwa/versionApp.ts`).
 */

// Versión: cambiar el número invalida las cachés antiguas al activar.
const VERSION = "v3";
/**
 * Commit publicado, del parámetro `?v=` con que se registró este archivo
 * (`lib/pwa/registrarServiceWorker.ts`). Las pantallas guardadas son HTML de
 * UNA versión: con el commit en el nombre de su caché, al activarse el
 * service worker de otra versión se borran y nadie ve la anterior.
 * Los estáticos con hash no lo necesitan: su nombre ya cambia con el contenido.
 */
function versionPublicada() {
  try {
    const v = new URL(self.location.href).searchParams.get("v") || "";
    return /^[0-9a-f]{7,64}$/i.test(v) ? v.slice(0, 12) : "";
  } catch {
    return "";
  }
}
const VERSION_APP = versionPublicada();
const CACHE_ESTATICO = `obrapro-estatico-${VERSION}`;
const CACHE_PUBLICO = `obrapro-publico-${VERSION}`;
const CACHE_PAGINAS = VERSION_APP ? `obrapro-paginas-${VERSION}-${VERSION_APP}` : `obrapro-paginas-${VERSION}`;
const CACHES_VIGENTES = [CACHE_ESTATICO, CACHE_PUBLICO, CACHE_PAGINAS];

/** Tiempo máximo que una navegación espera la red antes de usar la copia. */
const ESPERA_RED_MS = 3500;
const TOPE = { [CACHE_ESTATICO]: 400, [CACHE_PUBLICO]: 120, [CACHE_PAGINAS]: 40 };
/** Pantallas que se pueden guardar de antemano en una sola petición. */
const MAX_PRECALENTAR = 12;

const PRECACHE = [
  "/offline.html",
  "/manifest.json",
  "/icon-192.png",
  "/icon-512.png",
  "/apple-touch-icon.png",
];

function esEstaticoInmutable(url) {
  return url.pathname.startsWith("/_next/static/");
}

/** Archivos de `public/` que no cambian con los datos del usuario. */
function esActivoPublico(url) {
  return /\.(png|jpe?g|webp|avif|svg|ico|gif|woff2?|ttf)$/i.test(url.pathname) ||
    url.pathname === "/manifest.json";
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

/** Solo se guarda una respuesta propia, completa y sin redirección (p. ej. a /login). */
function esGuardable(respuesta) {
  return Boolean(
    respuesta &&
      respuesta.status === 200 &&
      respuesta.type === "basic" &&
      !respuesta.redirected,
  );
}

async function guardar(nombreCache, request, respuesta) {
  try {
    const cache = await caches.open(nombreCache);
    await cache.put(request, respuesta);
    const claves = await cache.keys();
    const tope = TOPE[nombreCache] || 100;
    // Las claves salen en orden de inserción: se borran las más antiguas.
    for (let i = 0; i < claves.length - tope; i++) await cache.delete(claves[i]);
  } catch {
    // Cuota llena o modo privado: se sigue sin caché.
  }
}

function paginaSinConexion() {
  return new Response(
    "<!doctype html><html lang='es'><meta charset='utf-8'>" +
      "<title>Sin conexión</title>" +
      "<body style='font-family:system-ui;padding:2rem;text-align:center'>" +
      "<h1>Sin conexión</h1>" +
      "<p>No pudimos acceder a la red. Los datos que ya habías abierto siguen disponibles.</p>" +
      "</body></html>",
    { status: 503, headers: { "Content-Type": "text/html; charset=utf-8" } },
  );
}

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(CACHE_ESTATICO)
      // Uno por uno: un icono que falle en red lenta no deja sin offline.html.
      .then((cache) => Promise.allSettled(PRECACHE.map((u) => cache.add(u))))
      .catch(() => undefined)
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    (async () => {
      const nombres = await caches.keys();
      await Promise.all(
        nombres.filter((n) => !CACHES_VIGENTES.includes(n)).map((n) => caches.delete(n)),
      );
      if (self.registration.navigationPreload) {
        try {
          await self.registration.navigationPreload.enable();
        } catch {
          /* sin soporte: se navega sin precarga */
        }
      }
      await self.clients.claim();
    })(),
  );
});

/** Solo pantallas propias del panel o del portal, sin trucos de ruta. */
function esRutaPrecalentable(ruta) {
  if (typeof ruta !== "string" || ruta.length > 200) return false;
  if (!/^\/(dashboard|portal)(\/[A-Za-z0-9_\-]+)*\/?$/.test(ruta)) return false;
  return true;
}

/** Archivos con hash que una página carga (`/_next/static/...js|css`). */
function activosDeLaPagina(html) {
  const encontrados = new Set();
  const patron = /\/_next\/static\/[A-Za-z0-9_\-./~%]+?\.(?:js|css)/g;
  let m;
  while ((m = patron.exec(html)) !== null) {
    if (!m[0].includes("..")) encontrados.add(m[0]);
  }
  return [...encontrados];
}

async function guardarActivo(ruta) {
  try {
    const url = new URL(ruta, self.location.origin);
    if (url.origin !== self.location.origin || !esEstaticoInmutable(url)) return;
    if (await caches.match(url.href)) return;
    const respuesta = await fetch(url.href, { credentials: "same-origin" });
    if (esGuardable(respuesta)) await guardar(CACHE_ESTATICO, url.href, respuesta);
  } catch {
    /* sin red a mitad de camino: lo demás queda */
  }
}

async function precalentar(rutas) {
  const validas = [...new Set(rutas.filter(esRutaPrecalentable))].slice(0, MAX_PRECALENTAR);
  for (const ruta of validas) {
    try {
      const url = new URL(ruta, self.location.origin).href;
      const respuesta = await fetch(url, { credentials: "same-origin" });
      if (!esGuardable(respuesta)) continue;
      const html = await respuesta.clone().text();
      await guardar(CACHE_PAGINAS, url, respuesta);
      const activos = activosDeLaPagina(html);
      // De a cuatro: no saturar una conexión de obra.
      for (let i = 0; i < activos.length; i += 4) {
        await Promise.all(activos.slice(i, i + 4).map(guardarActivo));
      }
    } catch {
      /* se cortó la señal: se intenta de nuevo en la próxima sesión */
    }
  }
}

self.addEventListener("message", (event) => {
  // Solo mensajes de pestañas de este mismo origen.
  if (event.origin && event.origin !== self.location.origin) return;
  if (event.data && event.data.type === "OBRAPRO_LIMPIAR_PAGINAS") {
    event.waitUntil(caches.delete(CACHE_PAGINAS));
  }
  if (event.data && event.data.type === "OBRAPRO_PRECALENTAR" && Array.isArray(event.data.rutas)) {
    event.waitUntil(precalentar(event.data.rutas));
  }
});

/** Red con tope de espera; la respuesta tardía igual actualiza la copia. */
function navegar(event) {
  const request = event.request;
  const red = (async () => {
    const precargada = event.preloadResponse ? await event.preloadResponse : undefined;
    const respuesta = precargada || (await fetch(request));
    if (esGuardable(respuesta)) {
      await guardar(CACHE_PAGINAS, request, respuesta.clone());
    }
    return respuesta;
  })();
  event.waitUntil(red.catch(() => undefined));

  const copia = async () => (await caches.match(request)) || (await caches.match("/offline.html"));

  return new Promise((resolver) => {
    let resuelto = false;
    const responder = (r) => {
      if (!resuelto && r) {
        resuelto = true;
        resolver(r);
      }
    };
    const plazo = setTimeout(async () => {
      const c = await caches.match(request);
      if (c) responder(c); // red lenta: se sirve la copia; la red sigue en segundo plano
    }, ESPERA_RED_MS);
    red
      .then((r) => {
        clearTimeout(plazo);
        responder(r);
      })
      .catch(async () => {
        clearTimeout(plazo);
        responder((await copia()) || paginaSinConexion());
      });
  });
}

self.addEventListener("fetch", (event) => {
  const request = event.request;
  if (request.method !== "GET") return;

  let url;
  try {
    url = new URL(request.url);
  } catch {
    return;
  }

  // Solo mismo origen: los recursos de terceros los maneja el navegador.
  if (url.origin !== self.location.origin) return;
  // Dinero y datos personales: ni una respuesta cacheada.
  if (esProhibidoCachear(url)) return;

  // ── Estáticos con hash de contenido: cache-first ──────────────────────────
  if (esEstaticoInmutable(url)) {
    event.respondWith(
      caches.match(request).then((enCache) => {
        if (enCache) return enCache;
        return fetch(request).then((respuesta) => {
          if (esGuardable(respuesta)) {
            event.waitUntil(guardar(CACHE_ESTATICO, request, respuesta.clone()));
          }
          return respuesta;
        });
      }),
    );
    return;
  }

  // ── Navegaciones: red con tope de espera, respaldo guardado/offline ───────
  if (esNavegacion(request)) {
    event.respondWith(navegar(event));
    return;
  }

  // ── Activos públicos: stale-while-revalidate ─────────────────────────────
  if (esActivoPublico(url)) {
    event.respondWith(
      caches.match(request).then((enCache) => {
        const red = fetch(request)
          .then((respuesta) => {
            if (esGuardable(respuesta)) {
              event.waitUntil(guardar(CACHE_PUBLICO, request, respuesta.clone()));
            }
            return respuesta;
          })
          .catch(() => enCache || Response.error());
        return enCache || red;
      }),
    );
  }
});

/**
 * Background Sync: cuando el navegador lo soporta, al volver la señal avisa a
 * las pestañas abiertas para que vacíen la cola de escrituras pendientes
 * (`lib/services/offlineQueueService.ts`, que la registra al encolar).
 */
self.addEventListener("sync", (event) => {
  if (event.tag !== "oprapro-outbox") return;
  event.waitUntil(
    self.clients.matchAll({ type: "window" }).then((clients) => {
      clients.forEach((c) => c.postMessage({ type: "OPRAPRO_SYNC_PENDIENTE" }));
    }),
  );
});
