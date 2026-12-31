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
import { limpiarEventoSentry } from "./lib/infrastructure/sentryScrub";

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

  // Contexto ObraPro. `NEXT_PUBLIC_VERCEL_*` las expone Vercel solo si en el
  // proyecto está activada "Automatically expose System Environment Variables"
  // (Settings > Environment Variables). Sin eso, cae a NODE_ENV y sin release.
  environment: process.env.NEXT_PUBLIC_VERCEL_ENV || process.env.NODE_ENV,
  release: process.env.NEXT_PUBLIC_VERCEL_GIT_COMMIT_SHA || undefined,
  sendDefaultPii: false,

  // Ignorar errores de Firebase conocidos y no accionables
  ignoreErrors: [
    "auth/popup-closed-by-user",
    "auth/cancelled-popup-request",
    "ResizeObserver loop limit exceeded",
    "Non-Error promise rejection captured",
  ],

  // Sin datos personales (RUT, correos, tokens) ni cuerpos de petición.
  beforeSend(event) {
    return limpiarEventoSentry(event);
  },
  beforeSendTransaction(event) {
    return limpiarEventoSentry(event);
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
  .then(async (m) => {
    await m.registrarServiceWorker();
    // Cuando se publica otra versión, la pestaña la carga sola en el siguiente
    // cambio de pantalla (ver `lib/pwa/versionApp.ts`).
    const { vigilarVersionNueva } = await import("./lib/pwa/versionApp");
    vigilarVersionNueva((version) => void m.renovarServiceWorker(version));
  })
  .catch(() => {
    // Nunca romper el arranque por la PWA: sin SW la app sigue funcionando
    // como web normal, solo pierde la instalación y el modo sin señal.
  });
