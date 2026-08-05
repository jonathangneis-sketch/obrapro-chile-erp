/**
 * alertasVencimientoService.ts
 * ─────────────────────────────────────────────────────────────────────────────
 * Motor de alertas de vencimiento para garantías y pólizas legales.
 *
 * Calcula cuántos días faltan para el vencimiento de cada garantía y
 * devuelve alertas clasificadas en tres niveles:
 *   - "critico"  : ≤ 7 días  (rojo)
 *   - "urgente"  : ≤ 15 días (naranja)
 *   - "proximo"  : ≤ 30 días (amarillo)
 *
 * Diseño intencional:
 *   - LÓGICA PURA (sin side effects) → testable sin Firebase.
 *   - Desacoplado del canal de notificación (Resend, Push, etc.).
 *     Cuando se active Resend, llamar a este servicio desde un Cloud Function
 *     o desde `/api/legal/alertas/route.ts`.
 *   - Se puede llamar desde UI para mostrar badges de alerta en tiempo real.
 *
 * Roadmap:
 *   [x] Cálculo de alertas en tiempo real (este archivo)
 *   [ ] Envío por correo via Resend (pendiente — ver MAPA_DEUDA_TECNICA.md)
 *   [ ] Integración con panel de notificaciones del dashboard
 */

/** Niveles de urgencia de vencimiento */
export type NivelAlerta = "critico" | "urgente" | "proximo";

/** Alerta individual de vencimiento */
export interface AlertaVencimiento {
  /** ID del documento (garantía, contrato, etc.) */
  docId: string;
  /** Descripción del documento */
  descripcion: string;
  /** Beneficiario o parte involucrada */
  beneficiario: string;
  /** Monto en la moneda original */
  monto: number;
  moneda: "UF" | "CLP";
  /** Fecha ISO de vencimiento (YYYY-MM-DD) */
  fechaVencimiento: string;
  /** Días restantes (negativo = vencido) */
  diasRestantes: number;
  /** Nivel de urgencia calculado */
  nivel: NivelAlerta;
  /** true si el documento ya está vencido */
  vencida: boolean;
}

/** Umbrales de días (constantes de negocio — ajustar según política de la empresa) */
export const UMBRALES_ALERTA = {
  CRITICO: 7,
  URGENTE: 15,
  PROXIMO: 30,
} as const;

/**
 * Calcula los días que faltan entre hoy y la fecha de vencimiento.
 * Resultado negativo → ya venció.
 *
 * IMPORTANTE: Parsea YYYY-MM-DD como fecha local (no UTC) para evitar
 * off-by-one en zonas horarias con offset negativo (ej. Chile UTC-4).
 */
export function calcularDiasRestantes(fechaVencimiento: string): number {
  const hoy = new Date();
  hoy.setHours(0, 0, 0, 0);
  // Parsear como local: new Date("YYYY-MM-DD") interpreta UTC, causando off-by-one
  const [y, m, d] = fechaVencimiento.split("-").map(Number);
  const venc = new Date(y, m - 1, d);
  venc.setHours(0, 0, 0, 0);
  const diffMs = venc.getTime() - hoy.getTime();
  return Math.round(diffMs / (1000 * 60 * 60 * 24));
}

/**
 * Determina el nivel de alerta según los días restantes.
 * Retorna null si no necesita alerta (> PROXIMO días o ya fue marcada como devuelta).
 */
export function clasificarAlerta(diasRestantes: number): NivelAlerta | null {
  if (diasRestantes <= UMBRALES_ALERTA.CRITICO) return "critico";
  if (diasRestantes <= UMBRALES_ALERTA.URGENTE) return "urgente";
  if (diasRestantes <= UMBRALES_ALERTA.PROXIMO) return "proximo";
  return null;
}

/**
 * Procesa una lista de garantías (tal como las devuelve LegalRepository)
 * y retorna SOLO las que requieren alerta, ordenadas de más crítica a menos.
 *
 * @param garantias - Array de garantías desde Firestore
 * @param incluirVencidas - Si true, incluye también garantías ya vencidas (días < 0)
 */
export function procesarAlertasGarantias(
  garantias: Array<{
    id: string;
    tipo?: string;
    beneficiario?: string;
    monto?: number;
    moneda?: "UF" | "CLP";
    fechaVencimiento?: string;
    estado?: string;
  }>,
  incluirVencidas = true,
): AlertaVencimiento[] {
  const alertas: AlertaVencimiento[] = [];

  for (const g of garantias) {
    // Ignorar garantías ya devueltas (cerradas)
    if (g.estado === "Devuelta") continue;
    // Sin fecha de vencimiento: no se puede alertar
    if (!g.fechaVencimiento) continue;

    const diasRestantes = calcularDiasRestantes(g.fechaVencimiento);
    const vencida = diasRestantes < 0;

    // Si ya venció pero no queremos incluirlas, saltar
    if (vencida && !incluirVencidas) continue;

    // Solo alertar si está dentro del umbral o ya venció
    const nivel = vencida ? "critico" : clasificarAlerta(diasRestantes);
    if (!nivel) continue;

    alertas.push({
      docId: g.id,
      descripcion: g.tipo ?? "Garantía",
      beneficiario: g.beneficiario ?? "—",
      monto: g.monto ?? 0,
      moneda: g.moneda ?? "CLP",
      fechaVencimiento: g.fechaVencimiento,
      diasRestantes,
      nivel,
      vencida,
    });
  }

  // Ordenar: vencidas primero, luego por días restantes ascendente
  return alertas.sort((a, b) => a.diasRestantes - b.diasRestantes);
}

/**
 * Formatea el mensaje de alerta para mostrar en la UI.
 */
export function formatearMensajeAlerta(alerta: AlertaVencimiento): string {
  if (alerta.vencida) {
    const diasVencida = Math.abs(alerta.diasRestantes);
    return `⚠️ VENCIDA hace ${diasVencida} día${diasVencida !== 1 ? "s" : ""} — ${alerta.descripcion} (${alerta.beneficiario})`;
  }
  if (alerta.diasRestantes === 0) {
    return `🔴 VENCE HOY — ${alerta.descripcion} (${alerta.beneficiario})`;
  }
  const icono = alerta.nivel === "critico" ? "🔴" : alerta.nivel === "urgente" ? "🟠" : "🟡";
  return `${icono} Vence en ${alerta.diasRestantes} día${alerta.diasRestantes !== 1 ? "s" : ""} — ${alerta.descripcion} (${alerta.beneficiario})`;
}

/**
 * Resumen estadístico de alertas (para KPIs del panel legal).
 */
export function resumirAlertas(alertas: AlertaVencimiento[]): {
  total: number;
  criticos: number;
  urgentes: number;
  proximos: number;
  vencidas: number;
} {
  return {
    total: alertas.length,
    criticos: alertas.filter((a) => a.nivel === "critico" && !a.vencida).length,
    urgentes: alertas.filter((a) => a.nivel === "urgente").length,
    proximos: alertas.filter((a) => a.nivel === "proximo").length,
    vencidas: alertas.filter((a) => a.vencida).length,
  };
}
