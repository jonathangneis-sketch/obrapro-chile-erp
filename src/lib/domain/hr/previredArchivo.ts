/**
 * OBRAPRO CHILE — Fila del archivo Previred (105 columnas, "Formato Largo
 * Variable por Separador")
 *
 * ── Por qué existe (auditoría 2026-08-21) ───────────────────────────────
 * Antes de este módulo convivían TRES implementaciones del generador
 * Previred, ninguna completa ni verificada contra el instructivo oficial:
 *
 *   - `PreviredService.generarArchivoCSV` — la ÚNICA conectada a un botón
 *     real (`/api/integraciones/previred/generate`, desde
 *     `dashboard/rrhh/previred-mutual`), pero llenaba solo ~15 de 105
 *     columnas y las calculaba desde `Trabajador.sueldoBase` del maestro en
 *     vez de la liquidación real ya cerrada del período — es decir, el
 *     archivo que de verdad se descargaba y podía subirse a Previred no
 *     reflejaba lo que realmente se pagó.
 *   - `ExportService.generatePreviredFile` — sin ningún llamador real,
 *     eliminada (ver el banner en `ExportService.ts`).
 *   - `RrhhComplianceService.generatePreviredFile` — marcada "MOCK", solo la
 *     ejercitan sus propios tests; se deja intacta por eso.
 *
 * Además, los ÍNDICES de columna que usaba `PreviredService` no coincidían
 * con el layout oficial de Previred en la mayoría de los campos financieros
 * (verificado 2026-08-21 contra el PDF oficial "Formato Largo Variable por
 * Separador" — ver la URL y la nota de método de verificación más abajo).
 * Por ejemplo, el código de AFP se escribía en la columna 15; la columna
 * real es la 26. Un archivo con las columnas corridas es, en la práctica,
 * un archivo con datos incorrectos en cada campo que Previred sí valida.
 *
 * `construirFilaPrevired105` es la función PURA que arma una fila de 105
 * columnas a partir de valores YA resueltos (sin I/O) — `PreviredService`
 * hace la lectura de Firestore/UF y le pasa los datos resueltos. Separarlas
 * permite testear el armado de columnas sin mocks de Firestore.
 *
 * ── Fuente y método de verificación ─────────────────────────────────────
 * Layout oficial: "Formato Largo Variable por Separador", previred.com
 * https://www.previred.com/documents/80476/80730/FormatoLargoVariablePorSeparador.pdf
 * Extraído automáticamente (herramienta de lectura de PDF por IA) el
 * 2026-08-21, en dos pasadas independientes sobre columnas solapadas que
 * arrojaron el mismo resultado para los campos financieros (26-29, 75-82,
 * 96-102, 105) y para los códigos de AFP/Isapre/Mutualidad (Tablas 10, 16 y
 * 19). Esto da confianza razonable, pero NO reemplaza una revisión manual
 * del PDF vigente antes de un envío real a Previred: la extracción fue
 * automatizada, no una lectura humana del documento.
 *
 * ── Layout vigente: v101 (noviembre 2026) — revisado el 2026-12-11 ───────
 * Previred publicó la versión 101 del mismo "Formato Largo Variable por
 * Separador" (105 campos, https://www.previred.com/documents/FormatosArchivos/FormatoLargoVariablePorSeparador.pdf,
 * leído el 2026-12-11). La posición de los campos que este archivo ya llena
 * (1-13, 18-19, 26-29, 75, 77, 80, 96-102, 105) coincide con la v101. Lo que
 * agrega la v101 son los campos 92 a 95 (Ley 21.735).
 *
 * ── Campos completados el 2026-12-30 (remuneraciones desde agosto 2026) ──
 * Fuentes abiertas ese día:
 *   [F] Formato v101 (nov-2026): https://www.previred.com/documents/FormatosArchivos/FormatoLargoVariablePorSeparador.pdf
 *   [P] Láminas: https://www.previred.com/wp-content/uploads/2026/07/PPT-Cambios-Reforma-Agosto-2026.pdf
 *   [W] Webinar: https://www.previred.com/wp-content/uploads/2026/07/Webinar_REFORMA-ETAPA-2_-Empresa.pdf
 *  - Ningún campo se omite: numéricos que no aplican en 0, alfanuméricos en blanco [F].
 *  - 14 tipo de línea "00", 15 movimiento, 18 tramo (D sin derecho): obligatorios [F].
 *  - 28 = 10 % + comisión AFP + 0,1 % de la cuenta individual, cargo empleador [P][W].
 *  - 29 SIS: "seguirá siendo informado en el campo 29" [W].
 *  - 94 expectativa de vida: con el SIS "debe ser de un 2,5 %" [P]. Se calcula
 *    como seguro social 2,5 % − SIS 1,79 % (indicador Previred 11-dic-2026) = 0,71 %.
 *    Ojo: [F] dice "Cotización 0.9%" y [P]/[W] no dan la fórmula. Queda por confirmar
 *    con Previred antes de presentar el archivo.
 *  - 95 rentabilidad protegida: 0,9 % desde agosto 2026, solo por días trabajados [P][W].
 *  - Salud [F]: Fonasa va en 64 (renta) y 70 (7 %), con 75 = 07 y 78 = 1; Isapre, en
 *    77, 80 (7 %) y 81 (lo pactado sobre el 7 %). Antes todo iba en 77 y 80.
 *  - Con Caja de Compensación, el 7 % Fonasa se reparte: 70 = Fonasa, 83/84/90 = caja.
 *  - Sin mutual (código 00) la cotización de accidentes va al ISL en el campo 71, no en 98.
 *
 * NO se inventa (el archivo lo marca por trabajador como incompleto):
 *  - Licencia médica: 92 (RIMA), 15 a 17, 103/104 y la parte de 29 y 94 sobre la RIMA.
 *  - Isapre: 75 (cuál es), 76 (FUN), 78 y 79 (el formato del plan en UF es ambiguo en [F]).
 *  - Cargas familiares: 22, 73 y 91. La liquidación paga la asignación con el tramo y
 *    las cargas de la ficha (los mismos de 18 y 19), pero el monto no se llena aquí.
 *  - Trabajo pesado: 37 a 39. Sucursal de la mutual: 99.
 *
 * ── Supuestos y datos que el sistema no tiene ───────────────────────────
 *   - Columna 7 (nacionalidad): el sistema guarda `Trabajador.nacionalidad`
 *     como texto libre, no un booleano chileno/extranjero. Se usa una
 *     heurística (contiene "chile" → "0", si no "1", si no hay dato → "0"
 *     por ser el caso mayoritario) — no es una fuente normativa.
 *   - Columna 8 (tipo de pago): se reutiliza `ContratoTrabajo.codigoPrevired`
 *     (campo que existía en el formulario de contrato pero NUNCA se leía al
 *     generar el archivo real — quedaba huérfano). Se asume que corresponde
 *     a esta columna por su propio default en el formulario ("01"), que
 *     coincide con el código oficial de "Mensual" — no se pudo confirmar
 *     con el usuario que fue diseñado con ese propósito.
 *   - Columna 11 (régimen previsional): se fija "AFP" para todos los
 *     trabajadores — el sistema no modela trabajadores en el antiguo INP/IPS.
 *   - Columna 12 (tipo trabajador — activo/pensionado, Tabla N°5): se fija
 *     "0" (activo, no pensionado) para todos — `Trabajador` no tiene ningún
 *     campo de estado previsional (pensionado / activo mayor de 65), así que
 *     un trabajador pensionado que siga cotizando quedaría mal declarado
 *     hasta que se agregue ese dato.
 *   - Remuneraciones ANTERIORES a agosto 2026: la fila se arma igual que antes
 *     (`filaAnteriorAAgosto2026`), con sus vacíos conocidos.
 */

import { neutralizarFormula, sinSeparadores } from "@/lib/export/celdaSegura";
import { TASA_CCAF_DESDE_SALUD_FONASA, TASA_SALUD_LEGAL, CODIGO_FONASA_PREVIRED } from "./previredIndicadores";
import { diasRemunerablesEnPeriodo } from "./parametrosLiquidacion";

export type SexoTrabajador = "masculino" | "femenino" | "otro";
export type TramoAsignacionFamiliar = "A" | "B" | "C" | "D" | "NO";

export interface FilaPreviredInput {
  /** RUT del trabajador, con o sin puntos/guion — se limpia internamente. */
  rut: string;
  apellidoPaterno: string;
  apellidoMaterno: string;
  nombres: string;
  sexo?: SexoTrabajador;
  /** Texto libre (Trabajador.nacionalidad) — ver heurística en el encabezado del archivo. */
  nacionalidad?: string;
  /** Periodo de devengo "YYYY-MM". */
  periodo: string;
  /** ContratoTrabajo.codigoPrevired — ver nota de columna 8 en el encabezado. Default "01" si no se informa. */
  tipoPagoCodigo?: string;
  /** Días trabajados REALES del periodo (LiquidacionSueldo.diasTrabajados). */
  diasTrabajados: number;
  tramoAsignacionFamiliar?: TramoAsignacionFamiliar;
  numeroCargas?: number;
  /**
   * Campo 93, Tipo de Jornada (Tabla N°22 de la v101): "1" completa, "2"
   * parcial. Ver `resolverTipoJornadaPrevired`. Vacío = no se pudo determinar
   * (el campo es obligatorio: el archivo advierte, no inventa).
   */
  tipoJornada?: "1" | "2" | "";
  /** Código Previred de la AFP (previredIndicadores.getTasaAFP(...)?.codigo). */
  codigoAFP: string;
  rentaImponibleAFP: number;
  cotizacionAFP: number;
  cotizacionSIS: number;
  /** "" si es Isapre sin identificar (ver gap de columna 75), CODIGO_FONASA_PREVIRED si es Fonasa. */
  codigoInstitucionSalud: string;
  rentaImponibleSalud: number;
  cotizacionSalud: number;
  /** Código Previred de mutualidad (previredIndicadores.getCodigoMutual). */
  codigoMutual: string;
  rentaImponibleMutual: number;
  cotizacionMutual: number;
  rentaImponibleCesantia: number;
  cotizacionCesantiaTrabajador: number;
  cotizacionCesantiaEmpleador: number;
  /** Campo 28 (se suma a la del trabajador): 0,1 % cuenta individual, cargo empleador. */
  capitalizacionIndividualEmpleador?: number;
  /** Campo 94: expectativa de vida (seguro social − SIS). */
  expectativaVida?: number;
  /** Campo 95: rentabilidad protegida. */
  rentabilidadProtegida?: number;
  /** Campos 15 a 17. `null` = hubo un movimiento que el sistema no puede describir: van en blanco. */
  movimiento?: MovimientoPersonal | null;
  /** Campo 83 (Tabla 18). "00" o ausente = sin Caja de Compensación. */
  codigoCCAF?: string;
  /** true si hubo licencia médica: el campo 92 (RIMA) queda en blanco, no en 0. */
  faltaRIMA?: boolean;
  /** Columna 105 — RUT de obra o código interno del proyecto/faena. */
  centroCostosObra?: string;
}

/** Separa un RUT (con o sin formato) en cuerpo y dígito verificador para las columnas 1-2. */
export function splitRutPrevired(rut: string): { rutLimpio: string; dv: string } {
  const limpio = (rut || "").replace(/[^0-9Kk]/g, "");
  if (limpio.length < 2) return { rutLimpio: "", dv: "" };
  return { rutLimpio: limpio.slice(0, -1), dv: limpio.slice(-1).toUpperCase() };
}

/**
 * Heurística de nacionalidad (columna 7) — ver gap documentado en el
 * encabezado del archivo. Sin dato se asume chilena (caso mayoritario);
 * con dato, se busca la palabra "chile" en el texto libre.
 */
export function resolverCodigoNacionalidad(nacionalidad?: string): "0" | "1" {
  const n = (nacionalidad || "").trim().toLowerCase();
  if (!n) return "0";
  return n.includes("chile") ? "0" : "1";
}

/** Periodo "YYYY-MM" → "mmyyyy" (formato de las columnas 9-10). "" si el periodo no tiene el formato esperado. */
export function periodoAMMYYYY(periodo: string): string {
  const m = /^(\d{4})-(\d{2})$/.exec(periodo || "");
  if (!m) return "";
  const [, anio, mes] = m;
  return `${mes}${anio}`;
}

/**
 * Código del campo 93 (Tabla N°22, v101) a partir del tipo de jornada del
 * contrato. Jornada parcial (Art. 40 bis CT) → "2"; ordinaria o exenta →
 * "1" (completa). Sin contrato o sin dato → "" (no se adivina).
 *
 * ⚠ VERIFICAR con el contador: la Tabla 22 solo conoce "completa" y "parcial";
 * que la jornada exenta (Art. 22 inc. 2°) se declare como "completa" es una
 * inferencia razonable, no un texto de Previred.
 */
export function resolverTipoJornadaPrevired(
  jornadaTipo: string | undefined | null,
): "1" | "2" | "" {
  const t = (jornadaTipo || "").trim().toLowerCase();
  if (t === "parcial") return "2";
  if (t === "ordinaria" || t === "exenta") return "1";
  return "";
}

/** Movimiento de personal del mes (Tabla 7 de la v101). Fechas "dd-mm-aaaa". */
export interface MovimientoPersonal {
  codigo: "0" | "1" | "2" | "7";
  desde?: string;
  hasta?: string;
}

const aFechaPrevired = (iso: string) => iso.slice(0, 10).split("-").reverse().join("-");

/**
 * Movimiento del mes a partir de lo que el sistema sabe: sin movimiento (0),
 * contratación indefinida (1) o a plazo fijo (7) y retiro (2). Devuelve
 * `movimiento: null` y el motivo cuando hay algo que no se puede describir con
 * certeza (licencia, permiso sin goce, contrato por obra, ingreso y retiro en
 * el mismo mes, o días que faltan sin explicación).
 */
export function resolverMovimientoPersonal(p: {
  periodo: string;
  tipoContrato: string;
  fechaIngresoISO?: string;
  fechaTerminoISO?: string;
  diasTrabajados: number;
  diasLicencia?: number;
  diasSinGoce?: number;
}): { movimiento: MovimientoPersonal | null; motivo?: string } {
  const enPeriodo = (iso?: string) => !!iso && iso.slice(0, 7) === p.periodo;
  if ((p.diasLicencia ?? 0) > 0) return { movimiento: null }; // el motivo lo da la licencia
  if ((p.diasSinGoce ?? 0) > 0) {
    return { movimiento: null, motivo: "permiso sin goce: falta el movimiento 4 con sus fechas (campos 15 a 17)" };
  }
  const ingreso = enPeriodo(p.fechaIngresoISO);
  const retiro = enPeriodo(p.fechaTerminoISO);
  if (ingreso && retiro) {
    return { movimiento: null, motivo: "ingresó y terminó en el mismo mes: requiere dos líneas de movimiento" };
  }
  if (p.diasTrabajados < diasRemunerablesEnPeriodo(p.periodo, p.fechaIngresoISO, p.fechaTerminoISO)) {
    return { movimiento: null, motivo: "tiene días sin trabajar que no explican una licencia ni un permiso registrado (campo 15)" };
  }
  if (retiro) return { movimiento: { codigo: "2", hasta: aFechaPrevired(p.fechaTerminoISO as string) } };
  if (ingreso) {
    const desde = aFechaPrevired(p.fechaIngresoISO as string);
    if (p.tipoContrato === "indefinido") return { movimiento: { codigo: "1", desde } };
    if (p.tipoContrato === "plazo_fijo") return { movimiento: { codigo: "7", desde } };
    return { movimiento: null, motivo: "ingresó este mes con contrato por obra: Previred solo tiene código para indefinido (1) y plazo fijo (7)" };
  }
  return { movimiento: { codigo: "0" } };
}

/** Código Previred (Tabla 18) de la caja guardada en el perfil de la empresa. */
export const CODIGOS_CCAF_PREVIRED: Readonly<Record<string, string>> = {
  los_andes: "01",
  la_araucana: "02",
  los_heroes: "03",
  "18_septiembre": "04",
};

const MAX_COLUMNAS_PREVIRED = 105;
/** Campos alfanuméricos (X) de la v101: si no aplican van en blanco. El resto es numérico y va en 0. */
const CAMPOS_ALFANUMERICOS: ReadonlySet<number> = new Set([
  2, 3, 4, 5, 6, 11, 14, 16, 17, 18, 25, 35, 36, 37, 41, 46, 51, 52, 53, 54, 56, 57, 76, 104, 105,
]);
/** Valores «no aplica» que no son un simple 0 (códigos y tasas con largo fijo). */
const NO_APLICA: Readonly<Record<number, string>> = {
  26: "00", 32: "00,00", 34: "00", 38: "00,00", 40: "000", 45: "000", 58: "00", 61: "00",
  62: "0000", 63: "00,00", 67: "0000", 68: "00,00", 83: "00", 96: "00",
};
/** Texto sin «;» (es el separador del archivo) ni espacios sobrantes. */
const texto = (v: string | undefined, largo: number) =>
  (v || "").replace(/;/g, " ").replace(/\s+/g, " ").trim().substring(0, largo).trim();
const redondear = (n: number | undefined) => String(Math.max(0, Math.round(n || 0)));

/** Primer período con los campos completos de la v101 (etapa 2 de la reforma, Ley 21.735). */
export const PERIODO_CAMPOS_V101 = "2026-08";

export interface RepartoSalud {
  fonasa: number;
  ccaf: number;
  isapreObligatoria: number;
  isapreAdicional: number;
}

/** Reparte lo descontado por salud entre los campos 70, 90, 80 y 81. La suma es siempre el descuento. */
export function repartirSalud(p: { monto: number; renta: number; esFonasa: boolean; conCCAF: boolean }): RepartoSalud {
  const monto = Math.max(0, Math.round(p.monto || 0));
  if (p.esFonasa) {
    const ccaf = p.conCCAF ? Math.min(monto, Math.round(p.renta * TASA_CCAF_DESDE_SALUD_FONASA)) : 0;
    return { fonasa: monto - ccaf, ccaf, isapreObligatoria: 0, isapreAdicional: 0 };
  }
  const obligatoria = Math.min(monto, Math.round(p.renta * TASA_SALUD_LEGAL));
  return { fonasa: 0, ccaf: 0, isapreObligatoria: obligatoria, isapreAdicional: monto - obligatoria };
}

/**
 * Arma una fila de 105 columnas (array, no el string final) a partir de
 * datos YA resueltos por el llamador — función pura, sin I/O. Desde las
 * remuneraciones de agosto 2026 usa el formato v101 completo; antes, la fila de
 * siempre (`filaAnteriorAAgosto2026`).
 */
export function construirFilaPrevired105(input: FilaPreviredInput): string[] {
  if (input.periodo < PERIODO_CAMPOS_V101) return filaAnteriorAAgosto2026(input);

  const f = Array.from({ length: MAX_COLUMNAS_PREVIRED + 1 }, (_, n) =>
    NO_APLICA[n] ?? (CAMPOS_ALFANUMERICOS.has(n) ? "" : "0"),
  );
  const { rutLimpio, dv } = splitRutPrevired(input.rut);
  const mov = input.movimiento === undefined ? ({ codigo: "0" } as MovimientoPersonal) : input.movimiento;
  const esFonasa = input.codigoInstitucionSalud === CODIGO_FONASA_PREVIRED;
  const codigoCCAF = input.codigoCCAF && input.codigoCCAF !== "00" ? input.codigoCCAF : "";
  const salud = repartirSalud({
    monto: input.cotizacionSalud,
    renta: input.rentaImponibleSalud,
    esFonasa,
    conCCAF: codigoCCAF !== "",
  });
  const codigoMutual = input.codigoMutual || "00";
  const sinMutual = codigoMutual === "00";

  // Aquí `f[n]` es el campo N° n del instructivo (base 1).
  f[1] = rutLimpio;
  f[2] = dv;
  f[3] = texto(input.apellidoPaterno, 30);
  f[4] = texto(input.apellidoMaterno, 30);
  f[5] = texto(input.nombres, 30);
  f[6] = input.sexo === "masculino" ? "M" : input.sexo === "femenino" ? "F" : "";
  f[7] = resolverCodigoNacionalidad(input.nacionalidad);
  f[8] = (input.tipoPagoCodigo?.trim() || "01").padStart(2, "0").slice(0, 2);
  f[9] = periodoAMMYYYY(input.periodo);
  f[10] = f[9];
  f[11] = "AFP";
  f[12] = "0"; // activo, no pensionado (ver supuestos)
  f[13] = String(Math.max(0, Math.min(30, Math.round(input.diasTrabajados || 0))));
  f[14] = "00"; // línea principal
  f[15] = mov ? mov.codigo : "";
  f[16] = mov?.desde ?? "";
  f[17] = mov?.hasta ?? "";
  const tramo = input.tramoAsignacionFamiliar;
  f[18] = !tramo || tramo === "NO" ? "D" : tramo;
  f[19] = f[18] === "D" ? "0" : redondear(input.numeroCargas);

  f[26] = input.codigoAFP || "00";
  f[27] = redondear(input.rentaImponibleAFP);
  f[28] = redondear(input.cotizacionAFP + (input.capitalizacionIndividualEmpleador ?? 0));
  f[29] = redondear(input.cotizacionSIS);

  if (esFonasa || sinMutual) f[64] = redondear(input.rentaImponibleSalud); // renta para Fonasa e ISL
  f[70] = redondear(salud.fonasa);
  f[71] = sinMutual ? redondear(input.cotizacionMutual) : "0";

  f[75] = input.codigoInstitucionSalud || "";
  if (esFonasa) {
    f[78] = "1"; // «Si código Institución de Salud = 07, Moneda plan pactado = 1»
  } else {
    f[77] = redondear(input.rentaImponibleSalud);
    f[78] = "";
    f[79] = "";
    f[80] = redondear(salud.isapreObligatoria);
    f[81] = redondear(salud.isapreAdicional);
  }
  if (codigoCCAF) {
    f[83] = codigoCCAF;
    f[84] = redondear(input.rentaImponibleSalud);
    f[90] = redondear(salud.ccaf);
  }

  if (input.faltaRIMA) f[92] = "";
  f[93] = input.tipoJornada || "";
  f[94] = redondear(input.expectativaVida);
  f[95] = redondear(input.rentabilidadProtegida);

  f[96] = codigoMutual;
  if (!sinMutual) {
    f[97] = redondear(input.rentaImponibleMutual);
    f[98] = redondear(input.cotizacionMutual);
  }
  f[100] = redondear(input.rentaImponibleCesantia);
  f[101] = redondear(input.cotizacionCesantiaTrabajador);
  f[102] = redondear(input.cotizacionCesantiaEmpleador);
  f[105] = texto(input.centroCostosObra, 20);

  return f.slice(1).map((v) => sinSeparadores(v));
}

/** Campos de la fila que son cotizaciones a pagar (28, 29, 70, 71, 80, 81, 90, 94, 95, 98, 101, 102). */
export const CAMPOS_COTIZACION_V101 = [28, 29, 70, 71, 80, 81, 90, 94, 95, 98, 101, 102] as const;

/**
 * Fila de las remuneraciones anteriores a agosto 2026, sin cambios: no llena los
 * campos de la reforma (1 % desde agosto 2025) ni reparte la salud por institución.
 */
function filaAnteriorAAgosto2026(input: FilaPreviredInput): string[] {
  const col = new Array(MAX_COLUMNAS_PREVIRED).fill("");
  const { rutLimpio, dv } = splitRutPrevired(input.rut);
  const periodoMMYYYY = periodoAMMYYYY(input.periodo);
  const diasTrabajados = Math.max(0, Math.min(30, Math.round(input.diasTrabajados || 0)));

  col[0] = rutLimpio; // 1. RUT
  col[1] = dv; // 2. DV
  col[2] = (input.apellidoPaterno || "").substring(0, 30); // 3. Apellido Paterno
  col[3] = (input.apellidoMaterno || "").substring(0, 30); // 4. Apellido Materno
  col[4] = (input.nombres || "").substring(0, 30); // 5. Nombres
  col[5] = input.sexo === "masculino" ? "M" : input.sexo === "femenino" ? "F" : ""; // 6. Sexo
  col[6] = resolverCodigoNacionalidad(input.nacionalidad); // 7. Nacionalidad
  col[7] = (input.tipoPagoCodigo?.trim() || "01").padStart(2, "0").slice(0, 2); // 8. Tipo de Pago
  col[8] = periodoMMYYYY; // 9. Período Desde
  col[9] = periodoMMYYYY; // 10. Período Hasta
  col[10] = "AFP"; // 11. Régimen Previsional
  col[11] = "0"; // 12. Tipo Trabajador (activo, no pensionado — ver gap)
  col[12] = String(diasTrabajados); // 13. Días Trabajados

  if (input.tramoAsignacionFamiliar && input.tramoAsignacionFamiliar !== "NO") {
    col[17] = input.tramoAsignacionFamiliar; // 18. Tramo Asignación Familiar
    col[18] = String(Math.max(0, Math.round(input.numeroCargas || 0))); // 19. N° Cargas Simples
  }

  col[25] = input.codigoAFP || "00"; // 26. Código AFP
  col[26] = redondear(input.rentaImponibleAFP); // 27. Renta Imponible AFP
  col[27] = redondear(input.cotizacionAFP); // 28. Cotización Obligatoria AFP
  col[28] = redondear(input.cotizacionSIS); // 29. Cotización SIS

  col[74] = input.codigoInstitucionSalud || ""; // 75. Código Institución de Salud
  col[76] = redondear(input.rentaImponibleSalud); // 77. Renta Imponible Isapre/Fonasa
  col[79] = redondear(input.cotizacionSalud); // 80. Cotización Obligatoria Isapre/Fonasa

  col[92] = input.tipoJornada || ""; // 93. Tipo de Jornada (v101, obligatorio; 1 completa / 2 parcial)

  col[95] = input.codigoMutual || "00"; // 96. Código Mutualidad
  col[96] = redondear(input.rentaImponibleMutual); // 97. Renta Imponible Mutual
  col[97] = redondear(input.cotizacionMutual); // 98. Cotización Accidente del Trabajo (Mutual)

  col[99] = redondear(input.rentaImponibleCesantia); // 100. Renta Imponible Seguro Cesantía
  col[100] = redondear(input.cotizacionCesantiaTrabajador); // 101. Aporte Trabajador Cesantía
  col[101] = redondear(input.cotizacionCesantiaEmpleador); // 102. Aporte Empleador Cesantía

  // 103-104: RUT y DV de la entidad pagadora del subsidio (sin datos en el
  // sistema; quedan en blanco). Hasta 2026-11-12 el código reservaba estas
  // columnas para la cotización Ley 21.735, lo que contradecía el layout
  // oficial: habría escrito montos en el campo de un RUT.

  col[104] = (input.centroCostosObra || "").substring(0, 20); // 105. Centro de Costos / Obra

  return col.map((v: string) => sinSeparadores(v));
}

/**
 * true si el archivo de ese período NO declara la cotización del empleador de la
 * reforma: remuneraciones de agosto 2025 a julio 2026 (1 %), cuya fila no cambió.
 * Desde agosto 2026 va completa en los campos 28, 29, 94 y 95.
 */
export function reformaSinDeclararEnArchivo(periodo: string): boolean {
  return periodo >= "2025-08" && periodo < PERIODO_CAMPOS_V101;
}

/** Arma la línea de texto (columnas unidas por ";") de una fila Previred. */
export function filaPrevired105ATexto(input: FilaPreviredInput): string {
  return construirFilaPrevired105(input).map(neutralizarFormula).join(";");
}
