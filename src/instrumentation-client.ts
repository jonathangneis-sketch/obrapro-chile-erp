/**
 * Sentry — inicialización del cliente (browser).
 *
 * Migrado desde `sentry.client.config.ts` (06-ago-2026): esa convención está
 * deprecada en @sentry/nextjs a favor de `instrumentation-client.ts`, y deja
 * de funcionar del todo con Turbopack (advertencia explícita del propio SDK
 * en build — este proyecto ya usa Turbopack, ver `next.config.ts`). Mismo
 * contenido exacto, solo el archivo cambió de lugar/convención.
 */
import * as Sentry from "@sentry/nextjs";

Sentry.init({
  dsn: process.env.NEXT_PUBLIC_SENTRY_DSN,

  // Captura el 10% de las transacciones en producción para performance
  tracesSampleRate: process.env.NODE_ENV === "production" ? 0.1 : 1.0,

  // Captura el 100% de errores en producción
  // (ajustar a 0.1 si el volumen es muy alto)
  replaysOnErrorSampleRate: 1.0,
  replaysSessionSampleRate: process.env.NODE_ENV === "production" ? 0.05 : 0,

  // No enviar en local para no gastar cuota
  enabled: process.env.NODE_ENV === "production",

  // Contexto ObraPro
  environment: process.env.NODE_ENV,
  release: "obrapro-chile@1.0.0",

  // Ignorar errores de Firebase conocidos y no accionables
  ignoreErrors: [
    "auth/popup-closed-by-user",
    "auth/cancelled-popup-request",
    "ResizeObserver loop limit exceeded",
    "Non-Error promise rejection captured",
  ],

  beforeSend(event) {
    // No enviar datos personales en el mensaje de error
    if (event.user) {
      delete event.user.email;
      delete event.user.ip_address;
    }
    return event;
  },
});

// Requerido por @sentry/nextjs para instrumentar navegaciones client-side
// (el SDK lo pide explícitamente en consola si falta).
export const onRouterTransitionStart = Sentry.captureRouterTransitionStart;

/**
 * Registro del service worker.
 *
 * Va en `instrumentation-client.ts` porque es el punto de entrada client-side
 * que Next garantiza ejecutar una vez en el navegador — sin duplicarlo en cada
 * layout y sin un componente que monte solo para eso.
 *
 * Ver `src/lib/pwa/registrarServiceWorker.ts` para por qué el SW es un archivo
 * a mano y no la salida de `@ducanh2912/next-pwa` (que no corre bajo Turbopack).
 */
import("./lib/pwa/registrarServiceWorker")
  .then((m) => m.registrarServiceWorker())
  .catch(() => {
    // Nunca romper el arranque por la PWA: sin SW la app sigue funcionando
    // como web normal, solo pierde la instalación y el modo sin señal.
  });
