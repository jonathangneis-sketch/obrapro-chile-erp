/**
 * ObraPro Chile — Configuración única de Sentry para servidor y Edge (EST-05).
 *
 * Antes había tres inicios distintos (`instrumentation.ts` con 100 % de trazas,
 * `sentry.server.config.ts` y `sentry.edge.config.ts` con otro criterio) y un
 * `release` fijo. Ahora todos llaman a `opcionesSentry()`:
 *
 *  · Sin DSN no se activa (y nada se rompe).
 *  · `environment`: VERCEL_ENV (production / preview / development); fuera de
 *    Vercel, NODE_ENV.
 *  · `release`: VERCEL_GIT_COMMIT_SHA, para saber qué despliegue causó un error.
 *  · Trazas: 10 % en producción, 0 % en el resto (no se gasta cuota).
 *  · `beforeSend` y `beforeSendTransaction`: sin datos personales (RUT, correos,
 *    tokens), sin cuerpos de petición ni cookies.
 *  · `sendDefaultPii: false`.
 *
 * Sin imports de Node: funciona también en Edge.
 */
import { limpiarEventoSentry } from "./sentryScrub";

type Entorno = Record<string, string | undefined>;

export const TASA_TRAZAS_PRODUCCION = 0.1;

export function opcionesSentry(env: Entorno = process.env) {
  const dsn = env.NEXT_PUBLIC_SENTRY_DSN || env.SENTRY_DSN || undefined;
  const entorno = env.VERCEL_ENV || env.NODE_ENV || "development";
  const esProduccion = entorno === "production";
  return {
    dsn,
    // Solo se envía en producción y con DSN. Preview y local no gastan cuota.
    enabled: !!dsn && esProduccion,
    environment: entorno,
    release: env.VERCEL_GIT_COMMIT_SHA || undefined,
    tracesSampleRate: esProduccion ? TASA_TRAZAS_PRODUCCION : 0,
    sendDefaultPii: false,
    debug: false,
    beforeSend: <T extends object>(evento: T): T | null => limpiarEventoSentry(evento),
    beforeSendTransaction: <T extends object>(evento: T): T | null => limpiarEventoSentry(evento),
  };
}
