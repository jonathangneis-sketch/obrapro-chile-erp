/**
 * Avance físico de un proyecto, derivado de `proyectos/{id}/presupuesto_partidas`.
 *
 * El documento `proyectos/{id}` tiene un campo `avance` que NADIE escribe: el
 * avance real vive en cada partida (`avancePct`, alimentado por el Parte
 * Diario). Por eso el Centro de Operaciones, el Portafolio y el Resumen
 * mostraban 0 % para todas las obras. El avance global es el valor ganado
 * sobre el presupuesto (mismo criterio que `evmService.calcularKpis`):
 *
 *     avance = Σ(subtotal_i × avancePct_i / 100) / Σ(subtotal_i) × 100
 */

import { auth } from "@/lib/firebase";
import { avancePonderado } from "@/lib/domain/proyectos/avancePonderado";
import { presupuestoMaestroService } from "./presupuestoMaestroService";

export { avancePonderado, type PartidaAvance } from "@/lib/domain/proyectos/avancePonderado";

/** Lee las partidas del proyecto y devuelve su avance físico, o null sin presupuesto / ante error. */
export async function calcularAvanceFisico(proyectoId: string): Promise<number | null> {
  try {
    return avancePonderado(await presupuestoMaestroService.listPartidas(proyectoId));
  } catch (err) {
    console.warn(`[proyectoAvance] no se pudo leer el presupuesto de ${proyectoId}:`, err);
    return null;
  }
}

/**
 * Avance de varios proyectos calculado en el navegador, leyendo todas sus
 * partidas. Solo es el respaldo de `calcularAvancesFisicos` cuando el servidor
 * no responde: cuesta una lectura por partida.
 */
async function calcularEnNavegador(lote: string[]): Promise<Map<string, number>> {
  const out = new Map<string, number>();
  const resultados = await Promise.all(lote.map((id) => calcularAvanceFisico(id)));
  lote.forEach((id, i) => {
    const v = resultados[i];
    if (v !== null) out.set(id, v);
  });
  return out;
}

/** Pide al servidor el avance (resumen compartido de la empresa). `null` si no se pudo. */
async function pedirAlServidor(lote: string[]): Promise<Map<string, number> | null> {
  try {
    const token = await auth.currentUser?.getIdToken();
    if (!token) return null;
    const res = await fetch("/api/proyectos/avances", {
      method: "POST",
      headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
      body: JSON.stringify({ ids: lote }),
    });
    if (!res.ok) return null;
    const cuerpo = (await res.json()) as { avances?: Record<string, unknown> };
    const out = new Map<string, number>();
    for (const [id, v] of Object.entries(cuerpo.avances ?? {})) {
      if (typeof v === "number" && Number.isFinite(v)) out.set(id, v);
    }
    return out;
  } catch {
    return null;
  }
}

/**
 * Avance de varios proyectos (acotado): devuelve un mapa id → avance solo para
 * los que tienen base de cálculo.
 *
 * Primero pregunta al servidor, que guarda el resultado unos minutos para toda
 * la empresa (una lectura en vez de miles). Si el servidor no responde, lo
 * calcula aquí como antes, para que el inicio nunca quede sin avance.
 */
export async function calcularAvancesFisicos(
  ids: string[],
  maximo = 25,
): Promise<Map<string, number>> {
  const lote = ids.slice(0, maximo);
  if (lote.length === 0) return new Map();
  return (await pedirAlServidor(lote)) ?? (await calcularEnNavegador(lote));
}
