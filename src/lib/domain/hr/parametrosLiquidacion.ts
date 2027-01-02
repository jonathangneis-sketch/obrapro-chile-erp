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
  SIS_VERIFICADO_HASTA,
  TOPES_PENDIENTES_DESDE,
  getTasaSIS,
  periodoSisPosteriorAVerificado,
  resolverJornadaSemanalMaxima,
  resolverTopesPrevisionales,
  topesPendientesDePublicar,
} from "./previredIndicadores";
import { periodoARangoMs } from "./contratoVigente";
import type { ItemLiquidacion } from "./itemsLiquidacion";
import {
  REAJUSTE_AF_PENDIENTE,
  asignacionFamiliarParaLiquidacion,
  type AsignacionFamiliarLiquidacion,
} from "./asignacionFamiliar";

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

/**
 * Reajustes del ingreso mínimo ya previstos por ley cuyo MONTO aún no se
 * conoce. Mientras el período liquidado sea igual o posterior a `desde` y no
 * haya una fila de `HISTORIAL_IMM` con `desde >= ` esta fecha (ni un parámetro
 * vivo exacto de Previred), `estadoIMMPeriodo` devuelve `pendiente_decreto`:
 * el sistema NO inventa el monto — usa el último conocido y avisa.
 *
 * Enero 2027: Ley 21.830 (D.O. 22-06-2026), arts. 1 y 6 — desde el 1-ene-2027
 * el ingreso mínimo se reajusta por la variación acumulada del IPC entre el
 * 1-may y el 31-dic-2026, fijada por decreto "a más tardar el 15-ene-2027".
 * Fuentes: https://www.diariooficial.interior.gob.cl/publicaciones/2026/06/22/44481-B/01/2829298.pdf
 * y https://www.dt.gob.cl/portal/1628/w3-article-60141.html (consulta 2026-12-30:
 * el decreto no existía). Al publicarse: agregar `{ desde: "2027-01", monto }`
 * a `HISTORIAL_IMM` (esto apaga el aviso solo) y subir `IMM_VIGENTE` cuando
 * corresponda. Si nadie lo carga, el aviso se apaga cuando Previred publica las
 * remuneraciones de enero con el monto nuevo (cron de parámetros legales).
 *
 * Julio 2027: la misma ley (art. 7) obliga a enviar en junio un proyecto de
 * ley con otro reajuste desde el 1-jul-2027. No es ley todavía: no se registra.
 */
export const REAJUSTES_IMM_PENDIENTES: readonly {
  desde: string;
  /** Fecha límite legal para cargarlo ("YYYY-MM-DD"). */
  cargarAntes: string;
  descripcion: string;
}[] = [
  {
    desde: "2027-01",
    cargarAntes: "2027-01-15",
    descripcion:
      "Reajuste del ingreso mínimo de enero de 2027 por IPC (Ley 21.830 arts. 1 y 6): el decreto con el monto se publica a más tardar el 15-ene-2027.",
  },
];

export interface EstadoIMMPeriodo {
  /** Monto que se usa: el vigente en el período, o el último conocido si está pendiente. */
  monto: number;
  estado: "cargado" | "pendiente_decreto";
  /** Texto para mostrar al usuario cuando está pendiente. */
  aviso?: string;
}

const MESES_NOMBRE = [
  "enero", "febrero", "marzo", "abril", "mayo", "junio",
  "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre",
];

/** "2027-01" → "enero de 2027". */
function nombrePeriodo(periodo: string): string {
  const [anio, mes] = periodo.split("-").map(Number);
  return `${MESES_NOMBRE[mes - 1] ?? periodo} de ${anio}`;
}

/** "2027-01-15" → "15-01-2027". */
const fechaCorta = (iso: string) => iso.split("-").reverse().join("-");

/**
 * IMM del período con su estado. `parametroVivoExacto` indica que Previred
 * (cron de parámetros vivos) ya tiene una versión EXACTA de ese mes: se toma
 * como cargado aunque `HISTORIAL_IMM` no tenga la fila. Si además se informa
 * el monto que trae esa versión (`montoVivo`), tiene que ser MAYOR que el
 * anterior: una página de enero que todavía muestra el monto de diciembre no
 * es el reajuste (la ley lo manda subir) y el aviso debe seguir encendido.
 */
export function estadoIMMPeriodo(
  periodo: string | undefined,
  parametroVivoExacto = false,
  montoVivo?: number,
): EstadoIMMPeriodo {
  const montoTabla = resolverIMMPeriodo(periodo);
  const vivoReajustado = montoVivo === undefined ? parametroVivoExacto : montoVivo > montoTabla;
  const monto = montoVivo !== undefined && montoVivo > montoTabla ? montoVivo : montoTabla;
  if (!periodo || !/^\d{4}-\d{2}$/.test(periodo)) return { monto, estado: "cargado" };
  for (const r of REAJUSTES_IMM_PENDIENTES) {
    if (periodo < r.desde) continue;
    const cargado =
      vivoReajustado || HISTORIAL_IMM.some((t) => t.desde >= r.desde && periodo >= t.desde);
    if (!cargado) {
      return {
        monto,
        estado: "pendiente_decreto",
        aviso:
          `Valor del ingreso mínimo de ${nombrePeriodo(r.desde)} aún no publicado: el decreto debe salir a más tardar el ` +
          `${fechaCorta(r.cargarAntes)} y rige desde el día 1 de ese mes. Mientras tanto se usa $${monto.toLocaleString("es-CL")}, ` +
          "el anterior: la gratificación legal con tope (4,75 ingresos mínimos al año) puede quedar baja. Espera el " +
          "decreto antes de emitir, o recalcula los borradores cuando salga.",
      };
    }
  }
  return { monto, estado: "cargado" };
}

export type SeveridadAvisoLegal = "bloqueante" | "advertencia" | "info";

export interface AvisoLegal {
  codigo:
    | "imm_pendiente_decreto"
    | "topes_pendientes"
    | "parametros_arrastrados"
    | "parametros_sin_dato"
    | "utm_arrastrada"
    | "cesantia_sin_fecha_ingreso"
    | "reforma_sin_verificar"
    | "sis_sin_verificar"
    | "asignacion_familiar_pendiente_decreto";
  severidad: SeveridadAvisoLegal;
  texto: string;
}

/**
 * Avisos de parámetros legales que deben VERSE al liquidar. Nada de arrastrar
 * en silencio un valor de otro mes: si falta el del período, se dice.
 * `vivos` es lo que devolvió `parametrosParaLiquidacion` para el período
 * (`null` = no hay versión utilizable y se usan las constantes del código).
 */
export function avisosParametrosLegales(params: {
  periodo: string | undefined;
  vivos?: {
    estado: "exacto" | "arrastrado";
    periodoFuente: string;
    /** Renta mínima que trae esa versión: sin reajuste no apaga el aviso de enero. */
    immMensual?: number;
  } | null;
}): AvisoLegal[] {
  const { periodo, vivos } = params;
  const avisos: AvisoLegal[] = [];
  if (!periodo || !/^\d{4}-\d{2}$/.test(periodo)) return avisos;

  const imm = estadoIMMPeriodo(periodo, vivos?.estado === "exacto", vivos?.immMensual);
  if (imm.estado === "pendiente_decreto" && imm.aviso) {
    avisos.push({ codigo: "imm_pendiente_decreto", severidad: "bloqueante", texto: imm.aviso });
  }
  const vivoTraeTopesNuevos = !!vivos && vivos.periodoFuente >= TOPES_PENDIENTES_DESDE;
  if (!vivoTraeTopesNuevos && topesPendientesDePublicar(periodo)) {
    const t = resolverTopesPrevisionales(null, periodo);
    const uf = (n: number) => n.toLocaleString("es-CL", { minimumFractionDigits: 1 });
    avisos.push({
      codigo: "topes_pendientes",
      severidad: "advertencia",
      texto:
        `Topes imponibles de ${TOPES_PENDIENTES_DESDE.slice(0, 4)} aún no publicados: la Superintendencia de Pensiones los informa en ` +
        `enero (provisorios) y en febrero (definitivos). Mientras tanto se usan los del año anterior: ${uf(t.topeImponibleUF)} UF en ` +
        `AFP y salud y ${uf(t.topeCesantiaUF)} UF en cesantía. Solo cambia a quienes ganan sobre el tope.`,
    });
  }
  if (vivos && vivos.estado === "arrastrado") {
    avisos.push({
      codigo: "parametros_arrastrados",
      severidad: "advertencia",
      texto:
        `Los parámetros legales (renta mínima, topes imponibles y tasas AFP) de ${periodo} no están cargados: ` +
        `se está usando la versión de ${vivos.periodoFuente}. Revisa Previred antes de emitir.`,
    });
  } else if (!vivos) {
    avisos.push({
      codigo: "parametros_sin_dato",
      severidad: "info",
      texto:
        `No hay parámetros legales vivos para ${periodo}: se usan los valores fijos del código ` +
        "(pueden estar desactualizados).",
    });
  }
  if (periodoSisPosteriorAVerificado(periodo)) {
    avisos.push({
      codigo: "sis_sin_verificar",
      severidad: "advertencia",
      texto:
        `La tasa SIS de ${periodo} (${(getTasaSIS(periodo) * 100).toFixed(2).replace(".", ",")} %) es la de noviembre 2026: ` +
        `Previred la confirmó solo hasta ${SIS_VERIFICADO_HASTA}. Revisa los indicadores de Previred antes de emitir ` +
        "o declarar; el monto del SIS que va en el archivo Previred puede cambiar.",
    });
  }
  return avisos;
}

// ---------------------------------------------------------------------------
// Trabajador y contrato
// ---------------------------------------------------------------------------

/**
 * Tope de cordura del plan Isapre en UF. Un plan real ronda 2–10 UF y los más
 * caros (familias grandes) no pasan de ~25 UF. Un valor mayor casi seguro es un
 * monto en PESOS guardado en un campo que se lee como UF (la pantalla "Nuevo
 * trabajador" pedía pesos hasta dic-2026): $85.000 × UF ≈ $3.485 millones de
 * cotización de salud en la liquidación y en el archivo Previred.
 */
export const PLAN_ISAPRE_UF_MAXIMO_CORDURA = 40;

/**
 * Plan Isapre en UF si corresponde; `undefined` para Fonasa, sin plan informado
 * o con un valor fuera de lo creíble (se descuenta el 7 % legal, que es lo
 * seguro: nunca se cotiza una cifra absurda en silencio).
 */
export function planIsapreUFDe(
  prevision: string | undefined,
  valorPlanSaludUF: number | undefined,
): number | undefined {
  if ((prevision || "").trim().toLowerCase() !== "isapre") return undefined;
  if (
    typeof valorPlanSaludUF !== "number" ||
    !Number.isFinite(valorPlanSaludUF) ||
    valorPlanSaludUF <= 0 ||
    valorPlanSaludUF > PLAN_ISAPRE_UF_MAXIMO_CORDURA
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
  /** `Trabajador.asignacionFamiliar`: tramo y cargas de la ficha (los mismos que van a Previred). */
  asignacionFamiliar?: { tramo?: string | null; numeroCargas?: number | null } | null;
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
  /** Fecha de ingreso (relación laboral) "YYYY-MM-DD"; con ella el motor decide la regla de cesantía de 11 años. */
  fechaIngresoISO?: string;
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
  /**
   * Haberes no imponibles que se derivan solos: colación y movilización del
   * contrato y la asignación familiar de la ficha (ids `col-contrato`,
   * `mov-contrato`, `asig-familiar`).
   */
  itemsHaberesNoImponiblesContrato: ItemLiquidacion[];
  /** Asignación familiar del período con el tramo y las cargas de la ficha. */
  asignacionFamiliar: AsignacionFamiliarLiquidacion;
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
  const asignacionFamiliar = asignacionFamiliarParaLiquidacion({
    periodo,
    ficha: trabajador.asignacionFamiliar,
    diasRemunerados: diasTrabajados,
    idSufijo: params.idSufijo,
  });
  return {
    periodo,
    fechaIngresoISO: trabajador.fechaIngresoISO,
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
    itemsHaberesNoImponiblesContrato: [
      ...haberesNoImponiblesDelContrato(contrato, diasTrabajados, params.idSufijo),
      ...(asignacionFamiliar.item ? [asignacionFamiliar.item] : []),
    ],
    asignacionFamiliar,
  };
}

/**
 * Aviso visible cuando la liquidación paga asignación familiar con la tabla
 * anterior porque el decreto del reajuste aún no se publica (Ley 21.830 art. 6).
 */
export function avisoAsignacionFamiliar(af: Pick<AsignacionFamiliarLiquidacion, "monto" | "estado">): AvisoLegal[] {
  if (af.monto <= 0 || af.estado !== "pendiente_decreto") return [];
  return [
    {
      codigo: "asignacion_familiar_pendiente_decreto",
      severidad: "advertencia",
      texto:
        `La asignación familiar se calculó con la tabla vigente hasta diciembre 2026: el decreto que reajusta los tramos ` +
        `desde ${REAJUSTE_AF_PENDIENTE.desdePeriodo} aún no está cargado (debe publicarse a más tardar el ` +
        `${REAJUSTE_AF_PENDIENTE.cargarAntes.split("-").reverse().join("-")}). Revisa el monto antes de emitir.`,
    },
  ];
}
