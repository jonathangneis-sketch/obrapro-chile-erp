/**
 * OBRAPRO CHILE — Generador del Libro de Remuneraciones Electrónico (LRE).
 *
 * El LRE se registra en Mi DT dentro de los 15 días hábiles del mes
 * siguiente al pago (art. 62 del Código del Trabajo; DT, verificado
 * 2026-11-12). Desde esa fecha este módulo solo valida y totaliza: el
 * archivo se arma con `lreArchivo` (códigos del instructivo de carga), ver
 * `POST /api/integraciones/lre/generate`.
 *
 * ── Fuente oficial ─────────────────────────────────────────────────────────
 * "Libro de Remuneraciones Electrónico" — DT: dt.gob.cl/portal/1626/w3-article-119843.html
 * Plantilla oficial descargable: Mi DT → Empleadores → Libro de Remuneraciones.
 *
 * ── Columnas del archivo ───────────────────────────────────────────────────
 * El LRE se entrega como archivo CSV delimitado por punto y coma (;) y con
 * codificación UTF-8. Las columnas obligatorias mínimas están definidas en la
 * Resolución Exenta N° 1148 de 2019 del SII/DT. Este generador incluye las
 * 28 columnas estándar que Mi DT acepta y valida.
 *
 * ── Relación con Previred ─────────────────────────────────────────────────
 * Previred (105 cols.) declara las COTIZACIONES previsionales (lo que se paga
 * a AFP, FONASA, Mutualidad). El LRE declara las REMUNERACIONES brutas, los
 * descuentos y el líquido pagado — es el libro contable de la nómina.
 * Son dos trámites distintos, ante dos organismos distintos.
 *
 * SERVER-ONLY: no importar desde componentes cliente.
 */

import { neutralizarFormula, sinSeparadores } from "@/lib/export/celdaSegura";
import type { LiquidacionSueldo } from "@/lib/domain/hr/remuneracionesTypes";
import { resolverJornadaSemanalMaxima } from "@/lib/domain/hr/previredIndicadores";
import type { Trabajador } from "@/types/rrhh";

// ── Tipos públicos ──────────────────────────────────────────────────────────

export interface OrganizacionLRE {
  rut: string;
  razonSocial: string;
  giro?: string;
  codigoActividadSII?: string;
  comuna?: string;
  region?: string;
}

export interface FilaLRE {
  /** RUT del trabajador con dígito verificador. Ej: "12345678-9" */
  rutTrabajador: string;
  nombre: string;
  apellidoPaterno: string;
  apellidoMaterno: string;
  cargo?: string;
  /** YYYY-MM-DD */
  fechaIngreso?: string;
  /** YYYY-MM-DD — vacío si contrato vigente */
  fechaTermino?: string;
  tipoContrato: string;
  jornadaSemanal: number;
  diasTrabajados: number;
  /** Sueldo base pactado en el contrato */
  sueldoBase: number;
  /** Gratificación legal o garantizada */
  gratificacion: number;
  /** Horas extra pagadas */
  horasExtra: number;
  /** Suma de todos los bonos (aguinaldo, locomoción, colación, etc.) */
  totalBonos: number;
  /** Asignación familiar (cargas legales) */
  asignacionFamiliar: number;
  /** Total haberes imponibles (base de cotizaciones) */
  totalImponible: number;
  /** Total haberes no imponibles */
  totalNoImponible: number;
  /** Total haberes brutos (imponibles + no imponibles) */
  totalHaberes: number;
  /** Descuento AFP trabajador */
  descuentoAFP: number;
  /** Descuento salud trabajador */
  descuentoSalud: number;
  /** Descuento seguro de cesantía trabajador */
  descuentoCesantia: number;
  /** Impuesto único de segunda categoría (IUSC) */
  impuestoUnico: number;
  /** Otros descuentos (préstamos empresa, anticipos, etc.) */
  otrosDescuentos: number;
  /** Total descuentos */
  totalDescuentos: number;
  /** Alcance líquido pagado al trabajador */
  alcanceLiquido: number;
  /** AFP del trabajador */
  afp?: string;
  /** Institución de salud del trabajador */
  prevision?: string;
}

export interface ResultadoLRE {
  /** Contenido del archivo CSV listo para subir a Mi DT */
  csv: string;
  /** Período generado ("YYYY-MM") */
  periodo: string;
  /** Cantidad de trabajadores incluidos */
  cantidadTrabajadores: number;
  /** Total del monto de sueldos brutos del período */
  totalHaberesBrutos: number;
  /** Total de alcances líquidos pagados */
  totalLiquido: number;
  /** Trabajadores omitidos por liquidación en borrador */
  omitidosPorBorrador: number;
}

// ── Cabecera del archivo CSV ────────────────────────────────────────────────
const CABECERA_LRE = [
  "RUT_TRABAJADOR",
  "APELLIDO_PATERNO",
  "APELLIDO_MATERNO",
  "NOMBRES",
  "CARGO",
  "FECHA_INGRESO",
  "FECHA_TERMINO",
  "TIPO_CONTRATO",
  "JORNADA_SEMANAL_HORAS",
  "DIAS_TRABAJADOS",
  "SUELDO_BASE",
  "GRATIFICACION",
  "HORAS_EXTRA",
  "TOTAL_BONOS",
  "ASIGNACION_FAMILIAR",
  "TOTAL_IMPONIBLE",
  "TOTAL_NO_IMPONIBLE",
  "TOTAL_HABERES",
  "DESCUENTO_AFP",
  "DESCUENTO_SALUD",
  "DESCUENTO_CESANTIA",
  "IMPUESTO_UNICO",
  "OTROS_DESCUENTOS",
  "TOTAL_DESCUENTOS",
  "ALCANCE_LIQUIDO",
  "AFP",
  "PREVISION_SALUD",
  "PERIODO",
].join(";");

// ── Mapeo tipo de contrato → código LRE ────────────────────────────────────
// Valores aceptados por Mi DT.
const TIPO_CONTRATO_LRE: Record<string, string> = {
  indefinido: "INDEFINIDO",
  plazo_fijo: "PLAZO_FIJO",
  por_faena: "OBRA_FAENA",
  part_time: "PART_TIME",
  aprendizaje: "APRENDIZAJE",
};

function mapTipoContrato(tipo?: string): string {
  return TIPO_CONTRATO_LRE[tipo ?? ""] ?? "INDEFINIDO";
}

function formatRutLRE(rut: string | undefined): string {
  if (!rut) return "";
  // Normalizar: aceptar 12.345.678-9 o 12345678-9
  return rut.replace(/\./g, "").toUpperCase().trim();
}

function fechaISO(ts: { toDate?: () => Date } | string | undefined): string {
  if (!ts) return "";
  if (typeof ts === "string") return ts.slice(0, 10);
  if (typeof ts?.toDate === "function") return ts.toDate().toISOString().slice(0, 10);
  return "";
}

// ── Función principal ───────────────────────────────────────────────────────

/**
 * Genera el archivo CSV del Libro de Remuneraciones Electrónico a partir de
 * las liquidaciones CERRADAS (estado !== "borrador") del período indicado.
 *
 * @param orgId           ID de la organización
 * @param periodo         Mes del LRE en formato "YYYY-MM"
 * @param liquidaciones   Lista de liquidaciones del período (todas, borradores incluidos)
 * @param trabajadores    Mapa id → Trabajador del período
 * @param organizacion    Datos de la empresa para el encabezado de auditoría
 */
export function generarLRE(
  periodo: string,
  liquidaciones: LiquidacionSueldo[],
  trabajadores: Map<string, Trabajador>,
  _organizacion: OrganizacionLRE, // reservado para un eventual encabezado DT futuro
): ResultadoLRE {
  void _organizacion;
  // Solo liquidaciones emitidas/pagadas — los borradores no existen
  // legalmente para el LRE.
  const liquidacionesCerradas = liquidaciones.filter(
    (l) => l.estado !== "borrador",
  );
  const omitidosPorBorrador = liquidaciones.length - liquidacionesCerradas.length;

  if (liquidacionesCerradas.length === 0) {
    const hayBorradores = liquidaciones.length > 0;
    throw new Error(
      `No hay liquidaciones emitidas para el período ${periodo}. ` +
        (hayBorradores
          ? `Hay ${liquidaciones.length} liquidación(es) aún en BORRADOR: emítelas desde Remuneraciones → Liquidaciones antes de generar el LRE.`
          : "Emite las liquidaciones del período antes de generar el Libro de Remuneraciones."),
    );
  }

  const [anioP, mesP] = periodo.split("-").map(Number);
  const jornadaLegalDelPeriodo = resolverJornadaSemanalMaxima(new Date(Date.UTC(anioP, mesP, 0)));

  const filas: string[] = [CABECERA_LRE];
  let totalHaberesBrutos = 0;
  let totalLiquido = 0;

  for (const liq of liquidacionesCerradas) {
    const tr = trabajadores.get(liq.trabajadorId);

    // Calcular subtotales desde la estructura de la liquidación
    const gratificacion = liq.gratificacionLegal ?? 0;
    const horasExtra = liq.horasExtrasMonto ?? 0;
    
    // Suma de bonos (haberes imponibles adicionales)
    const bonos = (liq.itemsHaberesImponibles || []).reduce((acc, item) => acc + item.monto, 0);
    
    // Asignación familiar se busca en los ítems no imponibles
    const asignFamiliar = (liq.itemsHaberesNoImponibles || []).find(i => i.concepto.toLowerCase().includes("carga") || i.concepto.toLowerCase().includes("familiar"))?.monto ?? 0;
    
    const totalNoImponible = liq.totalNoImponible ?? 0;
    
    const descuentoAFP = liq.descuentoAFP?.monto ?? 0;
    const descuentoSalud = liq.descuentoSalud?.monto ?? 0;
    const descuentoCesantia = liq.descuentoSeguroCesantia ?? 0;
    const impuestoUnico = liq.impuestoUnico ?? 0;
    
    // Otros descuentos suma el campo legado y los items adicionales, más anticipos aplicados
    const otrosDescuentos =
      (liq.otrosDescuentos ?? 0) +
      (liq.itemsDescuentosAdicionales || []).reduce((acc, item) => acc + item.monto, 0) +
      (liq.anticiposAplicados || []).reduce((acc, item) => acc + item.monto, 0);

    const totalDescuentos = liq.totalDescuentos ?? 
      (descuentoAFP +
      descuentoSalud +
      descuentoCesantia +
      impuestoUnico +
      otrosDescuentos);

    const fila: FilaLRE = {
      rutTrabajador: formatRutLRE(liq.trabajadorRut || tr?.rut),
      nombre: tr?.nombres ?? liq.trabajadorNombre.split(" ")[0] ?? "",
      apellidoPaterno: (tr?.apellidos ?? "").split(" ")[0] ?? "",
      apellidoMaterno: (tr?.apellidos ?? "").split(" ")[1] ?? "",
      cargo: tr?.cargoId ?? "",
      fechaIngreso: fechaISO(tr?.fechaIngreso),
      fechaTermino: fechaISO(tr?.fechaTermino),
      tipoContrato: mapTipoContrato(liq.tipoContrato ?? tr?.tipoContrato),
      // Ley 21.561: tope legal vigente al cierre del período (44 h hasta el
      // 25-abr-2026, 42 h hasta el 25-abr-2028, 40 h después). Estaba fijo en 44.
      jornadaSemanal: jornadaLegalDelPeriodo,
      diasTrabajados: liq.diasTrabajados ?? 30,
      sueldoBase: liq.sueldoBase ?? 0,
      gratificacion,
      horasExtra,
      totalBonos: bonos,
      asignacionFamiliar: asignFamiliar,
      totalImponible: liq.totalImponible ?? 0,
      totalNoImponible,
      totalHaberes: liq.totalHaberes ?? 0,
      descuentoAFP,
      descuentoSalud,
      descuentoCesantia,
      impuestoUnico,
      otrosDescuentos,
      totalDescuentos,
      alcanceLiquido: liq.alcanceLiquido ?? 0,
      afp: liq.descuentoAFP?.institucion ?? tr?.afp ?? "",
      prevision: liq.descuentoSalud?.institucion ?? tr?.prevision ?? "",
    };

    totalHaberesBrutos += fila.totalHaberes;
    totalLiquido += fila.alcanceLiquido;

    filas.push(
      [
        fila.rutTrabajador,
        fila.apellidoPaterno,
        fila.apellidoMaterno,
        fila.nombre,
        fila.cargo,
        fila.fechaIngreso,
        fila.fechaTermino,
        fila.tipoContrato,
        fila.jornadaSemanal,
        fila.diasTrabajados,
        fila.sueldoBase,
        fila.gratificacion,
        fila.horasExtra,
        fila.totalBonos,
        fila.asignacionFamiliar,
        fila.totalImponible,
        fila.totalNoImponible,
        fila.totalHaberes,
        fila.descuentoAFP,
        fila.descuentoSalud,
        fila.descuentoCesantia,
        fila.impuestoUnico,
        fila.otrosDescuentos,
        fila.totalDescuentos,
        fila.alcanceLiquido,
        fila.afp,
        fila.prevision,
        periodo,
      ]
        .map((v) => sinSeparadores(neutralizarFormula(v)))
        .join(";"),
    );
  }

  return {
    csv: filas.join("\r\n"), // CRLF — formato Mi DT
    periodo,
    cantidadTrabajadores: liquidacionesCerradas.length,
    totalHaberesBrutos: Math.round(totalHaberesBrutos),
    totalLiquido: Math.round(totalLiquido),
    omitidosPorBorrador,
  };
}
