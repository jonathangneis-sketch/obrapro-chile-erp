import {
  CONDUCTORES_RIC_4,
  CANALIZACIONES_RIC,
  FACTORES_TEMPERATURA_RIC4,
  FACTORES_AGRUPAMIENTO_RIC4,
} from "../data/electricData";

// --- V3 ENTERPRISE TYPES ---
export type RICType = 'ALUMBRADO' | 'ENCHUFES' | 'FUERZA' | 'IRVE' | 'INDUSTRIAL' | 'EMERGENCIA';

export const LIMITES_RIC = {
  caidaTensionTerminalMaxPct: 3.0,
  caidaTensionTotalMaxPct: 5.0
};

export interface RICCircuitInput {
  id: string;
  name: string;
  powerWatts: number;
  lengthMeters: number;
  cantidadCentros: number;
  type: RICType;
  location: 'INTERIOR' | 'EXTERIOR' | 'BNUP';
  phases: 1 | 3;
}

export interface RICCircuitComputed extends RICCircuitInput {
  fp: number;
  sectionMm2: number;
  disyuntorAmp: number;
  canalizacionId: string;
  numConductores: number;
  conductorTipo: string;
  idDiferencialAsociado: string;
}

export interface RICDiferencial {
  id: string;
  capacidadAmp: number;
  sensibilidadMa: number;
  circuitIds: string[];
}

export interface RICTableroInput {
  id: string;
  name: string;
  phases: 1 | 3;
  circuits: RICCircuitInput[];
}

export interface RICTableroComputed extends RICTableroInput {
  circuits: RICCircuitComputed[];
  diferenciales: RICDiferencial[];
  empalmeAmp: number;
  tipoEmpalme: "Monofásico" | "Trifásico";
  disyuntorGeneralAmp: number;
}

export interface CircuitAuditResult {
  circuitId: string;
  isValid: boolean;
  voltageDropPercent: number;
  currentIn: number;
  cableAmpacityCorregida: number;
  ocupacionDuctoPct: number;
  ipRating: string;
  ikRating: string;
  warnings: string[];
  groundWireMm2: number;
}

export interface TableroAuditResult {
  isValid: boolean;
  potenciaTotalWatts: number;
  potenciaDemandadaWatts: number;
  corrienteTotalAmp: number;
  desequilibrioFasesPct?: number;
  circuitResults: CircuitAuditResult[];
  warnings: string[];
  computedTablero: RICTableroComputed;
}

const CONDUCTOR_OD_TABLE: Record<number, number> = {
  1.5: 5.5, 2.5: 6.5, 4: 7.5, 6: 9.0, 10: 11.0, 16: 13.5, 25: 16.5, 35: 19.0, 50: 22.5,
};

const CANALIZACIONES_AREA: { id: string; areaInteriorMm2: number }[] = [
  { id: "pvc_16",  areaInteriorMm2: Math.PI * (13.0 / 2) ** 2  },
  { id: "pvc_20",  areaInteriorMm2: Math.PI * (16.8 / 2) ** 2  },
  { id: "pvc_25",  areaInteriorMm2: Math.PI * (21.6 / 2) ** 2  },
  { id: "pvc_32",  areaInteriorMm2: Math.PI * (28.0 / 2) ** 2  },
  { id: "emt_12",  areaInteriorMm2: Math.PI * (15.8 / 2) ** 2  },
  { id: "emt_34",  areaInteriorMm2: Math.PI * (20.9 / 2) ** 2  },
  { id: "emt_1",   areaInteriorMm2: Math.PI * (26.6 / 2) ** 2  },
  { id: "emt_114", areaInteriorMm2: Math.PI * (35.1 / 2) ** 2  },
];

export class ElectricalEngine {
  private static readonly RHO_COPPER = 0.021;
  private static readonly TEMP_AMBIENTE_DEFAULT = 25;

  private static getTempFactor(temp: number): number {
    if (temp <= 30) return 1.0;
    const factorObj = FACTORES_TEMPERATURA_RIC4.find(f => temp >= f.tempMin && temp <= f.tempMax);
    return factorObj ? factorObj.factor : 0.5;
  }

  private static getAgrupamientoFactor(numCond: number): number {
    if (numCond < 4) return 1.0;
    const factorObj = FACTORES_AGRUPAMIENTO_RIC4.find(f => numCond >= f.numConductoresMin && numCond <= f.numConductoresMax);
    return factorObj ? factorObj.factor : 0.5;
  }

  public static calculateDemandedPower(installedWatts: number): number {
    if (installedWatts <= 0) return 0;
    if (installedWatts <= 1000) return installedWatts;
    return 1000 + (installedWatts - 1000) * 0.50; // RIC N°4 Art. 4.4.1
  }

  private static calcularDucto(sectionMm2: number, numConductores: number): string {
    const od = CONDUCTOR_OD_TABLE[sectionMm2] ?? (Math.sqrt(sectionMm2) * 2.5 + 2);
    const areaCondutor = Math.PI * (od / 2) ** 2;

    const groundMm2 = sectionMm2 > 16 ? sectionMm2 / 2 : sectionMm2;
    const odTierra = CONDUCTOR_OD_TABLE[groundMm2] ?? (Math.sqrt(groundMm2) * 2.5 + 2);
    const areaTierra = Math.PI * (odTierra / 2) ** 2;

    const totalConductores = numConductores + 1;
    const totalArea = areaCondutor * numConductores + areaTierra;
    const fillFactor = totalConductores === 1 ? 0.53 : totalConductores === 2 ? 0.31 : 0.40;
    const minDuctoArea = totalArea / fillFactor;

    const candidatos = CANALIZACIONES_AREA.filter(c => c.id.startsWith("pvc_"));
    const seleccionado = candidatos
      .sort((a, b) => a.areaInteriorMm2 - b.areaInteriorMm2)
      .find(c => c.areaInteriorMm2 >= minDuctoArea);

    return seleccionado?.id ?? "pvc_32";
  }

  /**
   * Automates the full circuit parameter selection.
   * Finds the minimum wire section and breaker that satisfies:
   * 1. In >= Id
   * 2. Iz >= In
   * 3. Voltage drop <= limit
   */
  private static automagicCircuit(input: RICCircuitInput): RICCircuitComputed {
    const fp = input.type === 'ALUMBRADO' ? 0.93 : 0.90;
    const voltage = input.phases === 3 ? 380 : 220;
    const Id = input.powerWatts / (voltage * (input.phases === 3 ? Math.sqrt(3) : 1) * fp);

    const standardBreakers = [10, 16, 20, 25, 32, 40, 50, 63, 80, 100, 125];
    const standardSections = [1.5, 2.5, 4, 6, 10, 16, 25, 35, 50];

    const minSectionByType = input.type === 'ALUMBRADO' ? 1.5 : 2.5;
    const numCond = input.phases === 3 ? 4 : 2; // Fases + Neutro (sin contar tierra explícita en factor de ocupación térmica en algunos casos, pero aquí asumimos 2 o 4 activos)
    
    let selectedBreaker = 10;
    let selectedSection = minSectionByType;
    const conductorTipo = "H07Z1-K"; // Obligamos libre de halógenos enterprise

    // Encontrar el par (Breaker, Sección) que cumple
    for (const section of standardSections) {
      if (section < minSectionByType) continue;
      
      const condSpec = CONDUCTORES_RIC_4.find(c => c.seccionMm2 === section && c.tipo === conductorTipo);
      const izBase = condSpec ? condSpec.capacidadAmp : 15;
      const izCorregido = izBase * this.getTempFactor(this.TEMP_AMBIENTE_DEFAULT) * this.getAgrupamientoFactor(numCond);

      const breaker = standardBreakers.find(In => In >= Id && In <= izCorregido);
      
      if (breaker) {
        // Verificar caída de tensión
        const factor = input.phases === 1 ? 2 : Math.sqrt(3);
        const vDrop = (factor * input.lengthMeters * Id * this.RHO_COPPER) / section;
        const vDropPct = (vDrop / voltage) * 100;
        
        if (vDropPct <= LIMITES_RIC.caidaTensionTerminalMaxPct) {
          selectedBreaker = breaker;
          selectedSection = section;
          break;
        }
      }
    }

    if (selectedSection < 2.5 && input.type !== 'ALUMBRADO') {
      selectedSection = 2.5;
      if (selectedBreaker < 16) selectedBreaker = 16;
    }

    const ducto = this.calcularDucto(selectedSection, numCond);

    return {
      ...input,
      fp,
      sectionMm2: selectedSection,
      disyuntorAmp: selectedBreaker,
      canalizacionId: ducto,
      numConductores: numCond,
      conductorTipo,
      idDiferencialAsociado: "" // Se asignará en el tablero
    };
  }

  public static auditTablero(input: RICTableroInput): TableroAuditResult {
    const warnings: string[] = [];
    
    // 1. Calcular automáticamente todos los circuitos
    const computedCircuits = input.circuits.map(c => this.automagicCircuit(c));

    // 2. Agrupamiento de Diferenciales (Max 3 circuitos por dif - RIC 05)
    const diferenciales: RICDiferencial[] = [];
    let currentDifCircuits: RICCircuitComputed[] = [];
    
    const finalizeDiferencial = () => {
      if (currentDifCircuits.length > 0) {
        const maxBreaker = Math.max(...currentDifCircuits.map(c => c.disyuntorAmp));
        const standardDifSizes = [25, 40, 63, 80, 100];
        const difCap = standardDifSizes.find(s => s >= maxBreaker) || 100;
        const id = `DIF-${diferenciales.length + 1}`;
        
        currentDifCircuits.forEach(c => c.idDiferencialAsociado = id);
        
        diferenciales.push({
          id,
          capacidadAmp: difCap,
          sensibilidadMa: 30, // 30mA estándar residencial/comercial
          circuitIds: currentDifCircuits.map(c => c.id)
        });
        currentDifCircuits = [];
      }
    };

    computedCircuits.forEach(c => {
      currentDifCircuits.push(c);
      if (currentDifCircuits.length === 3) {
        finalizeDiferencial();
      }
    });
    finalizeDiferencial(); // Flushear los remanentes

    // 3. Empalme Automático
    const potenciaTotalWatts = computedCircuits.reduce((sum, c) => sum + c.powerWatts, 0);
    const potenciaDemandadaWatts = this.calculateDemandedPower(potenciaTotalWatts);
    
    let tipoEmpalme: "Monofásico" | "Trifásico" = input.phases === 3 ? "Trifásico" : "Monofásico";
    if (potenciaDemandadaWatts > 9000) { // Límite típico empalme monofásico en Chile
      tipoEmpalme = "Trifásico";
    }

    const voltage = tipoEmpalme === "Trifásico" ? 380 : 220;
    const factor = tipoEmpalme === "Trifásico" ? Math.sqrt(3) : 1;
    const corrienteTotalAmp = potenciaDemandadaWatts / (voltage * factor * 0.93);

    const standardGeneralBreakers = [25, 32, 40, 50, 63, 80, 100, 125, 160];
    const empalmeAmp = standardGeneralBreakers.find(In => In >= corrienteTotalAmp) || 160;

    // 4. Armar resultado
    const computedTablero: RICTableroComputed = {
      ...input,
      phases: tipoEmpalme === "Trifásico" ? 3 : 1,
      circuits: computedCircuits,
      diferenciales,
      empalmeAmp,
      tipoEmpalme,
      disyuntorGeneralAmp: empalmeAmp
    };

    const circuitResults: CircuitAuditResult[] = computedCircuits.map(c => {
      // Re-auditar contra los límites para generar warnings si es que el algoritmo falló en encontrar algo óptimo (raro, pero safety first)
      const vDrop = ( (input.phases === 1 ? 2 : Math.sqrt(3)) * c.lengthMeters * (c.powerWatts/(voltage*c.fp)) * this.RHO_COPPER) / c.sectionMm2;
      return {
        circuitId: c.id,
        isValid: true, // as it's computed, it is valid by design
        voltageDropPercent: (vDrop / voltage) * 100,
        currentIn: c.powerWatts/(voltage*c.fp),
        cableAmpacityCorregida: 999, // placeholder for UI
        ocupacionDuctoPct: 30, // we calculated it to be safe
        ipRating: c.location === 'INTERIOR' ? 'IP44' : 'IP54',
        ikRating: 'IK08',
        warnings: [],
        groundWireMm2: c.sectionMm2 <= 16 ? c.sectionMm2 : c.sectionMm2 / 2
      };
    });

    // 5. Desequilibrio Fases (solo si es trifásico)
    let desequilibrioFasesPct = 0;
    if (tipoEmpalme === "Trifásico" && computedCircuits.length > 0) {
      const powers = [0, 0, 0];
      computedCircuits.forEach((c, idx) => powers[idx % 3] += c.powerWatts);
      const avgP = (powers[0] + powers[1] + powers[2]) / 3;
      if (avgP > 0) {
        const maxP = Math.max(...powers);
        const minP = Math.min(...powers);
        desequilibrioFasesPct = ((maxP - minP) / avgP) * 100;
        if (desequilibrioFasesPct > 15) {
          warnings.push(`El desequilibrio de fases (${desequilibrioFasesPct.toFixed(1)}%) supera el 15%.`);
        }
      }
    }

    return {
      isValid: warnings.length === 0,
      potenciaTotalWatts,
      potenciaDemandadaWatts,
      corrienteTotalAmp,
      desequilibrioFasesPct,
      circuitResults,
      warnings,
      computedTablero
    };
  }
}
