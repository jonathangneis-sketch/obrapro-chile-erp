/**
 * ObraPro Chile — Captura de errores de servidor en Sentry (EST-05).
 *
 * Los `try/catch` de las rutas API atrapan el error y responden 500: Sentry
 * (que solo ve errores NO atrapados vía `onRequestError`) no se entera. Este
 * helper se llama desde `handleApiError`. Nunca lanza ni bloquea, y si no hay
 * DSN el SDK simplemente no envía nada.
 *
 * Privacidad: solo viajan el contexto de la ruta (nombre lógico, método, ruta,
 * código HTTP y requestId). Los textos del error y la ruta pasan por el mismo
 * limpiador que `beforeSend`.
 */
import * as Sentry from "@sentry/nextjs";
import { limpiarTexto } from "./sentryScrub";

export interface ContextoErrorServidor {
  contexto: string;
  requestId: string;
  metodo: string;
  ruta: string;
  statusCode: number;
}

export function capturarErrorServidor(error: unknown, ctx: ContextoErrorServidor): void {
  try {
    Sentry.withScope((scope) => {
      scope.setTag("api.contexto", ctx.contexto);
      scope.setTag("http.status_code", String(ctx.statusCode));
      scope.setTag("request_id", ctx.requestId);
      scope.setExtra("metodo", ctx.metodo);
      scope.setExtra("ruta", limpiarTexto(ctx.ruta));
      Sentry.captureException(error instanceof Error ? error : new Error(limpiarTexto(String(error))));
    });
  } catch {
    // La observabilidad nunca debe romper la respuesta al usuario.
  }
}
