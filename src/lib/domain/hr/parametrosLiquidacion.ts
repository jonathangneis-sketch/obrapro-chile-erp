/**
 * OBRAPRO CHILE — Parámetros de una liquidación que NO se escriben a mano
 *
 * ── Por qué existe (2026-10-08, RRHH etapa 1) ──────────────────────────────
 * El motor (`calcularLiquidacionCompleta`) ya sabía descontar el plan Isapre
 * pactado en UF, valorizar la hora extra con la jornada pactada, aplicar la
 * reforma previsional del período y sumar el costo de la mutualidad real de
 * la empresa. Nadie le pasaba esos datos:
 *
 *   - El plan Isapre de la ficha (`Trabajador.valorPlanSalud`) no llegaba:
 *     a todo trabajador de Isapre se le descontaba el 7% de Fonasa, aunque
 *     su plan costara más. Diferencia que el empleador termina pagando o
 *     que el trabajador reclama (Art. 58 CT: el descuento de salud es el
 *     pactado con la institución).
 *   - La jornada pactada no llegaba: un contrato part-time de 30 h tenía la
 *     hora extra valorizada como si fuera de 42 h.
 *   - El cierre masivo y la importación CSV usaban siempre 30 días, aunque el
 *     trabajador hubiera ingresado el día 20 del mes.
 *   - La tasa adicional de mutualidad era siempre la referencial de
 *     construcción y la CCAF siempre "no afiliada", aunque la empresa tuviera
 *     las suyas.
 *
 * Este módulo resuelve todos esos parámetros desde los datos reales (ficha
 * del trabajador, contrato vigente y perfil de la empresa) en UN solo lugar,
 * para que el modal individual, el cierre masivo y la importación CSV
 * calculen exactamente igual. Funciones puras, sin I/O.
 */
import {
  diasRemunerablesConAusencias,
  type ResumenAusenciasPeriodo,
} from "./ausencias";
import {
  IMM_VIGENTE,
  TASA_MUTUAL_ADICIONAL_CONSTRUCCION_REFERENCIAL,
  TASA_MUTUAL_ADICIONAL_TOPE,
  resolverJornadaSemanalMaxima,
} from "./previredIndicadores";
import { periodoARangoMs } from "./contratoVigente";
import type { ItemLiquidacion } from "./itemsLiquidacion";

// ---------------------------------------------------------------------------
// Empleador
// ---------------------------------------------------------------------------

/** Organismo administrador del seguro de la Ley 16.744. */
export type OrganismoLey16744 = "achs" | "ist" | "museg" | "isl";

export const ORGANISMOS_LEY_16744: {
  valor: OrganismoLey16744;
  etiqueta: string;
}[] = [
  { valor: "achs", etiqueta: "ACHS — Asociación Chilena de Seguridad" },
  { valor: "museg", etiqueta: "Mutual de Seguridad CChC" },
  { valor: "ist", etiqueta: "IST — Instituto de Seguridad del Trabajo" },
  {
    valor: "isl",
    etiqueta: "ISL — Instituto de Seguridad Laboral (sin mutual)",
  },
];

/** Cajas de Compensación de Asignación Familiar vigentes (Ley 18.833). */
export const CAJAS_COMPENSACION: { valor: string; etiqueta: string }[] = [
  { valor: "los_andes", etiqueta: "Caja Los Andes" },
  { valor: "la_araucana", etiqueta: "Caja La Araucana" },
  { valor: "los_heroes", etiqueta: "Caja Los Héroes" },
  { valor: "18_septiembre", etiqueta: "Caja 18 de Septiembre" },
];

export interface ParametrosEmpleador {
  /** Tasa adicional diferenciada (DS 67) como fracción (0,017 = 1,7%). */
  tasaMutualAdicional: number;
  /** false si la empresa no la ha informado y se está usando la referencial de construcción. */
  tasaMutualConocida: boolean;
  organismoLey16744?: OrganismoLey16744;
  afiliadaCCAF: boolean;
  cajaCompensacion?: string;
}

/**
 * Lee un porcentaje escrito por una persona ("1,7", "1.70", "1,7 %") y lo
 * devuelve como fracción. `null` si está vacío o no es un número.
 */
export function porcentajeAFraccion(valor: unknown): number | null {
  if (typeof valor === "number")
    return Number.isFinite(valor) ? valor / 100 : null;
  if (typeof valor !== "string") return null;
  const limpio = valor.replace("%", "").replace(",", ".").trim();
  if (!limpio) return null;
  const n = Number(limpio);
  return Number.isFinite(n) ? n / 100 : null;
}

/**
 * Parámetros previsionales de la empresa a partir del documento de la
 * organización (perfil de empresa). Nunca inventa afiliación a CCAF: si no
 * hay caja informada, no está afiliada.
 */
export function parametrosEmpleadorDesdePerfil(
  perfil: Record<string, unknown> | null | undefined,
): ParametrosEmpleador {
  const p = perfil ?? {};
  const fraccion = porcentajeAFraccion(p.tasaCotizacionAdicional);
  const tasaMutualConocida = fraccion !== null && fraccion >= 0;
  const tasaMutualAdicional = tasaMutualConocida
    ? Math.min(Math.max(fraccion as number, 0), TASA_MUTUAL_ADICIONAL_TOPE)
    : TASA_MUTUAL_ADICIONAL_CONSTRUCCION_REFERENCIAL;

  const organismo =
    typeof p.organismoLey16744 === "string"
      ? p.organismoLey16744.trim().toLowerCase()
      : "";
  const organismoLey16744 = ORGANISMOS_LEY_16744.some(
    (o) => o.valor === organismo,
  )
    ? (organismo as OrganismoLey16744)
    : undefined;

  const caja =
    typeof p.cajaCompensacion === "string" ? p.cajaCompensacion.trim() : "";
  const afiliadaCCAF = CAJAS_COMPENSACION.some((c) => c.valor === caja);

  return {
    tasaMutualAdicional,
    tasaMutualConocida,
    organismoLey16744,
    afiliadaCCAF,
    cajaCompensacion: afiliadaCCAF ? caja : undefined,
  };
}

// ---------------------------------------------------------------------------
// Ingreso mínimo mensual por período
// ---------------------------------------------------------------------------

/**
 * Historial del ingreso mínimo mensual (trabajadores de 18 a 65 años), por
 * mes de entrada en vigencia. La gratificación del Art. 50 se topa con el IMM
 * VIGENTE EN EL PERÍODO liquidado: recalcular hoy una liquidación de marzo
 * con el IMM de mayo sobrestima el tope.
 *
 *   Ley 21.578 → $500.000 desde 01-07-2024
 *   Ley 21.751 → $529.000 desde 01-05-2025 · $539.000 desde 01-01-2026
 *   Ley 21.830 → $553.553 desde 01-05-2026 (= IMM_VIGENTE)
 */
const HISTORIAL_IMM: { desde: string; monto: number }[] = [
  { desde: "2024-07", monto: 500_000 },
  { desde: "2025-05", monto: 529_000 },
  { desde: "2026-01", monto: 539_000 },
  { desde: "2026-05", monto: IMM_VIGENTE },
];

/** IMM vigente en el período "YYYY-MM". Fuera del historial cae al vigente. */
export function resolverIMMPeriodo(periodo: string | undefined): number {
  if (!periodo || !/^\d{4}-\d{2}$/.test(periodo)) return IMM_VIGENTE;
  let monto = IMM_VIGENTE;
  let encontrado = false;
  for (const tramo of HISTORIAL_IMM) {
    if (periodo >= tramo.desde) {
      monto = tramo.monto;
      encontrado = true;
    }
  }
  return encontrado ? monto : IMM_VIGENTE;
}

// ---------------------------------------------------------------------------
// Trabajador y contrato
// ---------------------------------------------------------------------------

/** Plan Isapre en UF si corresponde; `undefined` para Fonasa o sin plan informado (se descuenta el 7%). */
export function planIsapreUFDe(
  prevision: string | undefined,
  valorPlanSaludUF: number | undefined,
): number | undefined {
  if ((prevision || "").trim().toLowerCase() !== "isapre") return undefined;
  if (
    typeof valorPlanSaludUF !== "number" ||
    !Number.isFinite(valorPlanSaludUF) ||
    valorPlanSaludUF <= 0
  )
    return undefined;
  return valorPlanSaludUF;
}

/**
 * Jornada semanal con que se valoriza la hora extra del período.
 *
 * La jornada pactada manda, pero nunca por sobre el máximo legal vigente al
 * cierre del período: la reducción de la Ley 21.561 rebaja por el solo
 * ministerio de la ley los contratos pactados a la jornada máxima anterior
 * (un contrato de 44 h firmado en 2025 es de 42 h desde el 26-04-2026).
 * Jornada exenta (Art. 22 inc. 2°): sin jornada, no hay hora extra →
 * `undefined`, y el motor no paga recargo porque no se informan horas.
 */
export function jornadaSemanalParaPeriodo(
  periodo: string,
  horasPactadas: number | undefined,
  jornadaTipo?: string,
): number | undefined {
  if (jornadaTipo === "exenta") return undefined;
  const rango = periodoARangoMs(periodo);
  if (!rango) return undefined;
  const maxima = resolverJornadaSemanalMaxima(new Date(rango.hasta));
  if (
    typeof horasPactadas === "number" &&
    Number.isFinite(horasPactadas) &&
    horasPactadas > 0
  ) {
    return Math.min(horasPactadas, maxima);
  }
  return maxima;
}

const DIA_MS = 86_400_000;

/**
 * Días a remunerar en el período según la vigencia de la relación laboral.
 * Mes completo = 30 (mes comercial, aunque tenga 28 o 31 días). Si el
 * trabajador ingresa o termina dentro del mes, se cuentan los días
 * calendario efectivamente vigentes, con tope 30. 0 si la relación no
 * alcanza a tocar el período.
 *
 * Fechas en "YYYY-MM-DD".
 */
export function diasRemunerablesEnPeriodo(
  periodo: string,
  fechaIngresoISO?: string,
  fechaTerminoISO?: string,
): number {
  const rango = periodoARangoMs(periodo);
  if (!rango) return 30;
  const aMs = (iso?: string) => {
    if (!iso || !/^\d{4}-\d{2}-\d{2}/.test(iso)) return undefined;
    const [a, m, d] = iso.slice(0, 10).split("-").map(Number);
    return Date.UTC(a, m - 1, d);
  };
  const ingreso = aMs(fechaIngresoISO);
  const termino = aMs(fechaTerminoISO);
  const inicioMes = rango.desde;
  const ultimoDiaMes = rango.hasta - (rango.hasta % DIA_MS); // 00:00 del último día

  const desde =
    ingreso !== undefined && ingreso > inicioMes ? ingreso : inicioMes;
  const hasta =
    termino !== undefined && termino < ultimoDiaMes ? termino : ultimoDiaMes;
  if (hasta < desde) return 0;
  if (desde === inicioMes && hasta === ultimoDiaMes) return 30;
  const dias = Math.round((hasta - desde) / DIA_MS) + 1;
  return Math.min(30, dias);
}

/**
 * Colación y movilización pactadas en el contrato como haberes no
 * imponibles (Art. 41 inc. 2° CT). Se pagan en proporción a los días
 * remunerados: son reembolso de un gasto que solo existe los días en que se
 * trabaja.
 */
export function haberesNoImponiblesDelContrato(
  contrato: { bonoColacion?: number; bonoMovilizacion?: number } | undefined,
  diasRemunerables: number,
  idSufijo = "",
): ItemLiquidacion[] {
  if (!contrato) return [];
  const proporcion = Math.min(1, Math.max(0, diasRemunerables / 30));
  const items: ItemLiquidacion[] = [];
  const colacion = Math.round((contrato.bonoColacion || 0) * proporcion);
  const movilizacion = Math.round(
    (contrato.bonoMovilizacion || 0) * proporcion,
  );
  if (colacion > 0) {
    items.push({
      id: `col-contrato${idSufijo}`,
      tipo: "haber_no_imponible",
      concepto: "Asignación de Colación",
      monto: colacion,
    });
  }
  if (movilizacion > 0) {
    items.push({
      id: `mov-contrato${idSufijo}`,
      tipo: "haber_no_imponible",
      concepto: "Asignación de Movilización",
      monto: movilizacion,
    });
  }
  return items;
}

export interface DatosTrabajadorParaLiquidacion {
  prevision?: string;
  /** `Trabajador.valorPlanSalud`, en UF. */
  valorPlanSalud?: number;
  fechaIngresoISO?: string;
  fechaTerminoISO?: string;
}

export interface DatosContratoParaLiquidacion {
  jornadaTipo?: string;
  jornadaHorasSemanales?: number;
  bonoColacion?: number;
  bonoMovilizacion?: number;
}

export interface ParametrosLiquidacionTrabajador {
  periodo: string;
  /** Días de contrato vigente en el mes, antes de descontar ausencias. */
  diasVigentes: number;
  /** Licencias y permisos del mes que se usaron (ceros si no se informaron). */
  ausencias: Pick<
    ResumenAusenciasPeriodo,
    "diasLicencia" | "diasSinGoce" | "diasPermisoPagado" | "diasNoRemunerados"
  >;
  planIsapreUF?: number;
  jornadaSemanalHoras?: number;
  diasTrabajados: number;
  immMensual: number;
  tasaMutualAdicional: number;
  afiliadaCCAF: boolean;
  itemsHaberesNoImponiblesContrato: ItemLiquidacion[];
}

/** Todo lo que el motor necesita de la ficha, el contrato y la empresa, resuelto de una vez. */
export function parametrosLiquidacionTrabajador(params: {
  periodo: string;
  trabajador: DatosTrabajadorParaLiquidacion;
  contrato?: DatosContratoParaLiquidacion;
  empleador: ParametrosEmpleador;
  idSufijo?: string;
  /**
   * Licencias médicas y permisos del trabajador en el período (ver
   * `resumenAusenciasPeriodo`). La licencia y el permiso sin goce no los
   * remunera el empleador y se descuentan de los días; la colación y la
   * movilización se pagan solo por los días efectivamente remunerados.
   */
  ausencias?: ResumenAusenciasPeriodo;
}): ParametrosLiquidacionTrabajador {
  const { periodo, trabajador, contrato, empleador } = params;
  const diasVigentes = diasRemunerablesEnPeriodo(
    periodo,
    trabajador.fechaIngresoISO,
    trabajador.fechaTerminoISO,
  );
  const ausencias = params.ausencias ?? {
    diasLicencia: 0,
    diasSinGoce: 0,
    diasPermisoPagado: 0,
    diasNoRemunerados: 0,
    tramos: [],
  };
  const diasTrabajados = diasRemunerablesConAusencias(diasVigentes, ausencias);
  return {
    periodo,
    diasVigentes,
    ausencias: {
      diasLicencia: ausencias.diasLicencia,
      diasSinGoce: ausencias.diasSinGoce,
      diasPermisoPagado: ausencias.diasPermisoPagado,
      diasNoRemunerados: ausencias.diasNoRemunerados,
    },
    planIsapreUF: planIsapreUFDe(
      trabajador.prevision,
      trabajador.valorPlanSalud,
    ),
    jornadaSemanalHoras: jornadaSemanalParaPeriodo(
      periodo,
      contrato?.jornadaHorasSemanales,
      contrato?.jornadaTipo,
    ),
    diasTrabajados,
    immMensual: resolverIMMPeriodo(periodo),
    tasaMutualAdicional: empleador.tasaMutualAdicional,
    afiliadaCCAF: empleador.afiliadaCCAF,
    itemsHaberesNoImponiblesContrato: haberesNoImponiblesDelContrato(
      contrato,
      diasTrabajados,
      params.idSufijo,
    ),
  };
}
