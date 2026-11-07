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
 * Presión mínima en el artefacto más desfavorable, red alimentada desde la
 * matriz (red pública): 4 m.c.a.
 *
 * Fuente: NCh 2485.Of2000 §5.6.1 (texto del INN, verificado el 7-nov-2026). El
 * RIDAA (DS 50, Art. 52 d.a) deja la cifra en blanco —«una presión menor a ___
 * mca para IDAP alimentadas desde la matriz»— y remite a esa norma.
 */
export const P_MIN_ARTEFACTO_MATRIZ_MCA = 4;
/** Art. 52 d.a (DS 50) y NCh 2485 §5.6.2 — abastecimiento por medios mecánicos (elevación): 7 m.c.a. */
export const P_MIN_ARTEFACTO_MECANICO_MCA = 7;
/**
 * Presión máxima con elevación mecánica: 50 m.c.a. (NCh 2485.Of2000 §5.6.2, que
 * además pide no superar la máxima aceptada por cualquier artefacto). Desde la
 * red pública la norma no fija cifra máxima.
 */
export const P_MAX_ELEVACION_MECANICA_MCA = 50;
/**
 * Art. 52 f (DS 50) y NCh 2485.Of2000 §4.1.1 — presión mínima de diseño del
 * prestador después de la llave de paso aguas abajo del medidor: 14 m.c.a.
 */
export const P_MIN_LLAVE_PASO_MCA = 14;

/** Art. 52 b.b — Q.M.P. = 1,7391 · QI^0,6891 (L/min), ramales con grifería corriente. */
export function qmpFormula(qiTotalLmin: number): number {
  if (qiTotalLmin <= 0) return 0;
  return 1.7391 * Math.pow(qiTotalLmin, 0.6891);
}

export interface QMPRIDAA {
  /** gasto instalado ΣQI, L/min */
  qi: number;
  /**
   * GASTO DE DISEÑO adoptado, L/min (Art. 52 b.d). El nombre `qmp` es histórico
   * y lo siguen leyendo el medidor, el verificador y el motor; NO es siempre el
   * QMP de la fórmula: ver `qmpFormula`. Para mostrar, usar `gastoDiseno`.
   */
  qmp: number;
  /** Q.M.P. por la fórmula del Art. 52 b.b (grifería corriente), L/min. */
  qmpFormula: number;
  /** Gasto de diseño adoptado, L/min (mismo valor que `qmp`). */
  gastoDiseno: number;
  /** En qué se apoya el gasto de diseño. */
  baseDiseno: "SIN_ARTEFACTOS" | "FORMULA" | "GASTO_INSTALADO" | "PISO_DOS_MAYORES";
  /**
   * true cuando el gasto de diseño difiere del Q.M.P. de la fórmula. El Art. 52
   * b.d lo permite, pero su valor debe justificarlo el proyectista y su máximo
   * (el gasto instalado) debe ser aceptado en forma expresa por el prestador y
   * quedar anotado en el plano.
   */
  difiereDelQMP: boolean;
  /** Pendientes que la memoria debe mostrar (vacío si el diseño usa el QMP). */
  pendientes: string[];
  nArtefactos: number;
  regla: "SIN_ARTEFACTOS" | "UN_ARTEFACTO" | "DOS_ARTEFACTOS" | "FORMULA";
}

const EPS_Q = 1e-9;

/**
 * Gasto de diseño de un conjunto de artefactos con grifería corriente.
 *
 *  - Q.M.P. (Art. 52 b.b) = 1,7391 · QI^0,6891, solo ramales con grifería
 *    corriente (con válvulas automáticas rige el fabricante, b.c).
 *  - Gasto de diseño (Art. 52 b.d): «se podrá emplear un gasto de diseño
 *    diferente al gasto máximo probable. Su valor mínimo deberá ser debidamente
 *    justificado por el proyectista y su máximo corresponderá al gasto
 *    instalado, el que deberá ser aceptado en forma expresa por el Prestador,
 *    todo lo cual quedará establecido en el plano del proyecto».
 *
 * Reglas aplicadas aquí:
 *  - 1 y 2 artefactos: gasto de diseño = ΣQI (el máximo que admite b.d; la
 *    fórmula entrega menos que el consumo de esos artefactos usados a la vez).
 *  - ≥ 3 artefactos: QMP de la fórmula, con piso igual a los dos artefactos de
 *    mayor consumo (resguardo de ingeniería; NO es exigencia literal del
 *    reglamento) y tope en el gasto instalado.
 * Cada vez que el gasto de diseño difiere del QMP queda un pendiente explícito.
 */
export function qmpRIDAA(qis: number[]): QMPRIDAA {
  const lista = qis.filter((q) => q > 0).sort((a, b) => b - a);
  const qi = lista.reduce((s, q) => s + q, 0);
  const n = lista.length;
  if (n === 0) {
    return {
      qi: 0, qmp: 0, qmpFormula: 0, gastoDiseno: 0, baseDiseno: "SIN_ARTEFACTOS",
      difiereDelQMP: false, pendientes: [], nArtefactos: 0, regla: "SIN_ARTEFACTOS",
    };
  }
  const f = qmpFormula(qi);
  let diseno: number;
  let base: QMPRIDAA["baseDiseno"];
  let regla: QMPRIDAA["regla"];
  if (n <= 2) {
    diseno = qi;
    base = "GASTO_INSTALADO";
    regla = n === 1 ? "UN_ARTEFACTO" : "DOS_ARTEFACTOS";
  } else {
    const piso = lista[0] + lista[1];
    regla = "FORMULA";
    const sinTope = Math.max(f, piso);
    if (qi < sinTope - EPS_Q) {
      diseno = qi;
      base = "GASTO_INSTALADO";
    } else if (piso > f + EPS_Q) {
      diseno = piso;
      base = "PISO_DOS_MAYORES";
    } else {
      diseno = f;
      base = "FORMULA";
    }
  }
  const difiere = Math.abs(diseno - f) > EPS_Q;
  const pendientes: string[] = [];
  if (difiere) {
    pendientes.push(
      `Gasto de diseño ${diseno.toFixed(1)} L/min distinto del QMP ${f.toFixed(1)} L/min (Art. 52 b.d): el proyectista debe justificarlo.`,
    );
    pendientes.push(
      "Aceptación expresa del prestador (empresa sanitaria) del gasto de diseño, y anotarlo en el plano (Art. 52 b.d).",
    );
  }
  return {
    qi, qmp: diseno, qmpFormula: f, gastoDiseno: diseno, baseDiseno: base,
    difiereDelQMP: difiere, pendientes, nArtefactos: n, regla,
  };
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

/**
 * Presión mínima en el artefacto más desfavorable: 7 m.c.a. con medios mecánicos
 * (Art. 52 d.a) y 4 m.c.a. desde la matriz (NCh 2485 §5.6.1).
 */
export function presionMinArtefactoMca(abastecimiento: "MATRIZ" | "MECANICO"): number {
  return abastecimiento === "MECANICO" ? P_MIN_ARTEFACTO_MECANICO_MCA : P_MIN_ARTEFACTO_MATRIZ_MCA;
}

/**
 * Presión mínima normativa que decide cumple / no cumple. Ambas cifras tienen
 * fuente: 7 m.c.a. con medios mecánicos (Art. 52 d.a) y 4 m.c.a. desde la matriz
 * (NCh 2485 §5.6.1).
 */
export function presionMinNormativaArtefactoMca(abastecimiento: "MATRIZ" | "MECANICO"): number {
  return presionMinArtefactoMca(abastecimiento);
}

/**
 * Presión máxima normativa: 50 m.c.a. con elevación mecánica (NCh 2485 §5.6.2).
 * Desde la matriz la norma no fija cifra: devuelve `null` (queda «verificar»,
 * no se declara incumplimiento).
 */
export function presionMaxNormativaArtefactoMca(abastecimiento: "MATRIZ" | "MECANICO"): number | null {
  return abastecimiento === "MECANICO" ? P_MAX_ELEVACION_MECANICA_MCA : null;
}

/** Art. 52 c.c — filtro de rejilla antes del medidor en arranques ≥ 50 mm. */
export function requiereFiltroRejilla(diametroArranqueMm: number): boolean {
  return diametroArranqueMm >= 50;
}
