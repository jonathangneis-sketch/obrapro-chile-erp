/**
 * OBRAPRO CHILE — Vigencia de garantías (lógica pura)
 *
 * Una garantía (boleta, póliza, retención) tiene una fecha de vencimiento y un
 * estado persistido. La regla de negocio es que el estado guardado puede estar
 * desactualizado: nadie marca «Vencida» a medianoche. El estado EFECTIVO se
 * deriva de la fecha, y nunca se escribe en Firestore al leer (escribir en cada
 * `list` dispararía escrituras redundantes en reintentos, SSR y lecturas
 * concurrentes, sin control de idempotencia).
 *
 * Vive acá, en `domain/`, y no dentro de `legalApplicationService` porque hay
 * DOS consumidores con capas distintas:
 *
 *   · `legalApplicationService.listarGarantiasConVigencia` (servidor): el
 *     service importa `auditLogService`, que arrastra `firebase-admin`, así que
 *     es server-only por diseño.
 *   · `useFichaObra` (cliente): lee garantías con `legalRepository` (SDK web)
 *     para contar las que vencen pronto. NO puede importar el service sin
 *     meter `firebase-admin` al bundle del navegador.
 *
 * Antes cada uno tenía su propia aritmética de fechas y no coincidían: el
 * service usaba la fecha local de la máquina (en un servidor, UTC) y el hook
 * la fecha de Chile. Esta es la única fuente de la regla para ambos, y el
 * «hoy» es un parámetro explícito para que nunca dependa de la zona horaria
 * del proceso que la ejecuta.
 */

import { diasEntre } from "@/lib/domain/proyectos/fichaObra";
import { fechaHoyChile } from "@/lib/domain/hr/asistenciaHoy";

/** Días de anticipación con que una garantía se considera «por vencer». */
export const DIAS_AVISO_GARANTIA = 30;

/** Estado con el que una garantía queda fuera de seguimiento (no hay borrado). */
export const ESTADO_GARANTIA_DEVUELTA = "Devuelta";

/** Lo mínimo que esta regla necesita de una garantía. Estructural a propósito. */
export interface GarantiaVigenciaInput {
  estado?: string;
  fechaVencimiento?: string;
}

export interface VigenciaGarantia {
  /** Estado persistido, o "Vencida" si la fecha ya pasó y nadie lo marcó. */
  estadoEfectivo: string;
  vencida: boolean;
  /** Días hasta el vencimiento (negativo si ya venció). `null` si no aplica. */
  diasRestantes: number | null;
}

/**
 * Deriva la vigencia de una garantía a la fecha `hoy` (ISO `YYYY-MM-DD`).
 *
 * Una garantía devuelta o sin fecha no tiene vigencia que calcular: conserva su
 * estado y devuelve `diasRestantes: null`. No se asume una fecha por defecto.
 */
export function vigenciaGarantia(
  garantia: GarantiaVigenciaInput,
  hoy: string = fechaHoyChile(),
): VigenciaGarantia {
  const { estado, fechaVencimiento } = garantia;

  if (!fechaVencimiento || estado === ESTADO_GARANTIA_DEVUELTA) {
    return {
      estadoEfectivo: estado ?? "Vigente",
      vencida: false,
      diasRestantes: null,
    };
  }

  const diasRestantes = diasEntre(hoy, fechaVencimiento);
  const vencida = diasRestantes < 0;

  return {
    estadoEfectivo: vencida ? "Vencida" : (estado ?? "Vigente"),
    vencida,
    diasRestantes,
  };
}

/**
 * ¿Esta garantía entra en el aviso de «por vencer»? Incluye las ya vencidas:
 * una garantía caducada es más urgente que una que vence en 30 días, no menos.
 */
export function garantiaPorVencer(
  garantia: GarantiaVigenciaInput,
  hoy: string = fechaHoyChile(),
  diasAviso: number = DIAS_AVISO_GARANTIA,
): boolean {
  const { diasRestantes } = vigenciaGarantia(garantia, hoy);
  return diasRestantes !== null && diasRestantes <= diasAviso;
}
