/**
 * Feriado legal (vacaciones) — Arts. 66 a 76 del Código del Trabajo.
 *
 * ── Por qué existe ───────────────────────────────────────────────────────────
 * Hasta ahora el "saldo de vacaciones" de un trabajador vivía en un campo
 * suelto `Trabajador.diasVacaciones`, que NADIE en el sistema devengaba: no
 * hay ninguna pantalla ni proceso que lo calcule o lo escriba salvo la propia
 * ruta de aprobación, que lo descontaba. Dos rutas distintas (portal del
 * trabajador y aprobación de RRHH) llegaron a manejar ese vacío de forma
 * distinta — una asumía `?? 15` (un saldo inventado) y la otra devolvía
 * `null` ("no lo sabemos") — dos respuestas distintas para la misma pregunta.
 *
 * Este módulo reemplaza ambas por un cálculo real: el feriado se devenga día
 * a día desde `fechaIngreso` (Art. 67: 15 días hábiles al año, a razón de
 * 1,25 días por mes trabajado) y se descuenta lo efectivamente usado
 * (solicitudes con `estado === "Aprobado"` en la colección `vacaciones`).
 *
 * ── Relación con `calcularFeriadoProporcional` ──────────────────────────────
 * Esa función (usada en finiquitos) calcula el feriado proporcional que se
 * PAGA en dinero al término del contrato — un cálculo puntual, de una sola
 * vez. Ésta calcula el SALDO VIGENTE mientras el contrato sigue activo, para
 * decidir si una solicitud de vacaciones se puede aprobar. Ambas usan la
 * misma convención de tasa (días/30 × 1,25) para no divergir en la cifra,
 * pero resuelven preguntas distintas y no se pueden fusionar en una sola.
 *
 * ── Qué NO calcula (a propósito) ─────────────────────────────────────────────
 * El feriado progresivo del Art. 68 (+1 día cada 3 años trabajados, después
 * de los primeros 10 años, pudiendo sumar antigüedad de empleadores
 * anteriores) NO está modelado: requeriría el historial laboral previo del
 * trabajador, que el sistema no tiene. Omitirlo sub-cuenta el saldo real
 * (un error reversible: se corrige a favor del trabajador el día que se
 * cargue ese dato) en vez de sobre-acreditar días que la empresa no debe
 * (un error tipo Art. 32: una vez pagado o autorizado, no se puede deshacer).
 */

export const DIAS_FERIADO_ANUAL = 15;

/** Art. 70 CT: el empleador puede acordar con el trabajador acumular hasta
 *  dos períodos completos de feriado. Sobre ese tope, la ley obliga a la
 *  empresa a hacer efectivo el feriado — es una infracción fiscalizable por
 *  la Dirección del Trabajo, no una opción. */
export const TOPE_PERIODOS_ACUMULABLES = 2;
export const TOPE_DIAS_ACUMULABLES = DIAS_FERIADO_ANUAL * TOPE_PERIODOS_ACUMULABLES; // 30

// Misma convención que `calcularFeriadoProporcional`: 15 días/año ÷ 12 meses
// ÷ 30 días = 1,25 días devengados por cada 30 días de servicio.
const TASA_DEVENGO_DIARIA = DIAS_FERIADO_ANUAL / 12 / 30;

/**
 * Días de feriado devengados entre `fechaIngreso` y `fechaCorte`.
 * Devuelve 0 si las fechas son inválidas o `fechaCorte` es anterior al
 * ingreso (evita saldos negativos por datos corruptos).
 */
export function diasFeriadoDevengados(fechaIngreso: Date, fechaCorte: Date): number {
  const diasServicio = (fechaCorte.getTime() - fechaIngreso.getTime()) / (1000 * 60 * 60 * 24);
  if (!Number.isFinite(diasServicio) || diasServicio <= 0) return 0;
  return diasServicio * TASA_DEVENGO_DIARIA;
}

export interface SaldoFeriado {
  /** Días devengados desde el ingreso hasta la fecha de corte (puede tener decimales). */
  devengados: number;
  /** Días ya usados (solicitudes aprobadas), tal como se le pasaron al cálculo. */
  usados: number;
  /** Devengados menos usados, redondeado hacia abajo — nunca negativo. */
  disponibles: number;
  /** `disponibles` expresado en períodos completos (para el mensaje de Art. 70). */
  periodosAcumulados: number;
  /** true si `disponibles` supera el tope de dos períodos acumulables (Art. 70). */
  excedeTopeLegal: boolean;
  /** Mensaje listo para mostrar cuando `excedeTopeLegal` es true; null si no aplica. */
  advertencia: string | null;
}

export function saldoFeriado(params: {
  fechaIngreso: Date;
  fechaCorte: Date;
  diasUsados: number;
}): SaldoFeriado {
  const devengados = diasFeriadoDevengados(params.fechaIngreso, params.fechaCorte);
  const usados = Number.isFinite(params.diasUsados) ? Math.max(0, params.diasUsados) : 0;
  const disponibles = Math.max(0, Math.floor(devengados - usados));
  const periodosAcumulados = disponibles / DIAS_FERIADO_ANUAL;
  const excedeTopeLegal = disponibles > TOPE_DIAS_ACUMULABLES;

  return {
    devengados,
    usados,
    disponibles,
    periodosAcumulados,
    excedeTopeLegal,
    advertencia: excedeTopeLegal
      ? `Tiene ${disponibles} días de feriado acumulados: supera los ${TOPE_DIAS_ACUMULABLES} (dos períodos) que permite el Art. 70. La empresa debe hacérselo tomar.`
      : null,
  };
}
