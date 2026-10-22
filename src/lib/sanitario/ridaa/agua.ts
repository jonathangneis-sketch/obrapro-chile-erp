/**
 * RIDAA Título III — Diseño y cálculo de instalaciones domiciliarias de agua
 * potable (IDAP). Art. 52: gasto instalado (Anexo 3), gasto máximo probable,
 * medidor, límites de velocidad y presión.
 */
import { TABLA_MEDIDORES, type MedidorRIDAA } from "./tablas";

/** Art. 52 d.a — velocidades máximas. */
export const V_MAX_EXTERIOR_MS = 2.5; // tuberías exteriores y distribución principal
export const V_MAX_INTERIOR_MS = 2.0; // red interior

/**
 * Art. 52 d.a — presión mínima en el artefacto más desfavorable.
 * OJO: en el PDF consolidado del DS 50 la cifra para redes alimentadas desde la
 * matriz está en blanco ("una presión menor a ___ mca"). Se mantiene 4 m.c.a.,
 * el valor que ya usaba el código; confirmar con el texto oficial vigente.
 */
export const P_MIN_ARTEFACTO_MATRIZ_MCA = 4;
/** Art. 52 d.a — abastecimiento por medios mecánicos. */
export const P_MIN_ARTEFACTO_MECANICO_MCA = 7;
/** Art. 52 f — presión mínima de diseño después de la llave de paso aguas abajo del medidor (NCh 2485). */
export const P_MIN_LLAVE_PASO_MCA = 14;

/** Art. 52 b.b — Q.M.P. = 1,7391 · QI^0,6891 (L/min), ramales con grifería corriente. */
export function qmpFormula(qiTotalLmin: number): number {
  if (qiTotalLmin <= 0) return 0;
  return 1.7391 * Math.pow(qiTotalLmin, 0.6891);
}

export interface QMPRIDAA {
  /** gasto instalado ΣQI, L/min */
  qi: number;
  /** gasto máximo probable de diseño, L/min */
  qmp: number;
  nArtefactos: number;
  regla: "SIN_ARTEFACTOS" | "UN_ARTEFACTO" | "DOS_ARTEFACTOS" | "FORMULA";
}

/**
 * Q.M.P. de un conjunto de artefactos con grifería corriente.
 *  - 1 y 2 artefactos: QMP = ΣQI (excepción de NCh 2485, en la que el diseño
 *    no puede ser menor al gasto instalado; la fórmula entrega menos).
 *  - ≥ 3 artefactos: la fórmula del Art. 52 b.b, acotada por arriba por el
 *    gasto instalado (Art. 52 b.d: el máximo de diseño es el gasto instalado) y
 *    por abajo por los dos artefactos de mayor consumo (resguardo de ingeniería,
 *    no exigencia literal del reglamento).
 */
export function qmpRIDAA(qis: number[]): QMPRIDAA {
  const lista = qis.filter((q) => q > 0).sort((a, b) => b - a);
  const qi = lista.reduce((s, q) => s + q, 0);
  const n = lista.length;
  if (n === 0) return { qi: 0, qmp: 0, nArtefactos: 0, regla: "SIN_ARTEFACTOS" };
  if (n === 1) return { qi, qmp: qi, nArtefactos: 1, regla: "UN_ARTEFACTO" };
  if (n === 2) return { qi, qmp: qi, nArtefactos: 2, regla: "DOS_ARTEFACTOS" };
  const f = qmpFormula(qi);
  const piso = lista[0] + lista[1];
  return { qi, qmp: Math.min(qi, Math.max(f, piso)), nArtefactos: n, regla: "FORMULA" };
}

export interface SeleccionMedidor {
  /** null = sobre 38 mm: rige la ficha del fabricante (Art. 52 c.b) */
  diametroMm: number | null;
  medidor: MedidorRIDAA | null;
  porConsumoMm: number | null;
  porQMPMm: number | null;
  segunFabricante: boolean;
  nota: string;
}

/**
 * Art. 52 c.b — el diámetro se obtiene con el consumo máximo diario (m³/día) y,
 * en instalaciones sin estanque, también con el gasto de diseño; "en caso de
 * discordancia se adoptará el mayor".
 */
export function seleccionMedidor(params: {
  consumoDiarioM3?: number;
  qmpLmin?: number;
}): SeleccionMedidor {
  const { consumoDiarioM3, qmpLmin } = params;
  const por = (pred: (m: MedidorRIDAA) => boolean): MedidorRIDAA | null =>
    TABLA_MEDIDORES.find(pred) ?? null;
  const exC = consumoDiarioM3 !== undefined && consumoDiarioM3 > TABLA_MEDIDORES[TABLA_MEDIDORES.length - 1].cM3Dia;
  const exQ = qmpLmin !== undefined && qmpLmin > TABLA_MEDIDORES[TABLA_MEDIDORES.length - 1].qmpMaxLmin;
  const mc = consumoDiarioM3 !== undefined && !exC ? por((m) => m.cM3Dia >= consumoDiarioM3) : null;
  const mq = qmpLmin !== undefined && !exQ ? por((m) => m.qmpMaxLmin >= qmpLmin) : null;
  if (exC || exQ) {
    return {
      diametroMm: null,
      medidor: null,
      porConsumoMm: mc?.diametroMm ?? null,
      porQMPMm: mq?.diametroMm ?? null,
      segunFabricante: true,
      nota: "Sobre 38 mm (C > 20 m³/día o QMP > 333 L/min): usar especificaciones del fabricante.",
    };
  }
  const elegido = [mc, mq].filter((x): x is MedidorRIDAA => x !== null).sort((a, b) => b.diametroMm - a.diametroMm)[0] ?? TABLA_MEDIDORES[0];
  return {
    diametroMm: elegido.diametroMm,
    medidor: elegido,
    porConsumoMm: mc?.diametroMm ?? null,
    porQMPMm: mq?.diametroMm ?? null,
    segunFabricante: false,
    nota:
      mc && mq && mc.diametroMm !== mq.diametroMm
        ? "Discordancia consumo/gasto: se adopta el mayor (Art. 52 c.b)."
        : "",
  };
}

/**
 * Art. 52 c.a — pérdida de carga en el medidor mecánico ≤ 38 mm:
 * K = 0,036 · (QMP / C)²  [m], QMP en L/min y C en m³/día.
 */
export function perdidaMedidorMca(qmpLmin: number, cM3Dia: number): number {
  if (qmpLmin <= 0 || cM3Dia <= 0) return 0;
  return 0.036 * Math.pow(qmpLmin / cM3Dia, 2);
}

/** Art. 52 a — diámetro mínimo de cobre: 13 mm con un artefacto, 19 mm con dos o más de uso simultáneo. */
export function diametroMinimoCobreMm(nArtefactosSimultaneos: number): number {
  return nArtefactosSimultaneos >= 2 ? 19 : 13;
}

export function velocidadMaxMs(esInterior: boolean): number {
  return esInterior ? V_MAX_INTERIOR_MS : V_MAX_EXTERIOR_MS;
}

export function presionMinArtefactoMca(abastecimiento: "MATRIZ" | "MECANICO"): number {
  return abastecimiento === "MECANICO" ? P_MIN_ARTEFACTO_MECANICO_MCA : P_MIN_ARTEFACTO_MATRIZ_MCA;
}

/** Art. 52 c.c — filtro de rejilla antes del medidor en arranques ≥ 50 mm. */
export function requiereFiltroRejilla(diametroArranqueMm: number): boolean {
  return diametroArranqueMm >= 50;
}
