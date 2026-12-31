/**
 * Registro del Service Worker (PWA).
 *
 * ── Por qué esto existe (oct-2026) ───────────────────────────────────────────
 *
 * `next.config.ts` envolvía la app con `@ducanh2912/next-pwa`, que genera el
 * service worker con `workbox-webpack-plugin`. Ese plugin **solo funciona con
 * webpack**, y este proyecto compila con Turbopack. Resultado: el plugin se
 * registraba y nunca se ejecutaba — no existía `public/sw.js` tras el build.
 *
 * Consecuencias reales, no cosméticas:
 *   · Android nunca muestra el prompt de instalación sin service worker.
 *   · La app no abre sin señal: para un maestro de obra en una faena, el
 *     producto directamente no existe.
 *
 * Por eso `public/sw.js` es un archivo escrito a mano: no depende del bundler,
 * así que no se puede volver a romper en silencio si Next cambia de compilador.
 *
 * El registro se hace desde acá, y no desde un import en el layout, para que
 * quede en un solo lugar y sea fácil de verificar que sigue presente.
 */

import { versionDelCliente } from "./versionApp";

let registrado = false;

/**
 * Dirección del service worker con la versión publicada (31-dic-2026).
 *
 * El archivo `sw.js` no cambia en cada despliegue, así que el navegador no
 * tenía cómo saber que había otra versión: seguía usando las pantallas
 * guardadas con la anterior. Con `?v=<commit>` cada despliegue es un service
 * worker «nuevo» para el navegador, y al activarse borra lo guardado de la
 * versión vieja (ver `CACHE_PAGINAS` en `public/sw.js`). Solo se acepta un
 * commit con forma de commit.
 */
export function urlServiceWorker(version: string | null | undefined): string {
  return version && /^[0-9a-f]{7,64}$/i.test(version)
    ? `/sw.js?v=${encodeURIComponent(version)}`
    : "/sw.js";
}

/** ¿Corre el contexto que soporta service workers? */
function soportado(): boolean {
  return typeof window !== "undefined" && "serviceWorker" in navigator;
}

export async function registrarServiceWorker(
  version: string | null = versionDelCliente(),
): Promise<void> {
  if (!soportado() || registrado) return;
  if (process.env.NODE_ENV !== "production") return;

  registrado = true;

  try {
    // Si ya hay uno, se deja: cuál versión corresponde lo decide el servidor
    // (`renovarServiceWorker`), no una pestaña que pudo quedar vieja.
    const existente = await navigator.serviceWorker.getRegistration("/");
    if (existente && (existente.active || existente.waiting || existente.installing)) return;
    await navigator.serviceWorker.register(urlServiceWorker(version), { scope: "/" });
  } catch (error) {
    // Una PWA rota no debe romper la aplicación: se degrada a web normal.
    console.warn("[pwa] No se pudo registrar el service worker:", error);
    registrado = false;
  }
}

/**
 * Deja el service worker en la versión que el servidor dice publicada. Lo
 * llama `versionApp.ts` en cada revisión: si el que corre es de otra versión,
 * registra el de la publicada, que lo reemplaza y borra sus pantallas
 * guardadas. Si ya es el correcto, o sin soporte, no hace nada.
 */
export async function renovarServiceWorker(version: string): Promise<void> {
  if (!soportado() || process.env.NODE_ENV !== "production") return;
  const url = urlServiceWorker(version);
  if (url === "/sw.js") return;
  try {
    const existente = await navigator.serviceWorker.getRegistration("/");
    const actual = existente?.installing ?? existente?.waiting ?? existente?.active;
    if (actual && new URL(actual.scriptURL).search === new URL(url, actual.scriptURL).search) return;
    await navigator.serviceWorker.register(url, { scope: "/" });
    registrado = true;
  } catch (error) {
    console.warn("[pwa] No se pudo renovar el service worker:", error);
  }
}

export async function desregistrarServiceWorker(): Promise<void> {
  if (!soportado()) return;
  try {
    const registros = await navigator.serviceWorker.getRegistrations();
    await Promise.all(registros.map((r) => r.unregister()));
  } catch (error) {
    console.warn("[pwa] No se pudo desregistar el service worker:", error);
  }
}

/**
 * Borra las páginas HTML guardadas por el service worker. Se llama al cerrar
 * sesión: en un equipo compartido de faena, el siguiente usuario no debe ver
 * sin conexión las pantallas del anterior. Los estáticos con hash se conservan.
 */
export async function limpiarPaginasGuardadas(): Promise<void> {
  if (typeof window === "undefined") return;
  try {
    navigator.serviceWorker?.controller?.postMessage({ type: "OBRAPRO_LIMPIAR_PAGINAS" });
    if ("caches" in window) {
      const nombres = await caches.keys();
      await Promise.all(
        nombres.filter((n) => n.startsWith("obrapro-paginas-")).map((n) => caches.delete(n)),
      );
    }
  } catch (error) {
    console.warn("[pwa] No se pudieron borrar las páginas guardadas:", error);
  }
}
