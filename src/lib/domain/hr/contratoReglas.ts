/**
 * OBRAPRO CHILE — Reglas legales del contrato de trabajo (funciones puras)
 *
 * ── Por qué existe (2026-10-08, RRHH etapa 1) ──────────────────────────────
 * El formulario de contrato y la pantalla de contratos tenían reglas escritas
 * a mano y varias no eran las de la ley:
 *
 *   - "Un plazo fijo que supera los 90 días se convierte en indefinido". No
 *     existe esa regla. El Art. 159 N°4 CT dice que el plazo fijo dura como
 *     máximo 1 año (2 años para gerentes y profesionales o técnicos
 *     titulados), y que se transforma en indefinido si el trabajador sigue
 *     trabajando después del vencimiento con conocimiento del empleador, con
 *     la segunda renovación, o se presume indefinido si prestó servicios
 *     discontinuos en más de dos contratos a plazo durante 12 meses o más en
 *     un período de 15 meses.
 *   - Escrituración en 5 días para todo plazo fijo. El Art. 9 CT da 15 días,
 *     y 5 solo para contratos por obra, trabajo o servicio determinado o de
 *     duración inferior a 30 días.
 *   - Horario por defecto "08:00 a 18:00" con 60 min de colación y 6 días:
 *     54 horas semanales, sobre el máximo legal de la Ley 21.561.
 *
 * Fechas siempre en "YYYY-MM-DD" (fecha civil chilena), para no depender de
 * la zona horaria del navegador ni del servidor.
 */
import { resolverJornadaSemanalMaxima } from "./previredIndicadores";

const DIA_MS = 86_400_000;

function isoAMs(iso: string | undefined): number | undefined {
  if (!iso || !/^\d{4}-\d{2}-\d{2}/.test(iso)) return undefined;
  const [a, m, d] = iso.slice(0, 10).split("-").map(Number);
  return Date.UTC(a, m - 1, d);
}

function sumarDiasISO(iso: string, dias: number): string {
  const ms = isoAMs(iso);
  if (ms === undefined) return iso;
  return new Date(ms + dias * DIA_MS).toISOString().slice(0, 10);
}

function diasEntreISO(desde: string, hasta: string): number {
  const a = isoAMs(desde);
  const b = isoAMs(hasta);
  if (a === undefined || b === undefined) return 0;
  return Math.round((b - a) / DIA_MS);
}

function sumarMesesISO(iso: string, meses: number): string {
  const ms = isoAMs(iso);
  if (ms === undefined) return iso;
  const f = new Date(ms);
  const destino = new Date(
    Date.UTC(f.getUTCFullYear(), f.getUTCMonth() + meses, f.getUTCDate()),
  );
  return destino.toISOString().slice(0, 10);
}

export type TipoContratoLegal =
  "indefinido" | "plazo_fijo" | "por_faena" | "subcontrato";

// ---------------------------------------------------------------------------
// Escrituración (Art. 9 CT)
// ---------------------------------------------------------------------------

/**
 * Días corridos que tiene el empleador para escriturar el contrato desde la
 * incorporación del trabajador: 15 en general; 5 si es por obra, trabajo o
 * servicio determinado, o si dura menos de 30 días.
 */
export function plazoEscrituracionDias(
  tipo: string,
  fechaInicioISO?: string,
  fechaTerminoISO?: string,
): number {
  if (tipo === "por_faena") return 5;
  if (fechaInicioISO && fechaTerminoISO) {
    const duracion = diasEntreISO(fechaInicioISO, fechaTerminoISO) + 1;
    if (duracion > 0 && duracion < 30) return 5;
  }
  return 15;
}

/** Fecha límite de escrituración ("YYYY-MM-DD"). */
export function fechaLimiteEscrituracion(
  tipo: string,
  fechaInicioISO: string,
  fechaTerminoISO?: string,
): string {
  return sumarDiasISO(
    fechaInicioISO,
    plazoEscrituracionDias(tipo, fechaInicioISO, fechaTerminoISO),
  );
}

// ---------------------------------------------------------------------------
// Plazo del contrato (Art. 159 N°4 CT)
// ---------------------------------------------------------------------------

export interface ResultadoValidacion {
  errores: string[];
  advertencias: string[];
}

/**
 * Valida las fechas de un contrato nuevo. `esProfesional` habilita el máximo
 * de 2 años (gerentes, profesionales o técnicos titulados).
 */
export function validarPlazoContrato(params: {
  tipo: string;
  fechaInicioISO: string;
  fechaTerminoISO?: string;
  esProfesional?: boolean;
}): ResultadoValidacion {
  const errores: string[] = [];
  const advertencias: string[] = [];
  const { tipo, fechaInicioISO, fechaTerminoISO } = params;

  if (fechaTerminoISO && tipo !== "indefinido") {
    if (diasEntreISO(fechaInicioISO, fechaTerminoISO) < 0) {
      errores.push("La fecha de término no puede ser anterior a la de inicio.");
    }
  }

  if (tipo === "plazo_fijo") {
    if (!fechaTerminoISO) {
      errores.push(
        "Un contrato a plazo fijo debe indicar su fecha de término (Art. 10 N°6 CT).",
      );
    } else {
      // Último día permitido: un día antes de cumplir 1 (o 2) años desde el inicio.
      const limiteUnAnio = sumarDiasISO(sumarMesesISO(fechaInicioISO, 12), -1);
      const limiteDosAnios = sumarDiasISO(
        sumarMesesISO(fechaInicioISO, 24),
        -1,
      );
      if (diasEntreISO(limiteDosAnios, fechaTerminoISO) > 0) {
        errores.push(
          "Un contrato a plazo fijo no puede durar más de 2 años, ni siquiera para profesionales (Art. 159 N°4 CT).",
        );
      } else if (
        !params.esProfesional &&
        diasEntreISO(limiteUnAnio, fechaTerminoISO) > 0
      ) {
        advertencias.push(
          "El plazo supera 1 año: solo es válido para gerentes o profesionales y técnicos titulados (hasta 2 años, Art. 159 N°4 CT). Para otros cargos se entiende indefinido.",
        );
      }
    }
  }

  if (tipo === "por_faena" && !fechaTerminoISO) {
    advertencias.push(
      "Contrato por obra o faena sin fecha estimada: el término queda ligado a la conclusión de la obra o etapa, que debe describirse con precisión en las funciones o cláusulas.",
    );
  }

  return { errores, advertencias };
}

export type EstadoPlazoFijo =
  | "vigente"
  | "por_vencer"
  | "vencido_continua"
  | "indefinido_por_renovaciones"
  | "presuncion_indefinido";

export interface EvaluacionPlazoFijo {
  estado: EstadoPlazoFijo;
  /** Días que faltan para el término (negativo si ya venció). `undefined` sin fecha de término. */
  diasParaTermino?: number;
  mensaje: string;
}

/**
 * Situación legal de un trabajador con contrato a plazo fijo (Art. 159 N°4
 * CT), a partir de su historial de contratos a plazo con la empresa.
 *
 * `contratosPlazo`: TODOS los contratos a plazo fijo del trabajador con esta
 * empresa (el original y sus renovaciones), con sus fechas.
 */
export function evaluarPlazoFijo(params: {
  hoyISO: string;
  /** Fecha de término del contrato vigente. */
  fechaTerminoISO?: string;
  sigueActivo: boolean;
  contratosPlazo?: { fechaInicioISO: string; fechaTerminoISO?: string }[];
  /** Días de anticipación para avisar el vencimiento. */
  diasAviso?: number;
}): EvaluacionPlazoFijo {
  const diasAviso = params.diasAviso ?? 15;
  const contratos = [...(params.contratosPlazo ?? [])].sort((a, b) =>
    a.fechaInicioISO.localeCompare(b.fechaInicioISO),
  );
  const diasParaTermino = params.fechaTerminoISO
    ? diasEntreISO(params.hoyISO, params.fechaTerminoISO)
    : undefined;

  // Renovación = el contrato siguiente parte a continuación del anterior (sin
  // interrupción). Contratos separados por días sin trabajo son contratos
  // discontinuos, no renovaciones: cuentan para la presunción de más abajo.
  let renovaciones = 0;
  for (let i = 1; i < contratos.length; i++) {
    const finAnterior = contratos[i - 1].fechaTerminoISO;
    if (
      finAnterior &&
      diasEntreISO(finAnterior, contratos[i].fechaInicioISO) <= 1
    )
      renovaciones++;
  }

  // La segunda renovación lo transforma en indefinido.
  if (renovaciones >= 2) {
    return {
      estado: "indefinido_por_renovaciones",
      diasParaTermino,
      mensaje:
        "Tiene una segunda renovación: el contrato ya es indefinido (Art. 159 N°4 CT).",
    };
  }

  // Seguir trabajando después del vencimiento lo transforma en indefinido.
  if (
    diasParaTermino !== undefined &&
    diasParaTermino < 0 &&
    params.sigueActivo
  ) {
    return {
      estado: "vencido_continua",
      diasParaTermino,
      mensaje: `El plazo venció hace ${-diasParaTermino} día${diasParaTermino === -1 ? "" : "s"} y sigue trabajando: el contrato es indefinido (Art. 159 N°4 CT).`,
    };
  }

  // Más de dos contratos a plazo con 12 meses o más de servicios en 15 meses
  // desde la primera contratación → se presume indefinido.
  if (contratos.length > 2) {
    const primera = contratos[0].fechaInicioISO;
    const finVentana = sumarMesesISO(primera, 15);
    let diasServidos = 0;
    for (const c of contratos) {
      const fin =
        c.fechaTerminoISO && c.fechaTerminoISO < finVentana
          ? c.fechaTerminoISO
          : finVentana;
      const dias = diasEntreISO(c.fechaInicioISO, fin) + 1;
      if (dias > 0) diasServidos += dias;
    }
    if (diasServidos >= 365) {
      return {
        estado: "presuncion_indefinido",
        diasParaTermino,
        mensaje:
          "Más de dos contratos a plazo con 12 meses de servicios en 15 meses: se presume indefinido.",
      };
    }
  }

  if (diasParaTermino !== undefined && diasParaTermino <= diasAviso) {
    return {
      estado: "por_vencer",
      diasParaTermino,
      mensaje:
        renovaciones >= 1
          ? `Vence en ${Math.max(0, diasParaTermino)} días y ya fue renovado una vez: una nueva renovación lo convierte en indefinido.`
          : `Vence en ${Math.max(0, diasParaTermino)} días: renuévalo, termínalo con carta de aviso o pasará a indefinido si sigue trabajando.`,
    };
  }

  return { estado: "vigente", diasParaTermino, mensaje: "Plazo fijo vigente." };
}

// ---------------------------------------------------------------------------
// Jornada pactada (Arts. 22, 28, 34 y 40 bis CT · Ley 21.561)
// ---------------------------------------------------------------------------

export type TipoJornadaContrato = "ordinaria" | "parcial" | "exenta";

/** Jornada parcial: no superior a 30 horas semanales (Art. 40 bis CT). */
export const JORNADA_PARCIAL_MAXIMA_HORAS = 30;
/** Jornada ordinaria diaria máxima (Art. 28 inc. 2° CT). */
export const JORNADA_DIARIA_MAXIMA_HORAS = 10;
/** Colación mínima (Art. 34 CT). */
export const COLACION_MINIMA_MINUTOS = 30;

/**
 * Horas de trabajo efectivo por día a partir de un horario "08:00 a 17:30"
 * (acepta "a", "-", "–" o "hasta") menos la colación. `null` si no se puede leer.
 */
export function horasDiariasDesdeHorario(
  horario: string,
  colacionMinutos: number,
): number | null {
  const m =
    /(\d{1,2})[:.h](\d{2})\s*(?:a|-|–|—|hasta)\s*(\d{1,2})[:.h](\d{2})/i.exec(
      horario || "",
    );
  if (!m) return null;
  const ini = Number(m[1]) * 60 + Number(m[2]);
  let fin = Number(m[3]) * 60 + Number(m[4]);
  if (fin <= ini) fin += 24 * 60; // turno que cruza medianoche
  const efectivo = fin - ini - Math.max(0, colacionMinutos || 0);
  return efectivo > 0 ? Math.round((efectivo / 60) * 100) / 100 : null;
}

/**
 * Horario de referencia que cumple la jornada pactada: entra 08:00 y suma
 * horas diarias + colación. Sirve de sugerencia en el formulario.
 */
export function horarioSugerido(
  horasSemanales: number,
  dias: number,
  colacionMinutos: number,
): string {
  if (!horasSemanales || !dias) return "";
  const minutosDia =
    Math.round((horasSemanales / dias) * 60) +
    Math.max(0, colacionMinutos || 0);
  const fin = 8 * 60 + minutosDia;
  const hh = String(Math.floor(fin / 60) % 24).padStart(2, "0");
  const mm = String(fin % 60).padStart(2, "0");
  return `08:00 a ${hh}:${mm}`;
}

export function validarJornadaPactada(params: {
  tipo: TipoJornadaContrato;
  horasSemanales?: number;
  /** 5 o 6 días; ausente en turnos (Art. 38). */
  dias?: number;
  horario?: string;
  colacionMinutos?: number;
  fechaInicioISO: string;
}): ResultadoValidacion {
  const errores: string[] = [];
  const advertencias: string[] = [];
  if (params.tipo === "exenta") return { errores, advertencias };

  const maxima = resolverJornadaSemanalMaxima(params.fechaInicioISO);
  const horas = params.horasSemanales ?? 0;
  if (!horas || horas <= 0) {
    errores.push(
      "Indica las horas semanales de la jornada pactada (Art. 10 N°5 CT).",
    );
    return { errores, advertencias };
  }
  if (params.tipo === "ordinaria" && horas > maxima) {
    errores.push(
      `La jornada ordinaria no puede superar ${maxima} horas semanales a esa fecha (Ley 21.561).`,
    );
  }
  if (params.tipo === "parcial" && horas > JORNADA_PARCIAL_MAXIMA_HORAS) {
    errores.push(
      `Una jornada parcial no puede superar ${JORNADA_PARCIAL_MAXIMA_HORAS} horas semanales (Art. 40 bis CT).`,
    );
  }
  if (
    params.dias !== undefined &&
    params.tipo === "ordinaria" &&
    (params.dias < 5 || params.dias > 6)
  ) {
    errores.push(
      "La jornada ordinaria se distribuye en no menos de 5 ni más de 6 días (Art. 28 CT).",
    );
  }

  const colacion = params.colacionMinutos ?? 0;
  if (colacion < COLACION_MINIMA_MINUTOS) {
    errores.push(
      `La colación debe ser de al menos ${COLACION_MINIMA_MINUTOS} minutos (Art. 34 CT).`,
    );
  }

  if (params.horario && params.dias) {
    const diarias = horasDiariasDesdeHorario(params.horario, colacion);
    if (diarias === null) {
      advertencias.push(
        'No se pudo leer el horario. Escríbelo como "08:00 a 17:00".',
      );
    } else {
      if (diarias > JORNADA_DIARIA_MAXIMA_HORAS) {
        errores.push(
          `El horario da ${diarias.toLocaleString("es-CL")} h diarias: la jornada ordinaria no puede pasar de ${JORNADA_DIARIA_MAXIMA_HORAS} h por día (Art. 28 CT).`,
        );
      }
      const semanales = Math.round(diarias * params.dias * 100) / 100;
      if (Math.abs(semanales - horas) > 0.5) {
        advertencias.push(
          `El horario suma ${semanales.toLocaleString("es-CL")} h a la semana y la jornada pactada es de ${horas} h. Ajusta el horario o la jornada para que coincidan.`,
        );
      }
    }
  } else if (!params.horario) {
    errores.push("Indica el horario de trabajo (Art. 10 N°5 CT).");
  }

  return { errores, advertencias };
}
