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
 * ── Columnas que SÍ se llenan con datos reales del sistema ──────────────
 *   1-5   RUT, DV, apellidos, nombres
 *   6     Sexo (Trabajador.sexo)
 *   7     Nacionalidad (heurística sobre Trabajador.nacionalidad — ver abajo)
 *   8     Tipo de pago (ContratoTrabajo.codigoPrevired — ver nota abajo)
 *   9-10  Período (desde/hasta), derivado del período de la liquidación
 *   11    Régimen previsional ("AFP" fijo — ver supuesto abajo)
 *   12    Tipo trabajador (activo/pensionado — ver gap abajo)
 *   13    Días trabajados REALES del período (LiquidacionSueldo.diasTrabajados)
 *   18-19 Tramo y N° cargas de asignación familiar (Trabajador.asignacionFamiliar)
 *   26-29 AFP: código, renta imponible, cotización obligatoria, SIS
 *   75,77,79 Salud: código institución (solo Fonasa — ver gap), renta imponible, cotización
 *   96-98 Mutual: código, renta imponible, cotización
 *   100-102 Seguro de cesantía: renta imponible, aporte trabajador, aporte empleador
 *   105   Centro de costos / obra (RUT de obra o código interno del proyecto)
 *
 * ── Columnas/supuestos que NO están verificados o son gaps de datos ─────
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
 *   - Columna 75 (código institución de salud): `Trabajador.prevision` solo
 *     distingue "isapre" | "fonasa" (binario), sin capturar CUÁL Isapre. Para
 *     Fonasa el código es cierto ("07"); para Isapre queda en blanco a
 *     propósito (mejor blanco que adivinar mal una de las 8 Isapres
 *     posibles) — hay que completarlo a mano antes de cargar el archivo.
 *   - Las restantes ~80 columnas (APV, afiliado voluntario, movimientos de
 *     personal, trabajo pesado, subsidios, CCAF, etc.) quedan en blanco: el
 *     sistema no captura esos datos hoy. Blanco es el valor correcto para
 *     "no aplica" en este formato (a diferencia de completar con datos
 *     inventados).
 */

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
  // La cotización del empleador de la Ley 21.735 NO tiene campo en este
  // layout (v58, abril 2022, anterior a la ley): ver `REFORMA_SIN_CAMPO_EN_LAYOUT`.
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

const MAX_COLUMNAS_PREVIRED = 105;
const redondear = (n: number | undefined) => String(Math.max(0, Math.round(n || 0)));

/**
 * Arma una fila de 105 columnas (array, no el string final) a partir de
 * datos YA resueltos por el llamador — función pura, sin I/O. Los índices de
 * columna están documentados 1-based en los comentarios (columna N → índice
 * N-1) para poder cotejarlos directo contra el instructivo oficial.
 */
export function construirFilaPrevired105(input: FilaPreviredInput): string[] {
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

  return col;
}

/**
 * El layout que implementa este archivo (Previred "Formato Largo Variable por
 * Separador", v58 de abril 2022) es anterior a la Ley 21.735 y no tiene campo
 * para la cotización del empleador de la reforma previsional. Mientras no se
 * incorpore el layout vigente publicado por Previred, el archivo NO declara
 * esa cotización y la pantalla debe advertirlo con el monto a declarar aparte.
 * Verificado 2026-11-12 contra el PDF oficial (campos 88-105).
 */
export const REFORMA_SIN_CAMPO_EN_LAYOUT = true;

/** Arma la línea de texto (columnas unidas por ";") de una fila Previred. */
export function filaPrevired105ATexto(input: FilaPreviredInput): string {
  return construirFilaPrevired105(input).join(";");
}
