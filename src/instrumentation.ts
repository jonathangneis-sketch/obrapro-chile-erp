import * as Sentry from "@sentry/nextjs";
import { opcionesSentry } from "@/lib/infrastructure/sentryConfig";

/**
 * Un solo punto de inicio de Sentry para servidor (nodejs) y Edge (EST-05).
 * La configuración vive en `opcionesSentry()` (release dinámico, trazas al
 * 10 %, limpieza de datos personales, sin DSN no hace nada).
 */
export function register() {
  if (process.env.NEXT_RUNTIME === "nodejs" || process.env.NEXT_RUNTIME === "edge") {
    Sentry.init(opcionesSentry());
  }
}

export const onRequestError = Sentry.captureRequestError;
