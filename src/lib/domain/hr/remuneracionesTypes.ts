/**
 * OBRAPRO CHILE — DOMINIO CAPITAL HUMANO · Remuneraciones y Asistencia
 *
 * Normativa de referencia:
 *  - Código del Trabajo, Libro I (contrato individual) y Libro III (remuneraciones).
 *  - Ley 21.561 ("Ley de 40 horas"): reduce gradualmente la jornada ordinaria
 *    semanal máxima. Calendario oficial:
 *      45h → hasta 25-abr-2024
 *      44h → 26-abr-2024
 *      42h → 26-abr-2026  (VIGENTE a la fecha de este archivo, jun-2026)
 *      40h → 26-abr-2028  (meta final)
 *    El límite semanal NO se hardcodea como constante de dominio: cambia por
 *    calendario legal, no es una regla de negocio de la organización. La capa
 *    de servicio debe resolverlo según la fecha de cálculo (mismo criterio
 *    que ConfiguracionEconomica en @/lib/domain/economia: nunca constantes
 *    fijas para valores que la ley puede modificar).
 *  - Art. 50 Código del Trabajo — Gratificación legal: 25% de lo devengado
 *    por remuneraciones mensuales, con tope de 4,75 Ingresos Mínimos
 *    Mensuales repartidos en 12 (o el método de utilidades del Art. 47, si
 *    la empresa opta por esa vía — no cubierto por este tipo).
 *  - DL 3.500/1980 — Cotización AFP: 10% obligatorio sobre la renta
 *    imponible + comisión variable por AFP (cada AFP fija la suya) + Seguro
 *    de Invalidez y Sobrevivencia (SIS), de cargo del EMPLEADOR (no se
 *    descuenta al trabajador, por eso no aparece en LiquidacionSueldo).
 *  - Ley 18.469 (Fonasa) / Ley 18.933 (Isapre) — Cotización de salud: 7%
 *    mínimo legal sobre la renta imponible; en Isapre puede ser mayor según
 *    el plan pactado (el excedente sobre 7% es parte del mismo descuento).
 *  - Ley 19.728 — Seguro de Cesantía: en contrato INDEFINIDO el trabajador
 *    aporta 0.6% y el empleador 2.4%; en contrato A PLAZO FIJO el trabajador
 *    no cotiza (0%) y el empleador aporta 3%. `descuentoSeguroCesantia` en
 *    este dominio representa SOLO la parte de cargo del trabajador.
 *
 * Los porcentajes (AFP, salud, cesantía) son parámetros que dependen de la
 * elección del trabajador (qué AFP, Fonasa o qué Isapre/plan) y de la ley
 * vigente — se registran como dato trazable en cada liquidación, nunca como
 * constante fija de este archivo.
 */

// ---------------------------------------------------------------------------
// ASISTENCIA DIARIA
// ---------------------------------------------------------------------------

export type EstadoAsistencia =
  | "presente"
  | "ausente"
  | "licencia"
  | "vacaciones";

export interface AsistenciaDiaria {
  id: string;
  trabajadorId: string;
  /** Fecha del registro, ISO-8601 (YYYY-MM-DD). Único por trabajador+día. */
  fecha: string;
  /** Hora de entrada efectiva, ISO-8601 datetime. Vacío si estado !== "presente". */
  horaEntrada?: string;
  /** Hora de salida efectiva, ISO-8601 datetime. Vacío si la jornada sigue abierta. */
  horaSalida?: string;
  /**
   * Horas ordinarias trabajadas el día (Art. 22 CT). La jornada ordinaria
   * semanal máxima vigente es 42 horas (Ley 21.561, segunda reducción desde
   * el 26-abr-2026) — la validación de tope semanal/mensual es
   * responsabilidad de la capa de servicio, no de este tipo.
   */
  horasOrdinarias: number;
  /** Horas trabajadas por sobre la jornada pactada (Art. 32 CT — recargo mínimo 50%). */
  horasExtras: number;
  /** Minutos de atraso respecto del horario pactado de entrada. */
  atrasoMinutos: number;
  estado: EstadoAsistencia;
  /** Multi-tenancy — inyectado server-side por HRRepository, nunca por el cliente. */
  organizationId: string;
  /** Enlace a Centro de Costo / Partida de Presupuesto para trazar gasto real. */
  partidaId?: string;
  /** ISO-8601 — última escritura del registro. */
  actualizadoEn: string;
}

// ---------------------------------------------------------------------------
// LIQUIDACIÓN DE SUELDO
// ---------------------------------------------------------------------------

/**
 * Descuento previsional con su base porcentual explícita — el porcentaje
 * varía según la AFP/Isapre elegida por el trabajador y se guarda como
 * snapshot trazable en cada liquidación (no es una constante del sistema).
 */
export interface DescuentoPrevisional {
  /** Porcentaje aplicado (0–100) — específico de la AFP/Isapre del trabajador. */
  porcentaje: number;
  /** Monto resultante en CLP, redondeado al peso entero. */
  monto: number;
  /** Institución al momento de la emisión (ej: "Habitat", "Fonasa") — snapshot trazable. */
  institucion?: string;
}

/** Workflow de emisión — minúscula, consistente con EstadoTrabajador de @/types/rrhh. */
export type EstadoLiquidacion = "borrador" | "emitida" | "pagada";

export interface LiquidacionSueldo {
  id: string;
  trabajadorId: string;
  /**
   * Snapshot del trabajador AL MOMENTO DE EMITIR — una liquidación es un
   * documento legal: si el trabajador cambia de nombre/estado después, el
   * documento emitido no debe mutar. Nunca re-derivar desde `trabajadores`.
   */
  trabajadorNombre: string;
  trabajadorRut: string;
  /** Tipo de contrato al momento de la liquidación */
  tipoContrato: import("./previredIndicadores").TipoContratoCesantia;
  /** Periodo de devengo, formato "YYYY-MM" (ej: "2026-06"). */
  periodo: string;

  // ── Haberes imponibles ───────────────────────────────────────────────
  sueldoBase: number;
  /** Monto pagado por horas extras del periodo (ver AsistenciaDiaria.horasExtras). */
  horasExtrasMonto: number;
  /** Gratificación legal (Art. 50 CT) — 25% de haberes imponibles, tope 4.75 IMM/12. */
  gratificacionLegal: number;
  /** sueldoBase + horasExtrasMonto + gratificacionLegal (+ otros haberes imponibles si aplica). */
  totalImponible: number;

  // ── Haberes no imponibles ────────────────────────────────────────────
  asignacionMovilizacion: number;
  asignacionColacion: number;
  /** Viáticos de obra (no imponibles) — habituales en construcción. */
  viaticos?: number;
  totalNoImponible: number;

  /** totalImponible + totalNoImponible. */
  totalHaberes: number;

  // ── Descuentos ───────────────────────────────────────────────────────
  /** AFP elegida por el trabajador — 10% obligatorio + comisión variable de la AFP. */
  descuentoAFP: DescuentoPrevisional;
  /** Salud — 7% mínimo legal (Fonasa o Isapre; en Isapre puede pactarse más). */
  descuentoSalud: DescuentoPrevisional;
  /**
   * Seguro de Cesantía (Ley 19.728) — SOLO el aporte de cargo del
   * trabajador (0.6% en contrato indefinido; 0 en contrato a plazo fijo).
   * El aporte del empleador (2.4% o 3%) no se descuenta del líquido y por
   * eso no se modela aquí.
   */
  descuentoSeguroCesantia: number;
  /** Otros descuentos pactados (anticipos, préstamos, etc.) — Art. 58 CT. */
  otrosDescuentos?: number;
  /** Suma de descuentoAFP.monto + descuentoSalud.monto + descuentoSeguroCesantia (+ otros). */
  totalDescuentos: number;

  /** totalHaberes - totalDescuentos. Monto final pagado al trabajador. */
  alcanceLiquido: number;

  /** Workflow de emisión. */
  estado: EstadoLiquidacion;

  /** Multi-tenancy — inyectado server-side por HRRepository, nunca por el cliente. */
  organizationId: string;
  /** ISO-8601 — fecha de generación/emisión de la liquidación. */
  generadaEn: string;
}
