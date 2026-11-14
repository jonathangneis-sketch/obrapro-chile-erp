/**
 * OBRAPRO CHILE — DOMINIO PERMISOS · Lógica de plazos y estados
 *
 * Cómputo de plazos, alertas de vencimiento y transiciones de estado.
 * LÓGICA PURA — sin efectos secundarios, sin llamadas a Firebase.
 *
 * Normativa:
 *  - Ley 21.718 — modifica el Art. 118 LGUC. Los plazos de pronunciamiento de
 *    la DOM son en DÍAS CORRIDOS (Art. 190 LGUC; Circular DDU 525 del MINVU).
 *  - El silencio administrativo es NEGATIVO y hay que hacerlo valer (Art. 118).
 *  - Los cómputos en días hábiles de este archivo se conservan para plazos que
 *    la ley sí define como hábiles (reclamos ante la SEREMI, publicación mensual).
 *
 * REGLA: Esta función es la única fuente de cómputo de plazos DOM en ObraPro.
 * Ningún componente calcula plazos directamente.
 */

import {
  LEY_21718_PLAZOS_DIAS,
  FERIADOS_FIJOS_CHILE,
  ESTADOS_TERMINALES_DOM,
  type TipoPermisoDOM,
  type EstadoTramiteDOM,
  type PlazoDOMKey,
} from "@/lib/kernel/normativa/ley-21718";
import type {
  ExpedienteDOM,
  AlertaVencimientoDOM,
  ObservacionDOM,
  DocumentoExpediente,
} from "./tipos";
import { PermisosError } from "./tipos";

// ---------------------------------------------------------------------------
// CÓMPUTO DE DÍAS HÁBILES
// ---------------------------------------------------------------------------

/**
 * Parsea una cadena "YYYY-MM-DD" como medianoche LOCAL (no UTC).
 * Evita el off-by-one de `new Date("YYYY-MM-DD")` en zonas UTC-N.
 */
export function parsearFechaLocal(fechaISO: string): Date {
  // `slice(0, 10)`: tolera fechas guardadas como ISO completo (expedientes
  // anteriores guardaban `toISOString()`).
  const [y, m, d] = fechaISO.slice(0, 10).split("-").map(Number);
  return new Date(y, m - 1, d, 12, 0, 0); // mediodía local → sin riesgo de cambio de día
}

/**
 * ¿Es una fecha calendario real en formato YYYY-MM-DD (o ISO completo)?
 * Rechaza vacío, texto libre y fechas imposibles como 2026-02-30: sin esto el
 * plazo legal se calculaba sobre una fecha inválida y salía «NaN-NaN-NaN».
 */
export function esFechaISOValida(fechaISO: string | null | undefined): fechaISO is string {
  if (!fechaISO) return false;
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(fechaISO);
  if (!m) return false;
  const [y, mes, d] = [Number(m[1]), Number(m[2]), Number(m[3])];
  const fecha = new Date(y, mes - 1, d, 12, 0, 0);
  return fecha.getFullYear() === y && fecha.getMonth() === mes - 1 && fecha.getDate() === d;
}

/** Verifica si una fecha es feriado fijo chileno (formato "MM-DD"). */
function esFeriadoFijo(fecha: Date): boolean {
  const mes = String(fecha.getMonth() + 1).padStart(2, "0");
  const dia = String(fecha.getDate()).padStart(2, "0");
  return FERIADOS_FIJOS_CHILE.includes(`${mes}-${dia}`);
}

/** Verifica si una fecha es sábado o domingo. */
function esFinDeSemana(fecha: Date): boolean {
  const dia = fecha.getDay();
  return dia === 0 || dia === 6;
}

/**
 * Calcula el Domingo de Pascua para un año dado (algoritmo de Meeus/Jones/Butcher).
 * Necesario para derivar Viernes Santo y Sábado de Gloria (feriados móviles Chile).
 */
function calcularPascua(año: number): Date {
  const a = año % 19;
  const b = Math.floor(año / 100);
  const c = año % 100;
  const d = Math.floor(b / 4);
  const e = b % 4;
  const f = Math.floor((b + 8) / 25);
  const g = Math.floor((b - f + 1) / 3);
  const h = (19 * a + b - d - g + 15) % 30;
  const i = Math.floor(c / 4);
  const k = c % 4;
  const l = (32 + 2 * e + 2 * i - h - k) % 7;
  const m = Math.floor((a + 11 * h + 22 * l) / 451);
  const mes = Math.floor((h + l - 7 * m + 114) / 31) - 1;
  const dia = ((h + l - 7 * m + 114) % 31) + 1;
  return new Date(año, mes, dia);
}

/**
 * Devuelve los feriados móviles de Chile para un año dado:
 * Viernes Santo, Sábado de Gloria.
 */
function feriadosMovilesChile(año: number): Date[] {
  const pascua = calcularPascua(año);
  const viernesSanto = new Date(pascua);
  viernesSanto.setDate(pascua.getDate() - 2);
  const sabadoGloria = new Date(pascua);
  sabadoGloria.setDate(pascua.getDate() - 1);
  return [viernesSanto, sabadoGloria];
}

/** Verifica si una fecha es feriado (fijo o móvil). */
function esFeriado(fecha: Date): boolean {
  if (esFeriadoFijo(fecha)) return true;
  const moviles = feriadosMovilesChile(fecha.getFullYear());
  return moviles.some(
    (f) =>
      f.getFullYear() === fecha.getFullYear() &&
      f.getMonth() === fecha.getMonth() &&
      f.getDate() === fecha.getDate(),
  );
}

/** Verifica si una fecha es día hábil (lunes a viernes, no feriado). */
export function esDiaHabil(fecha: Date): boolean {
  return !esFinDeSemana(fecha) && !esFeriado(fecha);
}

/**
 * Agrega N días hábiles a una fecha de inicio.
 * El día de inicio NO cuenta — es el día en que se ingresa el trámite.
 *
 * @param fechaInicio - Fecha de inicio del cómputo (ej: fecha de ingreso a DOM).
 * @param diasHabiles - Número de días hábiles a agregar.
 * @returns Fecha resultante (último día hábil del plazo).
 */
export function agregarDiasHabiles(
  fechaInicio: Date,
  diasHabiles: number,
): Date {
  let contados = 0;
  const fecha = new Date(fechaInicio);
  while (contados < diasHabiles) {
    fecha.setDate(fecha.getDate() + 1);
    if (esDiaHabil(fecha)) contados++;
  }
  return fecha;
}

/**
 * Cuenta los días hábiles entre dos fechas (exclusivo del inicio, inclusivo del fin).
 */
export function contarDiasHabiles(desde: Date, hasta: Date): number {
  let contados = 0;
  const cursor = new Date(desde);
  cursor.setDate(cursor.getDate() + 1);
  while (cursor <= hasta) {
    if (esDiaHabil(cursor)) contados++;
    cursor.setDate(cursor.getDate() + 1);
  }
  return contados;
}

// ---------------------------------------------------------------------------
// CÁLCULO DE FECHA DE VENCIMIENTO
// ---------------------------------------------------------------------------

/**
 * Determina la clave de plazo correspondiente a un tipo de permiso.
 */
const PLAZO_POR_TIPO: Record<TipoPermisoDOM, PlazoDOMKey> = {
  PERMISO_EDIFICACION: "PERMISO_EDIFICACION",
  PERMISO_EDIFICACION_RI: "PERMISO_EDIFICACION_RI",
  RECEPCION_FINAL: "RECEPCION_FINAL",
  RECEPCION_PARCIAL: "RECEPCION_PARCIAL",
  PERMISO_DEMOLICION: "PERMISO_DEMOLICION",
  CERTIFICADO_INFORMACIONES_PREVIAS: "CERTIFICADO_INFORMACIONES_PREVIAS",
  ANTEPROYECTO: "ANTEPROYECTO", // 15 días (OGUC 1.4.10); la regla de 60 días no aplica
};

/** Plazo legal de pronunciamiento, en días corridos, para un tipo de trámite. */
export function plazoLegalDias(tipoPermiso: TipoPermisoDOM): number {
  return LEY_21718_PLAZOS_DIAS[PLAZO_POR_TIPO[tipoPermiso]];
}

/**
 * Suma N días corridos a una fecha. El día de inicio NO cuenta (se computa
 * desde el día siguiente a la presentación).
 */
export function agregarDiasCorridos(fechaInicio: Date, dias: number): Date {
  const fecha = new Date(fechaInicio);
  fecha.setDate(fecha.getDate() + dias);
  return fecha;
}

/**
 * Días corridos entre dos fechas (negativo si `hasta` es anterior). Usa fechas
 * a mediodía local, así que el cambio de horario no desplaza el resultado.
 */
export function contarDiasCorridos(desde: Date, hasta: Date): number {
  const a = new Date(desde.getFullYear(), desde.getMonth(), desde.getDate(), 12);
  const b = new Date(hasta.getFullYear(), hasta.getMonth(), hasta.getDate(), 12);
  return Math.round((b.getTime() - a.getTime()) / 86400000);
}

/**
 * Calcula la fecha de vencimiento legal (YYYY-MM-DD) a partir de la fecha
 * de ingreso y el tipo de permiso, usando los plazos de la Ley 21.718 en días
 * corridos (Art. 190 LGUC).
 *
 * @returns YYYY-MM-DD de la fecha de vencimiento.
 */
export function calcularFechaVencimiento(
  fechaIngreso: string,
  tipoPermiso: TipoPermisoDOM,
): string {
  const inicio = parsearFechaLocal(fechaIngreso);
  const vencimiento = agregarDiasCorridos(inicio, plazoLegalDias(tipoPermiso));
  // Formatear como YYYY-MM-DD local (no UTC)
  const y = vencimiento.getFullYear();
  const m = String(vencimiento.getMonth() + 1).padStart(2, "0");
  const d = String(vencimiento.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

// ---------------------------------------------------------------------------
// ALERTA DE VENCIMIENTO
// ---------------------------------------------------------------------------

/**
 * Genera la alerta de vencimiento del expediente según su estado actual y fecha límite.
 * Umbrales (días corridos):
 *   - ≤ 5 días:         PROXIMO (amarillo)
 *   - vencido:          VENCIDO (rojo)
 *   - > 5 días:         OK (verde)
 */
export function calcularAlertaVencimiento(
  expediente: Pick<ExpedienteDOM, "estado" | "fechaVencimientoLegal">,
): AlertaVencimientoDOM {
  if (!expediente.fechaVencimientoLegal) {
    return {
      severidad: "SIN_FECHA",
      diasRestantes: null,
      mensaje: "Sin fecha de vencimiento asignada.",
    };
  }
  if (ESTADOS_TERMINALES_DOM.has(expediente.estado)) {
    return {
      severidad: "OK",
      diasRestantes: null,
      mensaje: `Trámite ${expediente.estado.toLowerCase()}.`,
    };
  }

  const hoy = new Date();
  hoy.setHours(12, 0, 0, 0); // mediodía local para comparación consistente
  const vencimiento = parsearFechaLocal(expediente.fechaVencimientoLegal);

  if (hoy > vencimiento) {
    const diasVencidos = contarDiasCorridos(vencimiento, hoy);
    return {
      severidad: "VENCIDO",
      diasRestantes: -diasVencidos,
      mensaje: `Plazo vencido hace ${diasVencidos} día${diasVencidos !== 1 ? "s" : ""}. Puede hacer valer el silencio administrativo negativo por escrito (Art. 118 LGUC); no opera solo por el transcurso del plazo.`,
    };
  }

  const diasRestantes = contarDiasCorridos(hoy, vencimiento);
  if (diasRestantes <= 5) {
    return {
      severidad: "PROXIMO",
      diasRestantes,
      mensaje: `Vencimiento en ${diasRestantes} día${diasRestantes !== 1 ? "s" : ""}.`,
    };
  }

  return {
    severidad: "OK",
    diasRestantes,
    mensaje: `${diasRestantes} días corridos restantes.`,
  };
}

// ---------------------------------------------------------------------------
// MÁQUINA DE ESTADOS
// ---------------------------------------------------------------------------

/**
 * Transiciones válidas del estado del trámite DOM.
 * La DOM puede ir hacia atrás (ej: de INGRESADO a OBSERVADO); el solicitante
 * responde observaciones y vuelve a EN_REVISION.
 */
const TRANSICIONES_VALIDAS: Record<
  EstadoTramiteDOM,
  readonly EstadoTramiteDOM[]
> = {
  EN_PREPARACION: ["INGRESADO", "DESISTIDO"],
  INGRESADO: ["EN_REVISION", "DESISTIDO"],
  EN_REVISION: ["OBSERVADO", "APROBADO", "RECHAZADO"],
  OBSERVADO: ["RESPONDIDO", "DESISTIDO"],
  RESPONDIDO: ["EN_REVISION"],
  APROBADO: [],
  RECHAZADO: [],
  DESISTIDO: [],
};

/**
 * Valida y aplica una transición de estado al expediente.
 * Lanza `PermisosError` si la transición no es válida.
 *
 * @returns Nuevo estado validado.
 */
export function transicionarEstado(
  estadoActual: EstadoTramiteDOM,
  estadoNuevo: EstadoTramiteDOM,
): EstadoTramiteDOM {
  if (ESTADOS_TERMINALES_DOM.has(estadoActual)) {
    throw new PermisosError(
      "ESTADO_TERMINAL",
      "estado",
      `El expediente está en estado terminal "${estadoActual}" y no puede transicionar.`,
    );
  }
  const validos = TRANSICIONES_VALIDAS[estadoActual];
  if (!validos.includes(estadoNuevo)) {
    throw new PermisosError(
      "TRANSICION_INVALIDA",
      "estado",
      `Transición inválida: "${estadoActual}" → "${estadoNuevo}". Válidas: ${validos.join(", ")}.`,
    );
  }
  return estadoNuevo;
}

// ---------------------------------------------------------------------------
// PORCENTAJE DE COMPLETITUD DEL EXPEDIENTE
// ---------------------------------------------------------------------------

/**
 * Calcula el porcentaje de documentos listos/entregados sobre el total.
 * Útil para la barra de progreso del expediente en la UI.
 */
export function calcularCompletitudExpediente(
  documentos: DocumentoExpediente[],
): number {
  if (documentos.length === 0) return 0;
  const listos = documentos.filter(
    (d) =>
      d.estado === "LISTO" ||
      d.estado === "ENTREGADO" ||
      d.estado === "CORREGIDO",
  ).length;
  return Math.round((listos / documentos.length) * 100);
}

/**
 * Verifica si el expediente está listo para ingresar a DOM:
 * todos los documentos requeridos en estado LISTO o ENTREGADO.
 */
export function expedienteListo(documentos: DocumentoExpediente[]): boolean {
  return documentos.every(
    (d) =>
      d.estado === "LISTO" ||
      d.estado === "ENTREGADO" ||
      d.estado === "CORREGIDO",
  );
}

// ---------------------------------------------------------------------------
// HELPERS DE OBSERVACIONES
// ---------------------------------------------------------------------------

/**
 * Verifica si existen observaciones abiertas (no cerradas) en el expediente.
 */
export function tieneObservacionesAbiertas(
  observaciones: ObservacionDOM[],
): boolean {
  return observaciones.some((o) => !o.cerrada);
}
