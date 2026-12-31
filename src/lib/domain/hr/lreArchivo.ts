/**
 * OBRAPRO CHILE — Libro de Remuneraciones Electrónico (LRE), formato de
 * carga de la Dirección del Trabajo
 *
 * ── Por qué existe (auditoría 2026-08-21) ───────────────────────────────
 * El LRE real que la aplicación genera (`ExportService.generateLREFile`,
 * conectado desde `EnterpriseExportWidget.tsx`) usaba un CSV con nombres de
 * columna inventados por el proyecto ("TOTAL_IMPONIBLE", "DESCUENTO_AFP"…),
 * sin relación con el formato oficial de carga que exige la Dirección del
 * Trabajo. Un archivo así NO es cargable en el sistema de la DT.
 *
 * ── Fuente y HONESTIDAD sobre el nivel de verificación ──────────────────
 * Fuente: instructivo oficial de la DT, "Instrucciones de Carga LRE":
 * https://static-content.api.dirtrab.cl/dt-docs/lre/lre_instrucciones_de_carga.pdf
 * Extraído automáticamente (lectura de PDF por IA) el 2026-08-21.
 *
 * Lo que el instructivo SÍ deja claro y este módulo usa con confianza:
 *   - Nombre de archivo: `rutempleador_aaaamm` (.csv/.txt).
 *   - Delimitador: punto y coma (;). Codificación: ANSI (Latin-1) — ver
 *     `codificarLatin1` para el único punto donde esto se aplica de verdad
 *     (la codificación de bytes ocurre al armar el Blob de descarga, en
 *     `EnterpriseExportWidget.tsx`, no acá).
 *   - Fechas en dd/mm/aaaa.
 *   - Cada fila = un trabajador para un período (no un desglose diario).
 *   - Los "códigos de concepto" de cada campo (1101 RUT, 2101 Sueldo Base,
 *     3141 AFP, etc. — Tablas de Categoría 1 a 5 del instructivo) y, en
 *     particular, la Tabla N°1 de causales de término (159 N°1→3, N°2→4,
 *     N°3→5, N°4→6, N°5→7, N°6→8), que sí se citan literalmente.
 *
 * Lo que el instructivo NO deja explícito y por lo tanto este módulo NO
 * inventa (gaps declarados, no falsa certeza):
 *   - El ORDEN EXACTO de columnas del archivo real (el instructivo describe
 *     los códigos por categoría, sin imprimir la secuencia completa de
 *     columnas de la plantilla). Este módulo elige un orden razonable
 *     (identificación → haberes → descuentos → aportes empleador → totales)
 *     y lo deja documentado — antes de una carga real, cotejar contra la
 *     plantilla Excel/CSV oficial que la DT publica en su plataforma.
 *   - El texto EXACTO de cada encabezado de columna (el instructivo pide
 *     "nombre de columna" sin imprimir un ejemplo literal). Se usa
 *     `"<código>_<nombreCorto>"` (ej. `"1101_RUT"`) para que el archivo sea
 *     legible y trazable al código oficial sin adivinar un texto que no se
 *     pudo confirmar.
 *   - Los códigos específicos de causal para Art. 160 y Art. 161 (el
 *     instructivo los ubica en un rango "11-20, 24-29" sin la tabla 1-a-1
 *     por numeral que sí existe para el Art. 159). Se deja SIN código DT
 *     para esas causales — mejor vacío que un código adivinado que puede
 *     ser el equivocado en un trámite legal.
 *
 * Conclusión honesta: este es un acercamiento SUSTANCIAL al formato oficial
 * (códigos de concepto reales, causal de término con su código verificado
 * para Art. 159, delimitador/fechas/nombre de archivo correctos) pero NO
 * una implementación certificada byte-a-byte contra la plantilla de carga —
 * ver el reporte de la tarea para el detalle de qué quedó verificado y qué
 * no.
 */

import { neutralizarFormula, sinSeparadores } from "@/lib/export/celdaSegura";
import { CAUSAL_FINIQUITO_LABELS } from "./finiquitoCalculos";
import { totalLeyesSocialesNormalizado } from "./costoEmpleador";
import type { LiquidacionSueldo } from "./remuneracionesTypes";
import type { Finiquito } from "@/types/rrhh";

/**
 * Código DT de causal de término (columna 1104, Tabla N°1 del instructivo)
 * para las causales del Art. 159 — la única sección donde el instructivo
 * cita el mapeo 1-a-1 numeral por numeral. "159_5" (fin de obra/faena) usa
 * el código 7, igual que las demás — antes de este módulo el LRE no tenía
 * NINGUNA columna de causal, así que ningún finiquito quedaba declarado.
 */
export const CODIGO_DT_CAUSAL_TERMINO: Partial<Record<Finiquito["causal"], string>> = {
  "159_1": "3",
  "159_2": "4",
  "159_4": "6",
  "159_5": "7",
  // "160" y "161" NO tienen código 1-a-1 confirmado en el instructivo
  // (queda en un rango sin desglosar por numeral) — se omiten a propósito.
};

/** Resuelve el código DT de causal de término, o `undefined` si no está en la tabla verificada (ver `CODIGO_DT_CAUSAL_TERMINO`). */
export function resolverCodigoCausalDT(causal: Finiquito["causal"] | undefined): string | undefined {
  if (!causal) return undefined;
  return CODIGO_DT_CAUSAL_TERMINO[causal];
}

/** Nombre de archivo oficial LRE: `rutempleador_aaaamm` (sin extensión). */
export function nombreArchivoLRE(rutEmpleadorLimpio: string, periodo: string): string {
  const aaaamm = /^(\d{4})-(\d{2})$/.exec(periodo || "");
  const sufijo = aaaamm ? `${aaaamm[1]}${aaaamm[2]}` : (periodo || "").replace(/[^0-9]/g, "");
  return `${rutEmpleadorLimpio}_${sufijo}`;
}

/** dd/mm/aaaa a partir de un Timestamp-like o una fecha ISO — formato de fecha exigido por el instructivo. */
/** Fecha de calendario sin hora: "2024-01-15". */
const SOLO_FECHA = /^(\d{4})-(\d{2})-(\d{2})$/;

export function formatearFechaDT(fecha: { toDate: () => Date } | string | undefined | null): string {
  if (!fecha) return "";

  // Una fecha de calendario se formatea leyendo sus dígitos, sin pasar por
  // `Date`.
  //
  // Antes todo iba por `new Date(fecha)`, y ahí `"2024-01-15"` se interpreta
  // como MEDIANOCHE UTC (lo exige la especificación para el formato de solo
  // fecha). Al leerla después con `getDate()` —que devuelve el día en la zona
  // LOCAL— en Chile (UTC−3/−4) esa medianoche cae a las 21:00 del día
  // anterior, y el LRE salía con TODAS las fechas de contrato corridas un día.
  //
  // El bug era invisible desde un servidor en UTC y solo aparecía en la
  // máquina del usuario, que es donde se genera el archivo que va a la DT.
  const soloFecha = typeof fecha === "string" ? SOLO_FECHA.exec(fecha) : null;
  if (soloFecha) {
    const [, anio, mes, dia] = soloFecha;
    return `${dia}/${mes}/${anio}`;
  }

  // Un Timestamp de Firestore (o una fecha con hora) sí representa un instante:
  // ahí los getters locales son los correctos, porque la fecha se guardó desde
  // la zona horaria de quien la registró.
  const d = typeof fecha === "string" ? new Date(fecha) : fecha.toDate();
  if (Number.isNaN(d.getTime())) return "";
  const dd = String(d.getDate()).padStart(2, "0");
  const mm = String(d.getMonth() + 1).padStart(2, "0");
  return `${dd}/${mm}/${d.getFullYear()}`;
}

/**
 * Encabezado del archivo LRE — cada columna rotulada `"<código>_<nombre>"`
 * cuando el instructivo cita un código de concepto verificable, o un nombre
 * descriptivo simple cuando es un dato adicional del sistema sin código DT
 * propio (ej. nombre del trabajador, RUT de obra). Ver el encabezado del
 * archivo para las salvedades de orden/rotulado no confirmadas.
 */
export const ENCABEZADO_LRE = [
  "1101_RUT",
  "DV",
  "Nombre_Trabajador",
  "1102_Fecha_Inicio_Contrato",
  "1103_Fecha_Termino_Contrato",
  "1104_Causal_Termino",
  "Causal_Termino_Literal",
  "Tipo_Contrato",
  "1115_Dias_Trabajados_Mes",
  "1141_AFP",
  "1143_Fondo_Salud",
  "1152_Administradora_Seg_Accidentes",
  "2101_Sueldo_Base",
  "2102_Horas_Extra",
  "2106_Gratificacion_Mensual",
  "2301_Colacion",
  "2302_Movilizacion",
  "2303_Viaticos",
  "5210_Total_Haberes_Imponibles_Tributables",
  "5201_Total_Haberes",
  "3141_Cotizacion_AFP",
  "3143_Cotizacion_Salud",
  "3151_Cotizacion_AFC_Trabajador",
  "3161_Impuesto_Unico",
  "5301_Total_Descuentos",
  "4151_Aporte_Empleador_AFC",
  "4152_Cotizacion_Accidentes_Trabajo",
  "4155_Cotizacion_SIS",
  "5410_Total_Aportes_Empleador",
  "5501_Liquido_A_Pago",
  "Periodo",
  "RUT_Obra",
  "Proyecto_Id",
  "Estado_Liquidacion",
].join(";");

export interface FilaLREInput {
  liquidacion: LiquidacionSueldo;
  /** RUT limpio (sin puntos ni guion) y DV, ya separados. */
  rutLimpio: string;
  dv: string;
  fechaInicioContrato?: { toDate: () => Date } | string;
  fechaTerminoContrato?: { toDate: () => Date } | string;
  /** Causal de término, si el trabajador se finiquitó en este periodo (ver `resolverCodigoCausalDT`). */
  causal?: Finiquito["causal"];
  /** RUT de la obra (`Proyecto.rutObra`), si el proyecto de la liquidación lo tiene. */
  rutObra?: string;
}

const CAUSAL_LITERAL = CAUSAL_FINIQUITO_LABELS;

/** Arma una fila LRE (array de valores, en el orden de `ENCABEZADO_LRE`) — función pura, sin I/O. */
export function construirFilaLRE(input: FilaLREInput): string[] {
  const { liquidacion: liq } = input;
  const redondear = (n: number | undefined) => String(Math.round(n || 0));

  return [
    input.rutLimpio,
    input.dv,
    liq.trabajadorNombre,
    formatearFechaDT(input.fechaInicioContrato),
    formatearFechaDT(input.fechaTerminoContrato),
    resolverCodigoCausalDT(input.causal) ?? "",
    input.causal ? CAUSAL_LITERAL[input.causal] : "",
    liq.tipoContrato,
    // Días trabajados REALES del periodo — antes el LRE no tenía esta
    // columna en absoluto; el fallback a 30 solo aplica a liquidaciones
    // emitidas antes de que el motor persistiera `diasTrabajados`.
    String(Math.max(0, Math.min(30, Math.round(liq.diasTrabajados ?? 30)))),
    liq.descuentoAFP.institucion || "",
    liq.descuentoSalud.institucion || "",
    "", // 1152 Administradora de seguro de accidentes: no se snapshotea en la liquidación hoy (ver Trabajador.mutual, que sí lo tiene pero no queda trazado por periodo)
    redondear(liq.sueldoBase),
    redondear(liq.horasExtrasMonto),
    // 2106 Gratificación (mensual) y 5210 Total haberes imponibles y
    // tributables: códigos del instructivo DT v8.0 (marzo 2023), verificados
    // 2026-11-12. Antes el archivo no declaraba la gratificación.
    redondear(liq.gratificacionLegal),
    redondear(liq.asignacionColacion),
    redondear(liq.asignacionMovilizacion),
    redondear(liq.viaticos),
    redondear(liq.totalImponible),
    redondear(liq.totalHaberes),
    redondear(liq.descuentoAFP.monto),
    redondear(liq.descuentoSalud.monto),
    redondear(liq.descuentoSeguroCesantia),
    redondear(liq.impuestoUnico),
    redondear(liq.totalDescuentos),
    redondear(liq.costoEmpleador?.afcEmpleador),
    redondear(liq.costoEmpleador?.mutual),
    redondear(liq.costoEmpleador?.sis),
    // Normalizado: las liquidaciones de ago-dic 2026 guardaron el SIS aparte y
    // dentro del 3,5 % de la reforma; aquí no se declara dos veces.
    redondear(totalLeyesSocialesNormalizado(liq.periodo, liq.costoEmpleador)),
    redondear(liq.alcanceLiquido),
    liq.periodo,
    input.rutObra || "",
    liq.proyectoId || "",
    liq.estado,
  ].map((v) => sinSeparadores(neutralizarFormula(v)));
}

/** Arma la línea de texto (";"-separada) de una fila LRE. */
export function filaLREATexto(input: FilaLREInput): string {
  return construirFilaLRE(input).join(";");
}

/**
 * Convierte texto a bytes Latin-1/ISO-8859-1 (el "ANSI" que exige el
 * instructivo de carga LRE) — el español (incluidos á/é/í/ó/ú/ñ/Ñ) cabe
 * completo en Latin-1, así que esto es una conversión exacta y no una
 * aproximación. Un carácter fuera de Latin-1 (ej. un emoji pegado sin
 * querer en un nombre) se reemplaza por "?" en vez de romper la descarga.
 * Se usa al armar el Blob de descarga (`EnterpriseExportWidget.tsx`) — el
 * string interno del CSV sigue siendo UTF-8/JS normal en todo lo demás.
 */
export function codificarLatin1(texto: string): Uint8Array {
  const bytes = new Uint8Array(texto.length);
  for (let i = 0; i < texto.length; i++) {
    const code = texto.charCodeAt(i);
    bytes[i] = code <= 0xff ? code : 0x3f; // "?"
  }
  return bytes;
}
