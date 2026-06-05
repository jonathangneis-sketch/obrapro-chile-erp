/**
 * MOTOR FÓRMULA 2 DS66 — Cálculo de Pérdida de Presión Gas
 * Estándar: DS N°66/2007 (SEC Chile) — Renouard / Lacey para Baja Presión
 *
 * Fórmula: ΔP [Pa] = K × (Q^1.82 / D^4.82) × L
 * Donde:
 *   K = 232 × d_relativo (densidad relativa del gas respecto al aire)
 *   Q = caudal en m³/h
 *   D = diámetro interior tubería en mm
 *   L = longitud equivalente en m
 *
 * Límites DS66 Art.72:
 *   GLP/GC: ΔP_acumulada ≤ 150 Pa
 *   GN:     ΔP_acumulada ≤ 120 Pa
 */

export type TipoGasDS66 = "GLP" | "GN" | "GC";

const DENSIDAD_RELATIVA: Record<TipoGasDS66, number> = {
  GLP: 1.52,  // Gas Licuado de Petróleo — más denso que el aire
  GN:  0.60,  // Gas Natural — menos denso que el aire
  GC:  0.80,  // Gas de Ciudad
};

const LIMITE_PA: Record<TipoGasDS66, number> = {
  GLP: 150,  // DS66 Art.72
  GN:  120,  // DS66 Art.72
  GC:  150,  // DS66 Art.72
};

export interface NodoGas {
  id:             string;    // identificador del nodo
  nombre:         string;    // descripción del tramo/nodo
  caudalM3h:      number;    // caudal consumido en ESTE nodo/artefacto
  longitudFisicaM: number;   // longitud física de tubería al nodo
  diamMm:         number;    // diámetro interior de tubería (mm)
  factorLongEq?:  number;    // factor longitud equivalente por accesorios (default 1.0)
}

export interface ResultadoNodo {
  id:                    string;
  nombre:                string;
  caudalActualM3h:       number;    // caudal circulando en el tramo
  longitudEquivalenteM:  number;    // L física × factor accesorios
  perdidaTramoPA:        number;    // ΔP de este tramo
  perdidaAcumuladaPA:    number;    // ΔP desde origen
  cumpleTramo:           boolean;
  cumpleAcumulado:       boolean;
}

export interface ResultadoFormulaDS66 {
  tipoGas:               TipoGasDS66;
  limitePa:              number;
  K:                     number;         // coeficiente Renouard
  nodosResultado:        ResultadoNodo[];
  perdidaTotalPa:        number;         // ΔP acumulada total (tramo más desfavorable)
  cumpleTotal:           boolean;
  nodoMasDesfavorable:   string;
  advertencias:          string[];
}

export class MotorFormulaDS66 {
  /**
   * Calcula pérdida de presión nodo a nodo descontando potencia.
   * Los nodos se recorren en orden: origen → artefacto más alejado.
   * En cada nodo se descuenta el caudal consumido por el artefacto de ese nodo.
   */
  static calcularPerdida(
    nodos:    NodoGas[],
    tipoGas:  TipoGasDS66
  ): ResultadoFormulaDS66 {
    const advertencias: string[] = [];
    const d = DENSIDAD_RELATIVA[tipoGas];
    const limitePa = LIMITE_PA[tipoGas];
    const K = 232 * d;

    if (nodos.length === 0) {
      return {
        tipoGas, limitePa, K,
        nodosResultado: [],
        perdidaTotalPa: 0,
        cumpleTotal: true,
        nodoMasDesfavorable: "",
        advertencias: ["Sin nodos definidos."],
      };
    }

    let caudalActual = nodos.reduce((sum, n) => sum + n.caudalM3h, 0);
    let perdidaAcumulada = 0;
    const resultados: ResultadoNodo[] = [];

    for (const nodo of nodos) {
      const Lequiv = nodo.longitudFisicaM * (nodo.factorLongEq ?? 1.0);
      const Q = caudalActual;
      const D = nodo.diamMm;

      // ΔP = K × (Q^1.82 / D^4.82) × L
      const perdidaTramo = (D > 0 && Q > 0)
        ? K * (Math.pow(Q, 1.82) / Math.pow(D, 4.82)) * Lequiv
        : 0;

      perdidaAcumulada += perdidaTramo;

      // Validaciones
      if (D <= 0)  advertencias.push(`Nodo ${nodo.nombre}: diámetro = 0 mm, verificar.`);
      if (Q <= 0)  advertencias.push(`Nodo ${nodo.nombre}: caudal = 0 m³/h, verificar.`);

      resultados.push({
        id:                    nodo.id,
        nombre:                nodo.nombre,
        caudalActualM3h:       Math.round(Q * 10000) / 10000,
        longitudEquivalenteM:  Math.round(Lequiv * 100) / 100,
        perdidaTramoPA:        Math.round(perdidaTramo * 100) / 100,
        perdidaAcumuladaPA:    Math.round(perdidaAcumulada * 100) / 100,
        cumpleTramo:           perdidaTramo <= limitePa,
        cumpleAcumulado:       perdidaAcumulada <= limitePa,
      });

      // Descontar caudal del artefacto de este nodo para siguiente tramo
      caudalActual = Math.max(0, caudalActual - nodo.caudalM3h);
    }

    const perdidaMax = Math.max(...resultados.map(r => r.perdidaAcumuladaPA));
    const nodoMasDesfav = resultados.find(r => r.perdidaAcumuladaPA === perdidaMax)?.nombre ?? "";

    if (perdidaMax > limitePa) {
      advertencias.push(
        `Pérdida acumulada (${perdidaMax.toFixed(1)} Pa) supera límite DS66 (${limitePa} Pa). Reducir tramos o aumentar diámetros.`
      );
    }

    return {
      tipoGas,
      limitePa,
      K: Math.round(K * 100) / 100,
      nodosResultado:        resultados,
      perdidaTotalPa:        perdidaMax,
      cumpleTotal:           perdidaMax <= limitePa,
      nodoMasDesfavorable:   nodoMasDesfav,
      advertencias,
    };
  }

  /**
   * Cálculo simplificado para un solo tramo (sin nodos en cascada)
   */
  static calcularTramoSimple(params: {
    caudalM3h: number;
    diamMm:    number;
    longitudM: number;
    tipoGas:   TipoGasDS66;
    factorLongEq?: number;
  }): { perdidaPa: number; cumple: boolean; limitePa: number; K: number } {
    const { caudalM3h, diamMm, longitudM, tipoGas, factorLongEq = 1.0 } = params;
    const d       = DENSIDAD_RELATIVA[tipoGas];
    const K       = 232 * d;
    const limitePa = LIMITE_PA[tipoGas];
    const Lequiv  = longitudM * factorLongEq;

    const perdidaPa = (diamMm > 0 && caudalM3h > 0)
      ? K * (Math.pow(caudalM3h, 1.82) / Math.pow(diamMm, 4.82)) * Lequiv
      : 0;

    return {
      perdidaPa: Math.round(perdidaPa * 100) / 100,
      cumple:    perdidaPa <= limitePa,
      limitePa,
      K: Math.round(K * 100) / 100,
    };
  }
}
