/**
 * ObraPro Chile — Vigencia de una suscripción (módulo puro, sin Firestore).
 *
 * Una sola función decide qué plan rige HOY para una organización, y la usan
 * `getActivePlan` (servidor, topes), `/api/billing/status` (pantalla) y el cron
 * de recordatorios. Así la pantalla, los candados y los avisos no pueden
 * contradecirse (COB-11).
 *
 * ── Reglas ──────────────────────────────────────────────────────────────────
 *  · Sin suscripción, plan `free` o estado distinto de `active`/`past_due`
 *    (p. ej. `cancelled`): plan gratuito. `past_due` cuenta mientras dura la
 *    gracia (o si su `venceEn` es futuro: ver más abajo).
 *  · `active` y `venceEn` en el futuro: rige el plan pagado.
 *  · Cancelada al vencer (`cancelaAlVencer`): rige el plan pagado hasta
 *    `venceEn`, SIN gracia (la persona pidió irse); después, gratuito.
 *  · Vencida (`venceEn` pasó) y no cancelada: sigue rigiendo el plan pagado
 *    durante `DIAS_GRACIA_SUSCRIPCION` días ("en gracia"); pasada la gracia,
 *    gratuito. Los datos nunca se borran: solo cambia lo que se puede hacer.
 *  · Prueba gratis (`estado: "trialing"`, dic-2026): rige el plan de la prueba
 *    hasta `venceEn`, SIN gracia; después, gratuito. Solo la escribe
 *    `/api/org/crear` para una empresa nueva (ver `lib/billing/pruebaGratis.ts`).
 *    Pagar un plan durante la prueba la reemplaza (el webhook deja `active`).
 *
 * ── DECISIÓN DEL DUEÑO ──────────────────────────────────────────────────────
 * `DIAS_GRACIA_SUSCRIPCION` es un valor provisional (3 días) fijado por el
 * equipo técnico. El dueño decide el valor definitivo (0 = sin gracia). Si se
 * cambia, hay que reflejarlo en los Términos de Servicio. Con 0 el corte es el
 * mismo instante del vencimiento, como antes de este cambio.
 */
import type { Plan } from "@/types/billing";

/** Días de gracia tras `venceEn` en que el plan pagado sigue vigente. */
export const DIAS_GRACIA_SUSCRIPCION = 3;

const MS_DIA = 86_400_000;

export interface SuscripcionVigenciaEntrada {
  plan?: Plan | string;
  estado?: string;
  venceEn?: string;
  cancelaAlVencer?: boolean;
}

export type FaseVigencia =
  /** Sin suscripción pagada (o ya cerrada): rige el plan gratuito. */
  | "gratuito"
  /** Pagada y al día. */
  | "vigente"
  /** Pagada y al día, pero el cliente pidió cancelar al vencer. */
  | "cancelada_vigente"
  /** Venció hace menos de `DIAS_GRACIA_SUSCRIPCION`: aún rige el plan pagado. */
  | "en_gracia"
  /** Venció y pasó la gracia: rige el plan gratuito. */
  | "vencida"
  /** Prueba gratis en curso: rige el plan de la prueba hasta `venceEn`. */
  | "prueba"
  /** La prueba gratis terminó sin contratar: rige el plan gratuito. */
  | "prueba_terminada";

export interface Vigencia {
  /** Plan que rige hoy (lo que se aplica en servidor y se muestra). */
  planEfectivo: Plan;
  /** Plan contratado en el documento (para mostrar "tu plan venció"). */
  planContratado: Plan;
  fase: FaseVigencia;
  venceEn: string | null;
  /** Fin de la gracia (ISO) cuando `fase === "en_gracia"`. */
  graciaHasta: string | null;
  /** Días enteros hasta `venceEn` (negativo si ya venció). null si no aplica. */
  diasParaVencer: number | null;
}

const PLANES_VALIDOS: readonly string[] = ["free", "estudio", "pro", "enterprise"];

function comoPlan(v: unknown): Plan {
  return typeof v === "string" && PLANES_VALIDOS.includes(v) ? (v as Plan) : "free";
}

export function resolverVigencia(
  sub: SuscripcionVigenciaEntrada | null | undefined,
  ahora: Date = new Date(),
  diasGracia: number = DIAS_GRACIA_SUSCRIPCION,
): Vigencia {
  const gratuito = (planContratado: Plan = "free", fase: FaseVigencia = "gratuito"): Vigencia => ({
    planEfectivo: "free",
    planContratado,
    fase,
    venceEn: sub?.venceEn ?? null,
    graciaHasta: null,
    diasParaVencer: null,
  });

  if (!sub) return gratuito();
  const contratado = comoPlan(sub.plan);
  if (contratado === "free") return gratuito();

  if (sub.estado === "trialing") {
    const finMs = sub.venceEn ? Date.parse(sub.venceEn) : NaN;
    // Una prueba sin fecha válida no se da por vigente: nunca regala el plan
    // para siempre por un documento mal escrito.
    if (Number.isNaN(finMs)) return gratuito(contratado, "prueba_terminada");
    const ahoraMsPrueba = ahora.getTime();
    const diasParaVencer = Math.floor((finMs - ahoraMsPrueba) / MS_DIA);
    if (finMs >= ahoraMsPrueba) {
      return {
        planEfectivo: contratado,
        planContratado: contratado,
        fase: "prueba",
        venceEn: sub.venceEn ?? null,
        graciaHasta: null,
        diasParaVencer,
      };
    }
    return {
      planEfectivo: "free",
      planContratado: contratado,
      fase: "prueba_terminada",
      venceEn: sub.venceEn ?? null,
      graciaHasta: null,
      diasParaVencer,
    };
  }

  if (sub.estado !== "active" && sub.estado !== "past_due") return gratuito(contratado);

  const venceMs = sub.venceEn ? Date.parse(sub.venceEn) : NaN;
  // Sin fecha válida de vencimiento no se puede afirmar que esté al día: el
  // comportamiento anterior (`venceEn` ausente = sin vencimiento) se conserva
  // solo para `active`, que es lo que escribe el webhook (siempre con fecha).
  if (Number.isNaN(venceMs)) {
    return sub.estado === "active"
      ? {
          planEfectivo: contratado,
          planContratado: contratado,
          fase: sub.cancelaAlVencer ? "cancelada_vigente" : "vigente",
          venceEn: null,
          graciaHasta: null,
          diasParaVencer: null,
        }
      : gratuito(contratado, "vencida");
  }

  const ahoraMs = ahora.getTime();
  const diasParaVencer = Math.floor((venceMs - ahoraMs) / MS_DIA);
  const base = { planContratado: contratado, venceEn: sub.venceEn ?? null, diasParaVencer };

  if (venceMs >= ahoraMs) {
    // Un `past_due` con fecha futura cuenta como vigente: el único escritor
    // legítimo de `past_due` es el vencimiento (fecha pasada), así que si la
    // fecha es futura es porque un pago renovó `venceEn` y una escritura vieja
    // (carrera) dejó el estado atrás. Nunca debe dejar gratuito a quien pagó.
    return {
      ...base,
      planEfectivo: contratado,
      fase: sub.cancelaAlVencer ? "cancelada_vigente" : "vigente",
      graciaHasta: null,
    };
  }

  if (sub.cancelaAlVencer) return { ...base, planEfectivo: "free", fase: "vencida", graciaHasta: null };

  const graciaMs = venceMs + Math.max(0, diasGracia) * MS_DIA;
  if (diasGracia > 0 && ahoraMs <= graciaMs) {
    return {
      ...base,
      planEfectivo: contratado,
      fase: "en_gracia",
      graciaHasta: new Date(graciaMs).toISOString(),
    };
  }
  return { ...base, planEfectivo: "free", fase: "vencida", graciaHasta: null };
}

/** ¿La suscripción está al día hoy (pagada y sin vencer)? Para calcular renovaciones. */
export function estaAlDia(sub: SuscripcionVigenciaEntrada | null | undefined, ahora: Date = new Date()): boolean {
  const v = resolverVigencia(sub, ahora, 0);
  return v.fase === "vigente" || v.fase === "cancelada_vigente";
}

// ── Recordatorios de vencimiento (cron de suscripciones) ─────────────────────

/**
 * Tramo de aviso que corresponde HOY a una suscripción:
 *  · "7d" | "3d" | "1d": faltan a lo más 7, 3 o 1 días para vencer;
 *  · "vence": ya venció y está en gracia (aviso del día del vencimiento);
 *  · "corte": terminó la gracia y el plan bajó a gratuito (se avisa solo en
 *    los 7 días siguientes, para no escribirle a suscripciones abandonadas).
 * `null` = no corresponde avisar (gratuito, cancelada a propósito, lejos de
 * vencer). Se elige el tramo MÁS CERCANO ya alcanzado, de modo que si un día
 * el cron no corre, al siguiente igual sale el aviso que toca.
 */
export type TramoAviso = "7d" | "3d" | "1d" | "vence" | "corte";

const DIAS_AVISO_CORTE = 7;

export function tramoDeAviso(
  sub: SuscripcionVigenciaEntrada | null | undefined,
  ahora: Date = new Date(),
  diasGracia: number = DIAS_GRACIA_SUSCRIPCION,
): TramoAviso | null {
  if (!sub) return null;
  const v = resolverVigencia(sub, ahora, diasGracia);
  if (v.planContratado === "free") return null;
  if (sub.estado !== "active" && sub.estado !== "past_due") return null;
  // Quien canceló a propósito no recibe recordatorios de renovación.
  if (sub.cancelaAlVencer) return null;
  switch (v.fase) {
    case "vigente": {
      const d = v.diasParaVencer;
      if (d === null) return null;
      if (d <= 1) return "1d";
      if (d <= 3) return "3d";
      if (d <= 7) return "7d";
      return null;
    }
    case "en_gracia":
      return "vence";
    case "vencida": {
      const venceMs = sub.venceEn ? Date.parse(sub.venceEn) : NaN;
      if (Number.isNaN(venceMs)) return null;
      const corteMs = venceMs + Math.max(0, diasGracia) * MS_DIA;
      return ahora.getTime() - corteMs <= DIAS_AVISO_CORTE * MS_DIA ? "corte" : null;
    }
    default:
      return null;
  }
}
