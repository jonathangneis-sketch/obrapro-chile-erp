/**
 * ObraPro Chile — Cron vigilado: ninguna tarea programada falla en silencio.
 *
 * ── Qué resuelve ────────────────────────────────────────────────────────────
 * Dos formas de morir callado que el sistema ya sufrió:
 *
 *  1. **Excepción.** La tarea revienta, el `catch` escribe en el log y
 *     responde 500. En el plan actual de Vercel ese log dura 1 hora.
 *  2. **Corte por tiempo.** Vercel mata la función al llegar a `maxDuration`.
 *     No hay `catch` posible: el proceso simplemente deja de existir. Le pasó
 *     al cron de Previred el 13-nov-2026 («Task timed out after 60 seconds»),
 *     sin alerta ni correo.
 *
 * La defensa contra (2) es no esperar hasta el corte: la tarea corre con un
 * presupuesto MENOR que `maxDuration` y, si se agota, se avisa y se responde
 * mientras todavía hay función viva. El trabajo que quedó corriendo se
 * abandona (Vercel lo cortará); por eso toda tarea programada debe ser
 * idempotente, como ya lo son las cinco del sistema.
 *
 * Quien llama decide qué responder: este módulo no arma respuestas HTTP, solo
 * cuenta lo que pasó.
 */
import { avisarFalla } from "@/lib/services/avisoFallos";

export type ResultadoCron<T> =
  | { estado: "ok"; valor: T; transcurridoMs: number }
  | { estado: "error"; error: unknown; transcurridoMs: number }
  | { estado: "sin_tiempo"; transcurridoMs: number };

export interface OpcionesCron {
  /** Origen de la alerta: "previred", "licitaciones", "vencimientos-rrhh", … */
  origen: string;
  /** Tiempo que se le concede a la tarea, menor que `maxDuration`. */
  presupuestoMs: number;
  /** Qué hace la tarea, para que el aviso se entienda sin leer el código. */
  descripcion: string;
  /** Enlace o fuente a revisar, se agrega al correo. */
  fuente?: string;
}

/** Margen por defecto para alertar y responder antes de que Vercel corte. */
export const MARGEN_CIERRE_MS = 15_000;

/**
 * Presupuesto para la tarea a partir del `maxDuration` de la ruta.
 * `maxDuration` va en segundos (es lo que exporta Next); el resto en ms.
 */
export function presupuestoDeCron(
  maxDurationSegundos: number,
  margenMs = MARGEN_CIERRE_MS,
  minimoMs = 5_000,
): number {
  return Math.max(minimoMs, maxDurationSegundos * 1000 - margenMs);
}

function mensajeDeError(error: unknown): string[] {
  if (error instanceof Error) {
    const lineas = [`${error.name}: ${error.message}`];
    const primeraLinea = error.stack?.split("\n")[1]?.trim();
    if (primeraLinea) lineas.push(primeraLinea);
    return lineas;
  }
  return [String(error)];
}

/**
 * Corre la tarea con presupuesto de tiempo y avisa si falla o no alcanza.
 * Nunca lanza: devuelve siempre un `ResultadoCron`.
 */
export async function ejecutarCronVigilado<T>(
  opciones: OpcionesCron,
  trabajo: () => Promise<T>,
): Promise<ResultadoCron<T>> {
  const inicio = Date.now();
  const transcurrido = () => Date.now() - inicio;

  let temporizador: ReturnType<typeof setTimeout> | undefined;
  const sinTiempo = new Promise<"sin_tiempo">((resolver) => {
    temporizador = setTimeout(() => resolver("sin_tiempo"), opciones.presupuestoMs);
    // No mantener vivo el proceso por este temporizador (importante en tests).
    if (typeof temporizador === "object" && temporizador !== null && "unref" in temporizador) {
      temporizador.unref();
    }
  });

  try {
    const resultado = await Promise.race([
      trabajo().then((valor) => ({ valor }) as { valor: T }),
      sinTiempo,
    ]);

    if (resultado === "sin_tiempo") {
      const segundos = Math.round(opciones.presupuestoMs / 1000);
      await avisarFalla({
        origen: opciones.origen,
        titulo: `La tarea programada «${opciones.descripcion}» no terminó a tiempo`,
        detalle: [
          `se cortó a los ${segundos} s, antes del límite de la función`,
          "no se completó el trabajo de esta corrida; el próximo intento es la siguiente ejecución programada",
        ],
        fuente: opciones.fuente,
      });
      return { estado: "sin_tiempo", transcurridoMs: transcurrido() };
    }

    return { estado: "ok", valor: resultado.valor, transcurridoMs: transcurrido() };
  } catch (error) {
    await avisarFalla({
      origen: opciones.origen,
      titulo: `La tarea programada «${opciones.descripcion}» falló`,
      detalle: mensajeDeError(error),
      fuente: opciones.fuente,
    });
    return { estado: "error", error, transcurridoMs: transcurrido() };
  } finally {
    if (temporizador) clearTimeout(temporizador);
  }
}
