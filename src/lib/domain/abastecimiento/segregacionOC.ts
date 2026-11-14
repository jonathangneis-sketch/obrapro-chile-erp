/**
 * Segregación de funciones en la aprobación de Órdenes de Compra.
 *
 * Control interno básico: quien crea una OC no debería aprobarla, porque
 * entonces una sola persona puede comprometer el presupuesto sin que nadie lo
 * revise. La regla es:
 *
 * - Si el aprobador NO es el creador → se permite.
 * - Si es el creador y en la organización hay OTRA persona con rol que puede
 *   aprobar (owner o editor) → se bloquea: debe aprobarla esa otra persona.
 * - Si es el creador y no hay nadie más que pueda aprobar (empresa de una
 *   sola persona, o workspace personal) → se permite, pero queda marcada como
 *   `autoaprobada` para auditoría. Bloquearla dejaría la OC sin salida.
 *
 * Los lectores no cuentan como aprobadores (no pueden escribir).
 */
import type { RolMiembro } from "@/types/organizacion";

export type ResultadoSegregacionOC =
  | { permitido: true; autoaprobada: boolean }
  | { permitido: false; motivo: string };

const ROLES_QUE_APRUEBAN: readonly RolMiembro[] = ["owner", "editor"];

export function evaluarSegregacionAprobacionOC(
  creadoPor: string | null | undefined,
  aprobadorUid: string,
  members: Readonly<Record<string, RolMiembro>> | null | undefined,
): ResultadoSegregacionOC {
  if (!creadoPor || creadoPor !== aprobadorUid) {
    return { permitido: true, autoaprobada: false };
  }
  const otrosAprobadores = Object.entries(members ?? {}).filter(
    ([uid, rol]) => uid !== aprobadorUid && ROLES_QUE_APRUEBAN.includes(rol),
  ).length;
  if (otrosAprobadores > 0) {
    return {
      permitido: false,
      motivo:
        "Segregación de funciones: quien creó la orden de compra no puede aprobarla. " +
        "Pídele a otro responsable de la empresa (administrador o editor) que la apruebe.",
    };
  }
  return { permitido: true, autoaprobada: true };
}
