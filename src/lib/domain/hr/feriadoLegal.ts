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
 * ── Feriado progresivo (Art. 68) ─────────────────────────────────────────────
 * Con 10 años de trabajo, para uno o más empleadores, se gana un día adicional
 * por cada 3 nuevos años trabajados. De empleadores anteriores solo se pueden
 * hacer valer hasta 10 años, y deben estar acreditados (certificado de
 * cotizaciones, Inspección del Trabajo, etc.) — Dictamen 4551/222.
 * El dato vive en `Trabajador.aniosTrabajoPrevios`; si no está cargado se
 * cuentan solo los años con la empresa (error a favor de la empresa que se
 * corrige al cargar el dato, nunca un día otorgado de más).
 * Los días progresivos se ganan al cumplir cada año de servicio, igual que el
 * feriado básico de ese año.
 */

export const DIAS_FERIADO_ANUAL = 15;

/**
 * true si una solicitud de la colección `vacaciones` es de feriado. Las
 * solicitudes antiguas no traen `tipo` y todas eran de vacaciones. Cualquier
 * otro tipo (permisos, licencias) NO descuenta saldo de feriado.
 */
export function esSolicitudDeFeriado(tipo: unknown): boolean {
  return tipo === undefined || tipo === null || tipo === "" || (typeof tipo === "string" && /vacaci|feriado/i.test(tipo));
}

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
export function diasFeriadoDevengados(fechaIngreso: Date, fechaCorte: Date, aniosTrabajoPrevios = 0): number {
  const diasServicio = (fechaCorte.getTime() - fechaIngreso.getTime()) / (1000 * 60 * 60 * 24);
  if (!Number.isFinite(diasServicio) || diasServicio <= 0) return 0;
  return diasServicio * TASA_DEVENGO_DIARIA + diasFeriadoProgresivoGanados(fechaIngreso, fechaCorte, aniosTrabajoPrevios);
}

/** Tope de años con empleadores anteriores que se pueden hacer valer (Art. 68). */
export const TOPE_ANIOS_PREVIOS_ART68 = 10;

/** Días adicionales del feriado de un año en que el trabajador suma `aniosTotales` de trabajo. */
export function diasProgresivosPorAnio(aniosTotales: number): number {
  if (!Number.isFinite(aniosTotales) || aniosTotales < 13) return 0;
  return Math.floor((aniosTotales - 10) / 3);
}

/** Años de servicio cumplidos con la empresa entre dos fechas. */
export function aniosCumplidos(desde: Date, hasta: Date): number {
  if (!(hasta > desde)) return 0;
  let anios = hasta.getFullYear() - desde.getFullYear();
  const aniversario = new Date(desde);
  aniversario.setFullYear(desde.getFullYear() + anios);
  if (aniversario > hasta) anios--;
  return Math.max(0, anios);
}

/**
 * Días progresivos ganados desde el ingreso hasta la fecha de corte: al
 * cumplir cada año k con la empresa se suman los días que corresponden a
 * k + años previos acreditados (con tope de 10).
 */
export function diasFeriadoProgresivoGanados(fechaIngreso: Date, fechaCorte: Date, aniosTrabajoPrevios = 0): number {
  const previos = Math.min(TOPE_ANIOS_PREVIOS_ART68, Math.max(0, Math.floor(Number(aniosTrabajoPrevios) || 0)));
  const cumplidos = aniosCumplidos(fechaIngreso, fechaCorte);
  let total = 0;
  for (let k = 1; k <= cumplidos; k++) total += diasProgresivosPorAnio(k + previos);
  return total;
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
  /** Años trabajados con empleadores anteriores, acreditados (Art. 68). */
  aniosTrabajoPrevios?: number;
}): SaldoFeriado {
  const devengados = diasFeriadoDevengados(params.fechaIngreso, params.fechaCorte, params.aniosTrabajoPrevios);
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
