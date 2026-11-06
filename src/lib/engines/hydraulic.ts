/**
 * DETERMINISTIC ENGINEERING ENGINE: HYDRAULIC (NCh 2485 & RIDDA Chile)
 * Standards: NCh 2485 (Water Distribution), RIDDA Compliance
 * Method: Longitud Equivalente (Equivalent Length) for head loss with fittings
 */

import {
  ARTEFACTOS_SANITA,
  TUBERIAS_SANITA,
  medidoresJMAP,
  diametrosTuberiasAP,
} from "../data/sanitaryData";
import { seleccionMedidor, perdidaMedidorMca } from "@/lib/sanitario/ridaa";
import {
  FittingCount,
  calculateTotalEquivalentLength,
  fittingsToBOMItems,
} from "../data/equivalentLengthData";

export type UEH = number; // unidad de equivalencia hidráulica

// ── Límites Normativos NCh 2485 / RIDDA ──────────────────────────────────────
// Fuente: cálculos normativos ObraPro — confirmado por notebook
export const LIMITES_HIDRAULICOS = {
  /** V máxima en red interior (NCh 2485 Art. 5.1.1) */
  velocidadMaxInteriorMs: 2.0,
  /** V máxima en red exterior / arranque (NCh 2485 Art. 5.1.1) */
  velocidadMaxExteriorMs: 2.5,
  /** Presión residual mínima en artefacto (RIDDA Art. 3.3) */
  presionResidualMinMca: 7.0,
  /** Factor longitud equivalente para medidor ≤19mm (NCh 2485 / RIDDA) */
  factorLongEquivalente_19mm: 1.5,
  /** J-MAP máxima permitida (RIDDA Art. 3.2) */
  jmapMaxMca: 5.0,
} as const;

export interface HydraulicInput {
  unidadesConsumo: number; // Corresponde a las unidades de equivalencia hidráulica (UEH) / U.C.F.
  longitudTramo: number; // Metros
  material:
    "Cobre" | "Cobre Tipo L" | "Cobre Tipo K" | "PPR" | "PEX" | "PVC" | "PE";
}

export interface HydraulicResult {
  qmp: number; // Gasto Máximo Probable (L/min)
  qinst: number; // Gasto Instalado (L/min)
  diametroSugeridoMm: number;
  perdidaCargaEstimada: number;
  isValid: boolean;
  warnings: string[];
  normativeReference: string;
}

export interface TramoAP {
  id: string;
  nombre: string;
  nodoOrigen: string;
  nodoDestino: string;
  longitudM: number;
  cotaOrigen: number;
  cotaDestino: number;
  material:
    "Cobre" | "Cobre Tipo L" | "Cobre Tipo K" | "PPR" | "PEX" | "PVC" | "PE";
  diametroNominal: string;
  artefactoId: string; // Artefacto conectado en el nodo destino
  cantidadArtefactos: number; // Cantidad de artefactos conectados en el nodo destino
  fittings?: FittingCount; // Piezas especiales en este tramo (Método Longitud Equivalente)
}

export interface TramoAPResult {
  tramo: TramoAP;
  qmp: number; // Gasto Máximo Probable (L/min)
  uehAcumuladas: number; // Unidades de Equivalencia Hidráulica acumuladas aguas abajo
  velocidad: number; // Velocidad (m/s)
  perdidaCarga: number; // Pérdida de carga en el tramo (m.c.a.)
  presionOrigen: number; // Presión al inicio del tramo (m.c.a.)
  presionDestino: number; // Presión al final del tramo (m.c.a.)
  diametroInteriorMm: number;
  longitudEquivalenteM: number; // Longitud equivalente de piezas especiales (m)
  longitudTotalM: number; // Longitud total = física + equivalente (m)
  isValid: boolean;
  warnings: string[];
  isCriticalRoute: boolean;
}

export interface ArranqueResult {
  diametroMedidorMm: number;
  nombreMedidor: string;
  capacidadMedidorM3Dia: number;
  consumoDiarioLiters: number;
  jmap: number; // Pérdida de carga del medidor (mca)
  jArranque: number; // Pérdida de carga en la tubería de arranque (mca)
  presionUtilInicial: number; // Presión útil inicial (después de medidor y arranque)
  velocidadArranque: number; // Velocidad en el arranque (m/s)
  warnings: string[];
}

/**
 * Diámetro nominal (mm) con que se indexan las tablas de longitud equivalente
 * (13, 19, 25, 32, 38, 50, 63, 75, 110 mm). Los nominales en pulgadas se
 * llevan a esa serie (1/2" → 13, 3/4" → 19, 1" → 25 …); antes se tomaba el
 * primer dígito del texto, así 3/4" se leía como 3 mm y 2" como 2 mm, y toda
 * pieza especial se calculaba con la longitud de 13 mm.
 * Si el texto trae la pulgada entre paréntesis (p. ej. '25 mm (3/4")'), manda
 * la pulgada; si solo trae milímetros, se usan esos milímetros.
 */
const SERIE_PULGADAS_MM: Record<string, number> = {
  "1/2": 13,
  "3/4": 19,
  "1": 25,
  "1 1/4": 32,
  "1 1/2": 38,
  "2": 50,
  "2 1/2": 63,
  "3": 75,
  "4": 110,
};

export function diametroNominalAMm(nominal: string, respaldoMm: number): number {
  const pulgada = nominal.match(/(\d+(?:\s+\d+\/\d+)?|\d+\/\d+)\s*"/);
  if (pulgada) {
    const mm = SERIE_PULGADAS_MM[pulgada[1].replace(/\s+/g, " ").trim()];
    if (mm !== undefined) return mm;
  }
  const milimetros = nominal.match(/(\d+(?:[.,]\d+)?)\s*mm/i);
  if (milimetros) return Math.round(parseFloat(milimetros[1].replace(",", ".")));
  return respaldoMm;
}

export class HydraulicEngine {
  /**
   * Calculates Probable Maximum Flow (QMP) using the deterministic RIDDA formula:
   * QMP = 1.73912 × (ΣQI)^0.68909
   * Ref: NCh 2485 Art. 5.2.1 / RIDDA fórmula determinística
   */
  public static calculateQMP(unidadesConsumo: number): number {
    if (unidadesConsumo <= 0) return 0;
    return 1.7391 * Math.pow(unidadesConsumo, 0.6891);
  }

  /**
   * Método de Longitud Equivalente SIMPLIFICADO para medidores ≤ 19mm.
   * Factor = 1.5 × longitud física.
   * El RIDAA (DS MOP N°50/2002 y anexos codificados en
   * `src/lib/sanitario/ridaa/tablas.ts`) no contiene esta longitud equivalente.
   * Se conserva como simplificación declarada para medidores ≤19mm; no es un
   * valor verificado contra un numeral de NCh 2485.
   * Aplica SOLO si diámetro medidor ≤ 19mm (instalaciones pequeñas).
   */
  public static calcularLongitudEquivalenteSimplificada(
    longitudFisicaM: number,
    diametroMedidorMm: number,
  ): number {
    if (diametroMedidorMm > 19) {
      // Para proyectos grandes usar método por coeficientes K (piezas especiales)
      return longitudFisicaM;
    }
    // Factor 1.5 confirmado por notebook: L_eq = L_real × 1.5
    return longitudFisicaM * LIMITES_HIDRAULICOS.factorLongEquivalente_19mm;
  }

  /**
   * Método de Longitud Equivalente (RIDAA):
   * Calculates the sum of equivalent straight-pipe lengths for all fittings
   * in a segment, given the nominal diameter.
   */
  public static calculateEquivalentLength(
    fittings: FittingCount | undefined,
    diametroNominalMm: number,
  ): number {
    if (!fittings) return 0;
    return calculateTotalEquivalentLength(fittings, diametroNominalMm);
  }

  /**
   * Total length = physical length + equivalent length of fittings.
   * This is used in the Hazen-Williams formula to account for pressure drops
   * caused by special fittings (codos, tees, válvulas).
   */
  public static calculateTotalLength(
    longitudFisicaM: number,
    fittings: FittingCount | undefined,
    diametroNominalMm: number,
  ): number {
    return (
      longitudFisicaM +
      this.calculateEquivalentLength(fittings, diametroNominalMm)
    );
  }

  /**
   * Performs full hydraulic audit of a section (legacy compatibility)
   */
  public static audit(input: HydraulicInput): HydraulicResult {
    const { unidadesConsumo, longitudTramo, material } = input;
    const warnings: string[] = [];

    const qmp = this.calculateQMP(unidadesConsumo);
    const qinst = qmp * 2.5;

    const speedLimit = 2.0; // Red interior
    const flowM3s = qmp / 60 / 1000; // Convert L/min to m3/s
    const areaRequired = flowM3s / speedLimit;
    const internalDiameterM = Math.sqrt((4 * areaRequired) / Math.PI);
    const internalDiameterMm = internalDiameterM * 1000;

    // Commercial Sizing (Simplificado)
    const diameters = [13, 19, 25, 32, 38, 50, 63, 75];
    const suggestedDiameter =
      diameters.find((d) => d >= internalDiameterMm) || 75;

    const roughness =
      material === "Cobre" ||
      material === "Cobre Tipo L" ||
      material === "Cobre Tipo K"
        ? 140
        : 150;
    const headLoss =
      (10.67 * longitudTramo * Math.pow(flowM3s, 1.85)) /
      (Math.pow(roughness, 1.85) * Math.pow(internalDiameterM, 4.87));

    if (headLoss > 5.0) {
      warnings.push(
        `PÉRDIDA_ELEVADA: La pérdida de carga (${headLoss.toFixed(2)} mca) excede los límites recomendados.`,
      );
    }

    return {
      qmp: Number(qmp.toFixed(3)),
      qinst: Number(qinst.toFixed(3)),
      diametroSugeridoMm: suggestedDiameter,
      perdidaCargaEstimada: Number(headLoss.toFixed(4)),
      isValid: warnings.length === 0,
      warnings,
      normativeReference: "RIDDA - Anexo N°3 (MOP Chile)",
    };
  }

  /**
   * Calcula el QMP según el Art 5.2.1 de la NCh 2485 / RIDDA:
   * - 1 artefacto: QMP = QI
   * - 2 artefactos: QMP = Suma de ambos QI
   * - 3 o más artefactos: QMP = 1.7391 * (Suma de todos los QI de la red)^0.6891
   */
  public static calculateQMPNCh2485(fixtures: { qi: number }[]): number {
    if (fixtures.length === 0) return 0;
    if (fixtures.length === 1) return fixtures[0].qi;
    if (fixtures.length === 2) return fixtures[0].qi + fixtures[1].qi;

    const sumQI = fixtures.reduce((sum, item) => sum + item.qi, 0);
    return 1.7391 * Math.pow(sumQI, 0.6891);
  }

  /**
   * Calcula la velocidad en m/s: V = 21.221 * QMP / D_int^2
   */
  public static calculateVelocity(
    qmp: number,
    diametroInteriorMm: number,
  ): number {
    if (diametroInteriorMm <= 0 || qmp <= 0) return 0;
    return (21.221 * qmp) / Math.pow(diametroInteriorMm, 2);
  }

  /**
   * Calcula la pérdida de carga regular usando Hazen-Williams:
   * hf = 10.67 * L * Q^1.85 / (C^1.85 * D^4.87)
   */
  public static calculateHeadLoss(
    qmp: number,
    longitudM: number,
    material:
      "Cobre" | "Cobre Tipo L" | "Cobre Tipo K" | "PPR" | "PEX" | "PVC" | "PE",
    diametroInteriorMm: number,
  ): number {
    if (diametroInteriorMm <= 0 || qmp <= 0 || longitudM <= 0) return 0;

    const roughness =
      material === "Cobre" ||
      material === "Cobre Tipo L" ||
      material === "Cobre Tipo K"
        ? 140
        : 150;
    const flowM3s = qmp / 60 / 1000; // L/min a m3/s
    const diameterM = diametroInteriorMm / 1000; // mm a m

    const headLoss =
      (10.67 * longitudM * Math.pow(flowM3s, 1.85)) /
      (Math.pow(roughness, 1.85) * Math.pow(diameterM, 4.87));

    return headLoss;
  }

  /**
   * Calcula el dimensionamiento de medidor y pérdidas en el arranque
   */
  public static calculateArranque(params: {
    personas: number;
    dotacion: number;
    longitudArranqueM: number;
    materialArranque:
      "Cobre" | "Cobre Tipo L" | "Cobre Tipo K" | "PPR" | "PEX" | "PVC" | "PE";
    totalQMP: number;
    presionRedPublica: number;
  }): ArranqueResult {
    const consumoDiarioLiters = params.personas * params.dotacion;
    const consumoM3 = consumoDiarioLiters / 1000;

    // RIDAA Art. 52 c.b: el diámetro sale del consumo máximo diario (C) y del
    // gasto de diseño (QMP); "en caso de discordancia se adoptará el mayor".
    const sel = seleccionMedidor({
      consumoDiarioM3: consumoM3,
      qmpLmin: params.totalQMP,
    });
    const medidor =
      (sel.diametroMm !== null
        ? medidoresJMAP.find((m) => m.diametroMm === sel.diametroMm)
        : undefined) ?? medidoresJMAP[medidoresJMAP.length - 1];

    // Pérdida del medidor (Art. 52 c.a): K = 0,036·(QMP/C)² — sólo válida hasta 38 mm
    const jmap = perdidaMedidorMca(params.totalQMP, medidor.capacidadM3Dia);

    // Diámetro nominal del arranque según el medidor seleccionado
    let diametroNominal = '1/2"';
    if (medidor.diametroMm === 13) {
      diametroNominal = params.materialArranque.startsWith("Cobre")
        ? '1/2"'
        : params.materialArranque === "PPR"
          ? '20 mm (1/2")'
          : "20 mm";
    } else if (medidor.diametroMm === 19) {
      diametroNominal = params.materialArranque.startsWith("Cobre")
        ? '3/4"'
        : params.materialArranque === "PPR"
          ? '25 mm (3/4")'
          : "25 mm";
    } else if (medidor.diametroMm === 25) {
      diametroNominal = params.materialArranque.startsWith("Cobre")
        ? '1"'
        : params.materialArranque === "PPR"
          ? '32 mm (1")'
          : "32 mm";
    } else if (medidor.diametroMm === 32) {
      diametroNominal = params.materialArranque.startsWith("Cobre")
        ? '1 1/4"'
        : params.materialArranque === "PPR"
          ? '40 mm (1 1/4")'
          : "40 mm";
    } else if (medidor.diametroMm === 40) {
      diametroNominal = params.materialArranque.startsWith("Cobre")
        ? '1 1/2"'
        : params.materialArranque === "PPR"
          ? '50 mm (1 1/2")'
          : "50 mm";
    } else if (medidor.diametroMm === 50) {
      diametroNominal = params.materialArranque.startsWith("Cobre")
        ? '2"'
        : params.materialArranque === "PPR"
          ? '63 mm (2")'
          : "63 mm";
    }

    // Buscar diámetro interior correspondiente
    const tuberia = diametrosTuberiasAP.find(
      (t) =>
        t.material === params.materialArranque &&
        t.diametroNominal === diametroNominal,
    ) ||
      diametrosTuberiasAP.find(
        (t) => t.material === params.materialArranque,
      ) || { diametroInteriorMm: 13.84 };

    const dIntMm = tuberia.diametroInteriorMm;

    // Pérdida de carga de la tubería de arranque usando Hazen-Williams
    const jArranque = this.calculateHeadLoss(
      params.totalQMP,
      params.longitudArranqueM,
      params.materialArranque,
      dIntMm,
    );

    // Velocidad en el arranque (Exterior limit: 2.5 m/s)
    const velocidadArranque = this.calculateVelocity(params.totalQMP, dIntMm);

    // Presión útil después de medidor y arranque
    const presionUtilInicial = params.presionRedPublica - jmap - jArranque;

    const warnings: string[] = [];
    if (jmap > 5.0) {
      warnings.push(
        `JMAP_ELEVADO: Pérdida en medidor (${jmap.toFixed(2)} mca) supera los 5.0 mca permitidos.`,
      );
    }
    if (velocidadArranque > 2.5) {
      warnings.push(
        `VEL_ARRANQUE_ELEVADA: Velocidad en arranque (${velocidadArranque.toFixed(2)} m/s) supera el límite exterior de 2.5 m/s.`,
      );
    }
    if (presionUtilInicial < 7.0) {
      warnings.push(
        `PRESION_INSUFICIENTE_INICIO: Presión útil inicial (${presionUtilInicial.toFixed(2)} mca) es menor a 7 mca (70 kPa).`,
      );
    }

    return {
      diametroMedidorMm: medidor.diametroMm,
      nombreMedidor: medidor.nombre,
      capacidadMedidorM3Dia: medidor.capacidadM3Dia,
      consumoDiarioLiters,
      jmap,
      jArranque,
      presionUtilInicial,
      velocidadArranque,
      warnings,
    };
  }

  /**
   * Ejecuta la auditoría hidráulica completa de la red interior en cadena
   */
  public static auditNetwork(
    tramos: TramoAP[],
    presionInicialMca: number = 15,
  ): TramoAPResult[] {
    if (tramos.length === 0) return [];

    // 1. Construir grafo y encontrar relaciones
    const parentMap = new Map<string, string>(); // nodo -> nodo padre
    const childrenMap = new Map<string, TramoAP[]>(); // nodo -> tramos hijos
    const nodeToTramoMap = new Map<string, TramoAP>(); // nodoDestino -> tramo que llega a él

    tramos.forEach((t) => {
      parentMap.set(t.nodoDestino, t.nodoOrigen);
      nodeToTramoMap.set(t.nodoDestino, t);

      if (!childrenMap.has(t.nodoOrigen)) {
        childrenMap.set(t.nodoOrigen, []);
      }
      childrenMap.get(t.nodoOrigen)!.push(t);
    });

    // Encontrar nodo raíz (el que no es destino de ningún tramo)
    const destinos = new Set(tramos.map((t) => t.nodoDestino));
    const origenes = new Set(tramos.map((t) => t.nodoOrigen));
    let rootNode = "MAP";
    for (const o of origenes) {
      if (!destinos.has(o)) {
        rootNode = o;
        break;
      }
    }

    // 2. Función recursiva para recolectar todos los artefactos aguas abajo de un nodo
    const getDownstreamFixtures = (
      nodo: string,
    ): { qi: number; ueh: number }[] => {
      let fixtures: { qi: number; ueh: number }[] = [];

      // Si el nodo actual tiene un tramo que llega a él, sumamos su artefacto local
      const tramoLlegada = nodeToTramoMap.get(nodo);
      if (tramoLlegada && tramoLlegada.cantidadArtefactos > 0) {
        const artDb = ARTEFACTOS_SANITA.find(
          (a) => a.id === tramoLlegada.artefactoId,
        );
        if (artDb) {
          for (let i = 0; i < tramoLlegada.cantidadArtefactos; i++) {
            fixtures.push({ qi: artDb.qi, ueh: artDb.ueh });
          }
        }
      }

      // Sumar recursivamente los hijos
      const hijos = childrenMap.get(nodo) || [];
      hijos.forEach((hijo) => {
        fixtures = fixtures.concat(getDownstreamFixtures(hijo.nodoDestino));
      });

      return fixtures;
    };

    // 3. Calcular QMP y UEH acumulados para cada tramo
    const tramosCalculados: Omit<
      TramoAPResult,
      "presionOrigen" | "presionDestino" | "isCriticalRoute"
    >[] = [];

    tramos.forEach((t) => {
      // Los artefactos que pasan por este tramo son los conectados en su nodoDestino y aguas abajo
      const downstream = getDownstreamFixtures(t.nodoDestino);

      const qmp = this.calculateQMPNCh2485(downstream);
      const uehAcumuladas = downstream.reduce((sum, item) => sum + item.ueh, 0);

      // Obtener diámetro interior del catálogo
      const tuberia = TUBERIAS_SANITA.find(
        (tub) =>
          tub.material === t.material &&
          tub.diametroNominal === t.diametroNominal,
      );
      // Sin la tubería en el catálogo no hay diámetro interior oficial: se usa
      // 15 mm solo para no cortar la cadena de presiones, y el tramo queda
      // marcado "verificar" (nunca se presenta como cumplimiento).
      const diametroInteriorMm = tuberia ? tuberia.diametroInteriorMm : 15;

      // ── Método de Longitud Equivalente (RIDAA) ──
      // Extract nominal diameter in mm from the diametroNominal string for fitting lookup
      const nominalMmForFittings = diametroNominalAMm(
        t.diametroNominal,
        Math.round(diametroInteriorMm),
      );
      const longitudEquivalenteM = this.calculateEquivalentLength(
        t.fittings,
        nominalMmForFittings,
      );
      const longitudTotalM = this.calculateTotalLength(
        t.longitudM,
        t.fittings,
        nominalMmForFittings,
      );

      const velocidad = this.calculateVelocity(qmp, diametroInteriorMm);
      // Use TOTAL length (physical + equivalent) for head loss — core RIDAA compliance
      const perdidaCarga = this.calculateHeadLoss(
        qmp,
        longitudTotalM,
        t.material,
        diametroInteriorMm,
      );

      const warnings: string[] = [];
      if (!tuberia) {
        warnings.push(
          `VERIFICAR: la tubería ${t.material} ${t.diametroNominal} no figura en el catálogo; el diámetro interior (15 mm) es provisional y el tramo no acredita cumplimiento.`,
        );
      }
      // Velocidad máxima según NCh 2485 Art. 5.1.1 / RIDDA (confirmado cálculos normativos ObraPro)
      const maxVel = LIMITES_HIDRAULICOS.velocidadMaxInteriorMs; // 2.0 m/s interior
      if (velocidad > maxVel) {
        warnings.push(
          `INFRACCIÓN NCh 2485 Art. 5.1.1: Velocidad (${velocidad.toFixed(2)} m/s) supera límite de ${maxVel} m/s en red interior. Aumentar diámetro.`,
        );
      }
      if (velocidad < 0.3 && qmp > 0) {
        warnings.push(
          `VEL_BAJA: Velocidad (${velocidad.toFixed(2)} m/s) puede causar sedimentación. Verificar diseño de la red.`,
        );
      }

      tramosCalculados.push({
        tramo: t,
        qmp,
        uehAcumuladas,
        velocidad,
        perdidaCarga,
        diametroInteriorMm,
        longitudEquivalenteM,
        longitudTotalM,
        isValid: warnings.length === 0,
        warnings,
      });
    });

    // 4. Calcular presiones acumuladas en nodos en cadena (propagación topológica)
    const presionesNodos = new Map<string, number>();
    presionesNodos.set(rootNode, presionInicialMca);

    const resultsMap = new Map<string, TramoAPResult>();

    // Ordenamos topológicamente procesando por niveles desde la raíz
    const queue: string[] = [rootNode];
    while (queue.length > 0) {
      const current = queue.shift()!;
      const hijos = childrenMap.get(current) || [];

      hijos.forEach((t) => {
        const calcData = tramosCalculados.find((c) => c.tramo.id === t.id)!;
        const pOrigen = presionesNodos.get(t.nodoOrigen) ?? presionInicialMca;

        // P_final = P_inicial + (cotaOrigen - cotaDestino) - headLoss
        const deltaCota = t.cotaOrigen - t.cotaDestino;
        const pDestino = pOrigen + deltaCota - calcData.perdidaCarga;

        presionesNodos.set(t.nodoDestino, pDestino);

        if (pDestino < 7.0) {
          calcData.warnings.push(
            `PRESION_INSUFICIENTE: Presión de llegada (${pDestino.toFixed(2)} mca) es menor al límite normativo de 7 mca (70 kPa).`,
          );
        }
        if (pDestino > 50.0) {
          calcData.warnings.push(
            `PRESION_EXCESIVA: Presión de llegada (${pDestino.toFixed(2)} mca) supera el límite máximo de 50 mca (500 kPa).`,
          );
        }

        resultsMap.set(t.id, {
          ...calcData,
          presionOrigen: pOrigen,
          presionDestino: pDestino,
          isCriticalRoute: false,
          isValid: calcData.warnings.length === 0,
        });

        queue.push(t.nodoDestino);
      });
    }

    const finalResults = tramos.map((t) => resultsMap.get(t.id)!);

    // 5. Identificar la Ruta Crítica (camino hasta el nodo con menor presión)
    if (finalResults.length > 0) {
      let minPresion = Infinity;
      let nodoMasDesfavorable = "";

      presionesNodos.forEach((presion, nodo) => {
        if (presion < minPresion) {
          minPresion = presion;
          nodoMasDesfavorable = nodo;
        }
      });

      // Rastrear hacia atrás desde el nodo más desfavorable hasta la raíz
      let curr = nodoMasDesfavorable;
      while (curr !== rootNode && parentMap.has(curr)) {
        const padre = parentMap.get(curr)!;
        const tramoCritico = finalResults.find(
          (r) => r.tramo.nodoOrigen === padre && r.tramo.nodoDestino === curr,
        );
        if (tramoCritico) {
          tramoCritico.isCriticalRoute = true;
        }
        curr = padre;
      }
    }

    return finalResults;
  }
}
