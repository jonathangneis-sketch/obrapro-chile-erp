/**
 * ObraPro Chile — Recorrer todas las organizaciones por tandas, sin dejar
 * siempre a las mismas afuera.
 *
 * ── Qué resuelve ────────────────────────────────────────────────────────────
 * Las tareas diarias (vencimientos de RR.HH., plazos legales, garantías) leían
 * TODAS las organizaciones de una vez y las revisaban una por una. Con miles
 * de empresas la corrida se queda sin tiempo antes del final, y como cada día
 * parte desde la primera, las últimas (siempre las mismas) nunca reciben sus
 * avisos legales.
 *
 * Ahora:
 *  1. Las organizaciones se leen por páginas ordenadas por id.
 *  2. Se revisan de a `concurrencia` a la vez (antes de a una).
 *  3. Antes de que se acabe el tiempo se deja de empezar organizaciones nuevas
 *     y se guarda en `cron_estado/{origen}` hasta dónde se llegó ese día.
 *  4. La siguiente corrida del mismo día sigue desde ahí. Una corrida de un día
 *     nuevo parte de cero; si el día ya terminó, no hace nada.
 *
 * Cada tarea sigue siendo idempotente por organización y día (sus propios
 * marcadores), así que repetir una organización por un corte no duplica nada.
 *
 * `cron_estado` queda cerrada al navegador (regla final de firestore.rules).
 */
import { FieldPath, type DocumentData, type QueryDocumentSnapshot } from "firebase-admin/firestore";
import { adminDb } from "@/lib/firebaseAdmin";

export const COLECCION_ESTADO_CRON = "cron_estado";
export const TAMANO_PAGINA_ORGANIZACIONES = 200;
export const CONCURRENCIA_ORGANIZACIONES = 8;

export interface OpcionesRecorrido {
  /** Nombre de la tarea: también es el id del documento de estado. */
  origen: string;
  /** Día de la corrida (AAAA-MM-DD): el avance se guarda por día. */
  dia: string;
  /** Tiempo en ms para empezar organizaciones nuevas, desde ahora. */
  presupuestoMs: number;
  /** Revisa una organización. Si lanza, se cuenta como error y se sigue. */
  procesar: (org: QueryDocumentSnapshot<DocumentData>) => Promise<void>;
  concurrencia?: number;
  tamanoPagina?: number;
  /** Reloj (pruebas). */
  ahora?: () => number;
}

export interface ResultadoRecorrido {
  /** Organizaciones revisadas en esta corrida. */
  procesadas: number;
  /** Organizaciones cuyo `procesar` lanzó un error. */
  conError: number;
  /** true si se llegó al final de la lista en este día. */
  terminado: boolean;
  /** true si el día ya estaba terminado y no se hizo nada. */
  yaTerminado: boolean;
}

interface EstadoGuardado {
  dia?: string;
  ultimoId?: string | null;
  terminado?: boolean;
  procesadasDia?: number;
}

export async function recorrerOrganizaciones(opciones: OpcionesRecorrido): Promise<ResultadoRecorrido> {
  const ahora = opciones.ahora ?? Date.now;
  const limite = ahora() + Math.max(0, opciones.presupuestoMs);
  const concurrencia = Math.max(1, opciones.concurrencia ?? CONCURRENCIA_ORGANIZACIONES);
  const tamanoPagina = Math.max(1, opciones.tamanoPagina ?? TAMANO_PAGINA_ORGANIZACIONES);

  const db = adminDb();
  const refEstado = db.collection(COLECCION_ESTADO_CRON).doc(opciones.origen);
  const snapEstado = await refEstado.get();
  const previo = (snapEstado.exists ? snapEstado.data() : undefined) as EstadoGuardado | undefined;
  const mismoDia = previo?.dia === opciones.dia;

  if (mismoDia && previo?.terminado) {
    return { procesadas: 0, conError: 0, terminado: true, yaTerminado: true };
  }

  let ultimoId: string | null = mismoDia ? (previo?.ultimoId ?? null) : null;
  let procesadasDia = mismoDia ? (previo?.procesadasDia ?? 0) : 0;
  let procesadas = 0;
  let conError = 0;

  const guardar = async (terminado: boolean) => {
    await refEstado.set({
      dia: opciones.dia,
      ultimoId,
      terminado,
      procesadasDia,
      actualizadoEn: new Date(ahora()).toISOString(),
    });
  };

  for (;;) {
    if (ahora() >= limite) {
      await guardar(false);
      return { procesadas, conError, terminado: false, yaTerminado: false };
    }
    const base = db.collection("organizaciones").orderBy(FieldPath.documentId()).limit(tamanoPagina);
    const pagina = await (ultimoId ? base.startAfter(ultimoId) : base).get();

    for (let i = 0; i < pagina.docs.length; i += concurrencia) {
      if (ahora() >= limite) {
        await guardar(false);
        return { procesadas, conError, terminado: false, yaTerminado: false };
      }
      const tanda = pagina.docs.slice(i, i + concurrencia);
      const resultados = await Promise.allSettled(tanda.map((org) => opciones.procesar(org)));
      conError += resultados.filter((r) => r.status === "rejected").length;
      procesadas += tanda.length;
      procesadasDia += tanda.length;
      // Toda la tanda terminó (bien o mal): la próxima corrida parte después.
      ultimoId = tanda[tanda.length - 1].id;
      await guardar(false);
    }

    if (pagina.docs.length < tamanoPagina) {
      await guardar(true);
      return { procesadas, conError, terminado: true, yaTerminado: false };
    }
  }
}
