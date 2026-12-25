/**
 * ObraPro Chile — Cambio a un plan más barato con el actual todavía vigente.
 *
 * Si un dueño con Pro pagado toca "Suscribirse" en Estudio, el webhook deja
 * `plan: estudio` de inmediato y suma un mes: pierde los módulos que ya pagó
 * (RR.HH., finanzas, IA) sin aviso, sin crédito y sin reembolso. Este módulo
 * puro decide cuándo un pago es una "baja de plan" para exigir confirmación
 * explícita, en el servidor (checkout) y en la pantalla (mismo criterio).
 *
 * Se compara por el precio del catálogo (`PLANES`), nunca por nombre. Un plan
 * "a convenir" (precio negativo, Enterprise) cuenta como el más alto.
 * No cambia precios, vencimientos ni el webhook.
 */
import { PLANES } from "@/types/billing";
import type { Plan } from "@/types/billing";
import type { FaseVigencia } from "@/lib/billing/vigencia";

/** Código de error que devuelve el checkout cuando falta la confirmación. */
export const CODIGO_BAJA_DE_PLAN = "baja_de_plan_requiere_confirmacion";

/** Fases en que lo ya pagado sigue vigente (no gracia ni vencida). */
const FASES_PAGADAS_VIGENTES: readonly string[] = ["vigente", "cancelada_vigente"];

/** Posición de un plan según su precio; "a convenir" (< 0) es el más alto; desconocido = -1. */
export function rangoDePlan(plan: Plan | string | undefined | null): number {
  const cfg = PLANES.find((p) => p.id === plan);
  if (!cfg) return -1;
  return cfg.precioCLP < 0 ? Number.POSITIVE_INFINITY : cfg.precioCLP;
}

/**
 * ¿Pagar `planSolicitado` es bajar de plan estando `planActual` vigente?
 * Verdadero solo si la fase es vigente (o cancelada pero aún vigente) y el
 * plan pedido cuesta menos que el actual. Mejorar de plan, renovar el mismo,
 * y cualquier plan con la suscripción en gracia o vencida devuelven falso.
 */
export function esBajaDePlan(
  planActual: Plan | string | undefined | null,
  fase: FaseVigencia | string | undefined | null,
  planSolicitado: Plan | string | undefined | null,
): boolean {
  if (!fase || !FASES_PAGADAS_VIGENTES.includes(fase)) return false;
  const actual = PLANES.find((p) => p.id === planActual);
  if (!actual || actual.precioCLP === 0) return false;
  return rangoDePlan(planSolicitado) < rangoDePlan(planActual);
}

/** Texto del aviso (el mismo en la pantalla y en el error del servidor). */
export function mensajeBajaDePlan(venceEnFormateado?: string | null): string {
  const vigencia = venceEnFormateado
    ? `Tu plan actual sigue vigente hasta ${venceEnFormateado}.`
    : "Tu plan actual sigue vigente.";
  return `${vigencia} Si cambias ahora, pierdes los módulos de tu plan actual de inmediato y no se devuelve lo ya pagado.`;
}
