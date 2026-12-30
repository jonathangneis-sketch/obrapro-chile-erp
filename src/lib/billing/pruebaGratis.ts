/**
 * ObraPro Chile — Prueba gratis para una empresa nueva (módulo puro).
 *
 * ── Por qué existe (30-dic-2026) ────────────────────────────────────────────
 * Una empresa recién registrada partía en el plan Gratuito, sin RR.HH.,
 * Finanzas ni Abastecimiento, y se enteraba recién al final de cargar su
 * nómina (402 en el último paso). Ahora `/api/org/crear` le abre una prueba
 * del plan Constructora (`pro`) por `diasPruebaGratis()` días: puede cargar
 * su información real y ver el ERP completo antes de decidir.
 *
 * ── Reglas ──────────────────────────────────────────────────────────────────
 *  · Solo empresas (`tipoCuenta: "empresa"`), nunca cuentas personales.
 *  · Solo al crear la organización: no hay forma de pedirla de nuevo ni de
 *    alargarla desde el cliente (`subscriptions/` lo escribe solo el servidor).
 *  · Al terminar no se borra nada: rige el plan Gratuito y los módulos quedan
 *    con aviso para contratar (ver `resolverVigencia`, fase `prueba_terminada`).
 *  · Lleva la oferta de planes vigente: una prueba de `pro` SIN `ofertaPlanes`
 *    se leería como un `pro` antiguo con proyectos ilimitados.
 *  · Clientes actuales: no se tocan. Una organización que ya tiene
 *    `subscriptions/{orgId}` nunca recibe prueba.
 *
 * ── DECISIÓN DEL DUEÑO ──────────────────────────────────────────────────────
 * La duración es provisional (14 días). Se cambia con la variable de entorno
 * `DIAS_PRUEBA_GRATIS` (0 la apaga) sin tocar código. Si se fija otro valor,
 * conviene decirlo igual en la página de precios y en los Términos.
 */
import { OFERTA_PLANES_VIGENTE, type Plan } from "@/types/billing";

/** Duración por omisión de la prueba, en días. */
export const DIAS_PRUEBA_GRATIS_OMISION = 14;
/** Tope de seguridad: una variable mal escrita no regala un año. */
export const DIAS_PRUEBA_GRATIS_MAXIMO = 60;
/** Plan que se prueba: Constructora, el que trae RR.HH., Finanzas y Abastecimiento. */
export const PLAN_PRUEBA_GRATIS: Plan = "pro";

const MS_DIA = 86_400_000;

/** Días de prueba según `DIAS_PRUEBA_GRATIS` (entero 0–60) o el valor por omisión. */
export function diasPruebaGratis(valor: string | undefined = process.env.DIAS_PRUEBA_GRATIS): number {
  if (valor === undefined || valor.trim() === "") return DIAS_PRUEBA_GRATIS_OMISION;
  const n = Number(valor.trim());
  if (!Number.isInteger(n) || n < 0) return DIAS_PRUEBA_GRATIS_OMISION;
  return Math.min(n, DIAS_PRUEBA_GRATIS_MAXIMO);
}

export interface SuscripcionPrueba {
  orgId: string;
  plan: Plan;
  estado: "trialing";
  ofertaPlanes: string;
  origen: "prueba_gratis";
  activadoEn: string;
  venceEn: string;
  creadoEn: string;
  actualizadoEn: string;
}

/**
 * Documento `subscriptions/{orgId}` de la prueba, o `null` si no corresponde
 * (cuenta personal o prueba apagada con 0 días).
 */
export function suscripcionDePrueba(
  orgId: string,
  tipoCuenta: "empresa" | "personal",
  ahora: Date = new Date(),
  dias: number = diasPruebaGratis(),
): SuscripcionPrueba | null {
  if (tipoCuenta !== "empresa" || dias <= 0) return null;
  const iso = ahora.toISOString();
  return {
    orgId,
    plan: PLAN_PRUEBA_GRATIS,
    estado: "trialing",
    ofertaPlanes: OFERTA_PLANES_VIGENTE,
    origen: "prueba_gratis",
    activadoEn: iso,
    venceEn: new Date(ahora.getTime() + dias * MS_DIA).toISOString(),
    creadoEn: iso,
    actualizadoEn: iso,
  };
}

/** Texto corto para avisos: "Te quedan 3 días de prueba gratis". */
export function textoDiasPrueba(diasParaVencer: number | null | undefined): string {
  if (typeof diasParaVencer !== "number") return "Estás en tu prueba gratis.";
  if (diasParaVencer <= 0) return "Tu prueba gratis termina hoy.";
  if (diasParaVencer === 1) return "Te queda 1 día de prueba gratis.";
  return `Te quedan ${diasParaVencer} días de prueba gratis.`;
}
