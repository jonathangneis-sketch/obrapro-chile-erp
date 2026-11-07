/**
 * RIDAA — Art. 52 b.e: «El cálculo de los diámetros, pérdidas de carga y
 * presiones en cada punto deberá resumirse en forma de cuadro ordenado según
 * tramos de tuberías.»
 *
 * Función pura. Acumula la pérdida POR RECORRIDO desde el arranque hasta cada
 * artefacto (no suma tramos en paralelo) y controla el artefacto más
 * desfavorable.
 *
 * Qué viene del reglamento y qué no:
 *  - Velocidades máximas (2,5 m/s exterior y distribución principal; 2,0 m/s
 *    red interior) y 7 m.c.a. con medios mecánicos: Art. 52 d.a. Deciden.
 *  - La presión mínima desde la matriz está EN BLANCO en el texto oficial
 *    (depende de la NCh 2485): ese caso queda «VERIFICAR», nunca «CUMPLE».
 *  - La fórmula de pérdida de carga la elige el proyectista (Art. 52 d.a):
 *    aquí Hazen-Williams, rotulada como elección del proyectista, no como
 *    fórmula del RIDAA.
 */

import {
  presionMinNormativaArtefactoMca,
  presionMaxNormativaArtefactoMca,
  velocidadMaxMs,
} from "./agua";

export type EstadoCuadro = "CUMPLE" | "NO_CUMPLE" | "VERIFICAR";

/** Coeficiente C de Hazen-Williams por material (valor de proyecto, no del RIDAA). */
export function coefHazenWilliams(material: string): number {
  return material.startsWith("Cobre") ? 140 : 150;
}

/**
 * Pérdida de carga unitaria Hazen-Williams, m.c.a. por metro:
 * j = 10,67 · Q^1,852 / (C^1,852 · D^4,87), con Q en m³/s y D en m.
 * Elección del proyectista (Art. 52 d.a): no es una fórmula impuesta por el RIDAA.
 */
export function perdidaUnitariaHazenWilliams(
  gastoLmin: number,
  diametroInteriorMm: number,
  c: number,
): number {
  if (gastoLmin <= 0 || diametroInteriorMm <= 0 || c <= 0) return 0;
  const q = gastoLmin / 60000;
  const d = diametroInteriorMm / 1000;
  return (10.67 * Math.pow(q, 1.852)) / (Math.pow(c, 1.852) * Math.pow(d, 4.87));
}

export interface TramoAguaCuadro {
  id: string;
  /** nodo aguas arriba (arranque o derivación) */
  desde: string;
  /** nodo aguas abajo (derivación o artefacto) */
  hasta: string;
  longitudRealM: number;
  /** longitud equivalente de accesorios, m (0 si no se informa) */
  longitudEquivalenteM: number;
  /** gasto instalado aguas abajo del tramo (Anexo 3), L/min */
  gastoInstaladoLmin: number;
  /** gasto de diseño del tramo (QMP o el adoptado, Art. 52 b.b/b.d), L/min */
  gastoDisenoLmin: number;
  diametroInteriorMm: number;
  material: string;
  /** true = red interior (2,0 m/s); false = exterior o distribución principal (2,5 m/s) */
  esInterior: boolean;
  /** cota de terreno del nodo «hasta», m */
  cotaTerrenoHastaM: number;
  /** altura del artefacto sobre el terreno en el nodo «hasta», m (0 si no es artefacto) */
  alturaArtefactoM?: number;
}

export interface OrigenAgua {
  /** nodo de arranque (aguas abajo de la llave de paso del medidor) */
  nodo: string;
  cotaTerrenoM: number;
  /** presión disponible en el origen, m.c.a. */
  presionMca: number;
}

export interface FilaCuadroTramo {
  id: string;
  desde: string;
  hasta: string;
  longitudRealM: number;
  longitudEquivalenteM: number;
  longitudTotalM: number;
  gastoInstaladoLmin: number;
  gastoDisenoLmin: number;
  diametroInteriorMm: number;
  velocidadMs: number;
  velocidadMaxMs: number;
  estadoVelocidad: EstadoCuadro;
  /** m.c.a. por metro (Hazen-Williams, elección del proyectista) */
  perdidaUnitaria: number;
  perdidaTramoMca: number;
  perdidaAcumuladaMca: number;
  /** cota piezométrica en el nodo «hasta», m */
  cotaPiezometricaM: number;
  cotaTerrenoM: number;
  /** presión disponible en el nodo «hasta» (sobre el artefacto si lo hay), m.c.a. */
  presionMca: number;
  /** true si el nodo «hasta» es un extremo (artefacto) */
  esArtefacto: boolean;
}

export interface ResumenCuadroTramos {
  recorridoCritico: string[];
  nodoCritico: string | null;
  presionMinimaMca: number | null;
  presionMinNormativaMca: number | null;
  estadoPresion: EstadoCuadro;
  estadoVelocidad: EstadoCuadro;
  estadoGeneral: EstadoCuadro;
  pendientes: string[];
}

export interface CuadroTramosAgua {
  filas: FilaCuadroTramo[];
  resumen: ResumenCuadroTramos;
  /** errores de datos: si hay alguno, no se calculó */
  errores: string[];
}

const VACIO: ResumenCuadroTramos = {
  recorridoCritico: [],
  nodoCritico: null,
  presionMinimaMca: null,
  presionMinNormativaMca: null,
  estadoPresion: "VERIFICAR",
  estadoVelocidad: "VERIFICAR",
  estadoGeneral: "VERIFICAR",
  pendientes: [],
};

export function cuadroTramosAgua(params: {
  origen: OrigenAgua;
  tramos: TramoAguaCuadro[];
  abastecimiento: "MATRIZ" | "MECANICO";
}): CuadroTramosAgua {
  const { origen, tramos, abastecimiento } = params;
  const errores: string[] = [];
  const falla = (): CuadroTramosAgua => ({ filas: [], resumen: { ...VACIO }, errores });

  if (!Number.isFinite(origen.presionMca) || !Number.isFinite(origen.cotaTerrenoM)) {
    errores.push("Origen sin presión o sin cota de terreno.");
  }
  if (tramos.length === 0) errores.push("No hay tramos.");

  const porHasta = new Map<string, TramoAguaCuadro>();
  const hijos = new Map<string, TramoAguaCuadro[]>();
  for (const t of tramos) {
    if (
      ![t.longitudRealM, t.longitudEquivalenteM, t.gastoInstaladoLmin, t.gastoDisenoLmin, t.diametroInteriorMm, t.cotaTerrenoHastaM].every(Number.isFinite) ||
      t.longitudRealM < 0 || t.longitudEquivalenteM < 0 || t.gastoDisenoLmin < 0 || t.diametroInteriorMm <= 0
    ) {
      errores.push(`Tramo ${t.id}: datos numéricos inválidos.`);
      continue;
    }
    if (t.desde === t.hasta) errores.push(`Tramo ${t.id}: desde y hasta son el mismo nodo.`);
    if (porHasta.has(t.hasta)) {
      errores.push(`Nodo ${t.hasta} llega por más de un tramo: la red es una malla; el cuadro solo admite red ramificada.`);
      continue;
    }
    porHasta.set(t.hasta, t);
    hijos.set(t.desde, [...(hijos.get(t.desde) ?? []), t]);
  }
  if (porHasta.has(origen.nodo)) errores.push(`El origen ${origen.nodo} no puede ser el extremo de un tramo.`);
  if (errores.length) return falla();

  const filas: FilaCuadroTramo[] = [];
  const visitados = new Set<string>([origen.nodo]);
  const piezoOrigen = origen.cotaTerrenoM + origen.presionMca;

  // Recorrido en profundidad desde el origen, acumulando por recorrido.
  const recorrer = (nodo: string, acumulada: number, ruta: string[]): void => {
    for (const t of hijos.get(nodo) ?? []) {
      if (visitados.has(t.hasta)) {
        errores.push(`Ciclo detectado en el nodo ${t.hasta}.`);
        return;
      }
      visitados.add(t.hasta);
      const longitudTotal = t.longitudRealM + t.longitudEquivalenteM;
      const j = perdidaUnitariaHazenWilliams(t.gastoDisenoLmin, t.diametroInteriorMm, coefHazenWilliams(t.material));
      const perdida = j * longitudTotal;
      const acum = acumulada + perdida;
      const piezo = piezoOrigen - acum;
      const alturaArt = t.alturaArtefactoM ?? 0;
      const presion = piezo - (t.cotaTerrenoHastaM + alturaArt);
      const area = Math.PI * Math.pow(t.diametroInteriorMm / 2000, 2);
      const v = t.gastoDisenoLmin / 60000 / area;
      const vMax = velocidadMaxMs(t.esInterior);
      const esArt = !(hijos.get(t.hasta)?.length);
      filas.push({
        id: t.id,
        desde: t.desde,
        hasta: t.hasta,
        longitudRealM: t.longitudRealM,
        longitudEquivalenteM: t.longitudEquivalenteM,
        longitudTotalM: longitudTotal,
        gastoInstaladoLmin: t.gastoInstaladoLmin,
        gastoDisenoLmin: t.gastoDisenoLmin,
        diametroInteriorMm: t.diametroInteriorMm,
        velocidadMs: v,
        velocidadMaxMs: vMax,
        estadoVelocidad: v <= vMax + 1e-9 ? "CUMPLE" : "NO_CUMPLE",
        perdidaUnitaria: j,
        perdidaTramoMca: perdida,
        perdidaAcumuladaMca: acum,
        cotaPiezometricaM: piezo,
        cotaTerrenoM: t.cotaTerrenoHastaM,
        presionMca: presion,
        esArtefacto: esArt,
      });
      recorrer(t.hasta, acum, [...ruta, t.id]);
    }
  };
  recorrer(origen.nodo, 0, []);

  if (visitados.size !== porHasta.size + 1) {
    errores.push("Hay tramos desconectados del origen.");
  }
  if (errores.length) return falla();

  // Artefacto más desfavorable = menor presión entre los extremos de la red.
  const extremos = filas.filter((f) => f.esArtefacto);
  const critico = extremos.reduce<FilaCuadroTramo | null>(
    (m, f) => (m === null || f.presionMca < m.presionMca ? f : m),
    null,
  );
  const ruta: string[] = [];
  if (critico) {
    let id: string | undefined = critico.hasta;
    while (id !== undefined && id !== origen.nodo) {
      const t = porHasta.get(id);
      if (!t) break;
      ruta.unshift(t.id);
      id = t.desde;
    }
  }

  // Mínimo: 7 m.c.a. con medios mecánicos (Art. 52 d.a) y 4 m.c.a. desde la
  // matriz (NCh 2485 §5.6.1). Máximo: 50 m.c.a. sólo con elevación mecánica
  // (NCh 2485 §5.6.2); desde la matriz la norma no fija cifra.
  const minNorm = presionMinNormativaArtefactoMca(abastecimiento);
  const maxNorm = presionMaxNormativaArtefactoMca(abastecimiento);
  const pendientes: string[] = [];
  let estadoPresion: EstadoCuadro;
  if (!critico) {
    estadoPresion = "VERIFICAR";
  } else {
    estadoPresion = critico.presionMca >= minNorm - 1e-9 ? "CUMPLE" : "NO_CUMPLE";
  }
  const presionMaxArtefactos = extremos.reduce<number | null>(
    (m, f) => (m === null || f.presionMca > m ? f.presionMca : m),
    null,
  );
  if (maxNorm !== null && presionMaxArtefactos !== null && presionMaxArtefactos > maxNorm + 1e-9) {
    estadoPresion = "NO_CUMPLE";
    pendientes.push(
      `Presión máxima en artefacto ${presionMaxArtefactos.toFixed(2)} m.c.a. > ${maxNorm} m.c.a. con elevación mecánica (NCh 2485 §5.6.2): instalar reguladora de presión.`,
    );
  } else if (maxNorm === null) {
    pendientes.push(
      "Presión máxima desde la matriz: la NCh 2485 no fija cifra; el RIDAA (Art. 84 l) la remite a la máxima aceptable por el artefacto. Confirmar contra la ficha del fabricante.",
    );
  }
  const estadoVelocidad: EstadoCuadro = filas.some((f) => f.estadoVelocidad === "NO_CUMPLE") ? "NO_CUMPLE" : "CUMPLE";
  const estadoGeneral: EstadoCuadro =
    estadoPresion === "NO_CUMPLE" || estadoVelocidad === "NO_CUMPLE"
      ? "NO_CUMPLE"
      : estadoPresion === "VERIFICAR"
        ? "VERIFICAR"
        : "CUMPLE";
  pendientes.push("Fórmula de pérdida de carga: Hazen-Williams, elegida por el proyectista (Art. 52 d.a); el RIDAA no impone una.");

  return {
    filas,
    errores,
    resumen: {
      recorridoCritico: ruta,
      nodoCritico: critico?.hasta ?? null,
      presionMinimaMca: critico?.presionMca ?? null,
      presionMinNormativaMca: minNorm,
      estadoPresion,
      estadoVelocidad,
      estadoGeneral,
      pendientes,
    },
  };
}
