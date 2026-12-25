/**
 * Resumen para el aviso diario de garantías (boletas, pólizas, retenciones).
 *
 * Usa `vigenciaGarantia` —la única fuente de la regla, con fecha de Chile— y no
 * decide plazos propios: «por vencer» son los mismos 30 días que ya usa la ficha
 * de obra. Una garantía devuelta o sin fecha no cuenta.
 */
import {
  DIAS_AVISO_GARANTIA,
  vigenciaGarantia,
  type GarantiaVigenciaInput,
} from "./vigenciaGarantias";

/** Días desde los que una garantía se considera crítica (su renovación ya es urgente). */
export const DIAS_CRITICO_GARANTIA = 7;

/** Estados de una garantía de licitación que siguen vigentes en el banco o ante el mandante. */
const ESTADOS_LICITACION_ACTIVOS: ReadonlySet<string> = new Set(["emitida", "presentada"]);

/**
 * Garantías de licitación (`oportunidades_seguimiento.garantias[]`): este es el
 * lugar donde la pantalla de Licitaciones las guarda de verdad. Solo cuentan las
 * emitidas o presentadas; pendientes, liberadas y ejecutadas no vencen.
 * Acepta el valor tal como viene de Firestore y descarta lo que no es una fecha.
 */
export function garantiasDeSeguimiento(garantias: unknown): GarantiaVigenciaInput[] {
  if (!Array.isArray(garantias)) return [];
  const salida: GarantiaVigenciaInput[] = [];
  for (const g of garantias) {
    if (!g || typeof g !== "object") continue;
    const { estado, vencimiento } = g as { estado?: unknown; vencimiento?: unknown };
    if (typeof estado !== "string" || !ESTADOS_LICITACION_ACTIVOS.has(estado)) continue;
    if (typeof vencimiento !== "string") continue;
    const dia = vencimiento.slice(0, 10);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(dia)) continue;
    salida.push({ fechaVencimiento: dia });
  }
  return salida;
}

export interface ResumenAlertaGarantias {
  /** Ya vencidas y sin devolver. */
  vencidas: number;
  /** Vencen en 0 a 7 días. */
  criticas: number;
  /** Vencen en 8 a 30 días. */
  porVencer: number;
  /** Suma de las tres. */
  total: number;
}

export function resumenAlertaGarantias(
  garantias: GarantiaVigenciaInput[],
  hoy: string,
): ResumenAlertaGarantias {
  let vencidas = 0;
  let criticas = 0;
  let porVencer = 0;
  for (const g of garantias) {
    const { diasRestantes } = vigenciaGarantia(g, hoy);
    if (diasRestantes === null || diasRestantes > DIAS_AVISO_GARANTIA) continue;
    if (diasRestantes < 0) vencidas++;
    else if (diasRestantes <= DIAS_CRITICO_GARANTIA) criticas++;
    else porVencer++;
  }
  return { vencidas, criticas, porVencer, total: vencidas + criticas + porVencer };
}
