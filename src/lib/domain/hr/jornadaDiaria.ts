/**
 * OBRAPRO CHILE — Jornada diaria desde los marcajes (funciones puras)
 *
 * ── Por qué existe (2026-10-08, RRHH etapa 1) ──────────────────────────────
 * El resumen diario de asistencia (`resumen_jornada`, que alimenta las horas
 * extra de la liquidación) se calculaba en TRES lugares con la misma copia:
 * `api/asistencia/marcar`, `api/portal/asistencia` y `AsistenciaRepository`.
 * Las tres usaban `HORAS_JORNADA_DIARIA` = 42 / 5 = 8,4 h para todos,
 * aunque el propio comentario de esa constante advertía que en obra la
 * semana habitual es de 6 días (7 h/día). Resultado: a un trabajador de
 * lunes a sábado se le pagaban como ordinarias 1,4 h diarias que eran
 * extraordinarias (Art. 30 CT), y la jornada no seguía el calendario de la
 * Ley 21.561 ni la jornada parcial pactada.
 *
 * Además, el portal del trabajador aceptaba la hora que mandaba el teléfono
 * ("modo sin conexión") con hasta 24 horas de antigüedad y sin rechazar
 * horas futuras ni anteriores al último marcaje.
 */
import { resolverJornadaSemanalMaxima } from "./previredIndicadores";
import { esFeriadoChile } from "@/lib/domain/programacion/calendarioChile";

export interface DatosJornadaTrabajador {
  /** Régimen de la ficha o del contrato. "exenta" = Art. 22 inc. 2°, sin horas extra. */
  jornada?: string;
  /** Horas semanales pactadas en el contrato (jornada parcial, por ejemplo). */
  horasSemanalesPactadas?: number;
  distribucionDias?: number;
  distribucionJornada?: string;
}

function diasDistribucion(t: DatosJornadaTrabajador): 5 | 6 {
  if (t.distribucionDias === 5 || t.distribucionDias === 6) return t.distribucionDias;
  return t.distribucionJornada === "lunes_a_viernes" ? 5 : 6;
}

/**
 * Horas ordinarias de un día hábil de la distribución del trabajador, sin
 * mirar qué día de la semana es: semana / días pactados. `null` para jornada
 * exenta. Sirve de referencia para precargar formularios; para separar
 * ordinarias de extra en una fecha concreta usar `horasOrdinariasDelDia`.
 *
 * Semana = la pactada, con tope en el máximo legal de esa fecha. Días = los
 * pactados; sin dato se asume 6 (lo habitual en obra y lo más protector:
 * el umbral diario más bajo).
 */
export function horasOrdinariasDeReferencia(t: DatosJornadaTrabajador, fechaISO: string): number | null {
  if (t.jornada === "exenta") return null;
  const maxima = resolverJornadaSemanalMaxima(`${fechaISO}T12:00:00Z`);
  const pactadas = t.horasSemanalesPactadas;
  const semana = typeof pactadas === "number" && pactadas > 0 ? Math.min(pactadas, maxima) : maxima;
  return Math.round((semana / diasDistribucion(t)) * 100) / 100;
}

/**
 * Horas ordinarias de un día para el trabajador, a la fecha indicada.
 * `null` para jornada exenta (no hay límite ni horas extra).
 *
 * Los días fuera de la distribución pactada no tienen jornada ordinaria
 * (2026-12-30): domingo, sábado en distribución de 5 días y feriados
 * nacionales devuelven 0, así todo lo trabajado ese día queda como horas
 * extra (Art. 30 y 32 CT). Antes devolvía semana/días para cualquier fecha:
 * un trabajador de lunes a viernes que trabajaba el sábado de 08:00 a 14:00
 * quedaba con 6 h ordinarias y 0 extra.
 *
 * Excepción: distribución "turnos" (sistemas excepcionales, Art. 38 CT),
 * donde el descanso puede caer cualquier día; ahí se mantiene el umbral
 * de referencia todos los días. Los feriados salen de la tabla nacional
 * 2026-2027 (`esFeriadoChile`); fuera de esos años solo se miran sábado
 * y domingo.
 */
export function horasOrdinariasDelDia(t: DatosJornadaTrabajador, fechaISO: string): number | null {
  const referencia = horasOrdinariasDeReferencia(t, fechaISO);
  if (referencia === null) return null;
  if (t.distribucionJornada === "turnos") return referencia;
  const diaSemana = new Date(`${fechaISO}T12:00:00Z`).getUTCDay();
  if (diaSemana === 0) return 0;
  if (diaSemana === 6 && diasDistribucion(t) === 5) return 0;
  if (esFeriadoChile(fechaISO)) return 0;
  return referencia;
}

/** Tope de horas extraordinarias por día (Art. 31 CT). */
export const TOPE_HORAS_EXTRA_DIARIAS = 2;
/** Colación mínima (Art. 34 CT). */
export const COLACION_MINIMA_MINUTOS = 30;

export interface MarcajeParaResumen {
  tipo: string;
  timestamp: number;
  dentroGeocerca?: boolean | null;
  metodo?: string;
}

export interface ResumenDia {
  entrada: number | null;
  salida: number | null;
  inicioColacion: number | null;
  finColacion: number | null;
  minutosColacion: number;
  horasOrdinarias: number;
  horasExtra: number;
  estadoJornada: "ausente" | "parcial" | "completa";
  anomalias: string[];
}

const r2 = (n: number) => Math.round(n * 100) / 100;

/**
 * Resume los marcajes válidos de un día. `horasOrdinariasDia` viene de
 * `horasOrdinariasDelDia` (`null` = jornada exenta: todo es ordinario).
 */
export function resumirJornadaDia(marcajes: MarcajeParaResumen[], horasOrdinariasDia: number | null): ResumenDia {
  const orden = [...marcajes].sort((a, b) => a.timestamp - b.timestamp);
  const primero = (tipo: string) => orden.find((m) => m.tipo === tipo)?.timestamp ?? null;
  const entrada = primero("entrada");
  const salidas = orden.filter((m) => m.tipo === "salida");
  const salida = salidas.length > 0 ? salidas[salidas.length - 1].timestamp : null;
  const inicioColacion = primero("inicio_colacion");
  const finColacion = primero("fin_colacion");

  const anomalias: string[] = [];
  if (orden.some((m) => m.dentroGeocerca === false)) anomalias.push("fuera_geocerca");
  if (orden.filter((m) => m.tipo === "entrada").length > 1) anomalias.push("marcaje_doble");
  if (orden.some((m) => m.metodo === "portal_offline")) anomalias.push("marcaje_sin_conexion");

  let minutosColacion = 0;
  if (inicioColacion !== null && finColacion !== null && finColacion > inicioColacion) {
    minutosColacion = Math.round((finColacion - inicioColacion) / 60_000);
  }

  let horasOrdinarias = 0;
  let horasExtra = 0;
  if (entrada !== null && salida !== null) {
    if (salida <= entrada) {
      anomalias.push("salida_antes_de_entrada");
    } else {
      const totales = Math.max(0, (salida - entrada) / 3_600_000 - minutosColacion / 60);
      if (horasOrdinariasDia === null) {
        horasOrdinarias = totales;
      } else {
        horasOrdinarias = Math.min(totales, horasOrdinariasDia);
        horasExtra = Math.max(0, totales - horasOrdinariasDia);
        if (horasExtra > TOPE_HORAS_EXTRA_DIARIAS) anomalias.push("excede_tope_horas_extra");
      }
      // Jornada dividida sin colación registrada, o con menos de 30 min.
      if (totales > 6 && minutosColacion < COLACION_MINIMA_MINUTOS) anomalias.push("colacion_insuficiente");
    }
  }

  return {
    entrada,
    salida,
    inicioColacion,
    finColacion,
    minutosColacion,
    horasOrdinarias: r2(horasOrdinarias),
    horasExtra: r2(horasExtra),
    estadoJornada: entrada === null ? "ausente" : salida === null ? "parcial" : "completa",
    anomalias,
  };
}

// ---------------------------------------------------------------------------
// Hora de un marcaje hecho sin conexión
// ---------------------------------------------------------------------------

/** Antigüedad máxima de un marcaje guardado sin conexión: una jornada. */
export const MAX_ANTIGUEDAD_OFFLINE_MS = 12 * 3_600_000;
/** Desfase tolerado del reloj del teléfono hacia adelante. */
export const MAX_ADELANTO_RELOJ_MS = 2 * 60_000;

export type HoraMarcaje =
  | { ok: true; timestampMs: number; offline: boolean }
  | { ok: false; error: string };

/**
 * Decide la hora con que queda un marcaje del portal. En línea manda el
 * reloj del servidor. Sin conexión se acepta la hora guardada en el
 * teléfono solo si: no está en el futuro, tiene menos de 12 horas y no es
 * anterior al último marcaje del trabajador (la cadena es cronológica).
 * El marcaje queda marcado "sin conexión" para revisión de RRHH.
 */
export function resolverHoraMarcaje(params: {
  ahoraMs: number;
  timestampOfflineMs?: number | null;
  ultimoMarcajeMs?: number | null;
}): HoraMarcaje {
  const { ahoraMs, timestampOfflineMs, ultimoMarcajeMs } = params;
  if (timestampOfflineMs === undefined || timestampOfflineMs === null) {
    return { ok: true, timestampMs: ahoraMs, offline: false };
  }
  if (!Number.isFinite(timestampOfflineMs)) {
    return { ok: false, error: "La hora del marcaje sin conexión no es válida." };
  }
  if (timestampOfflineMs > ahoraMs + MAX_ADELANTO_RELOJ_MS) {
    return { ok: false, error: "La hora del teléfono está adelantada. Corrige la fecha y hora del equipo y vuelve a marcar." };
  }
  if (ahoraMs - timestampOfflineMs > MAX_ANTIGUEDAD_OFFLINE_MS) {
    return { ok: false, error: "El marcaje sin conexión tiene más de 12 horas. Pide a RRHH que lo registre como corrección." };
  }
  if (ultimoMarcajeMs && timestampOfflineMs < ultimoMarcajeMs) {
    return { ok: false, error: "La hora del marcaje es anterior a tu último marcaje registrado." };
  }
  return { ok: true, timestampMs: Math.min(timestampOfflineMs, ahoraMs), offline: true };
}
