import {
  CONDUCTORES_RIC_4,
  CANALIZACIONES_RIC,
  FACTORES_TEMPERATURA_RIC4,
  FACTORES_AGRUPAMIENTO_RIC4,
} from "../data/electricData";
import { runRicRules, RicRuleContext } from "./ricRules";

// --- V3 ENTERPRISE TYPES ---
export type RICType =
  | "ALUMBRADO"
  | "ENCHUFES"
  | "FUERZA"
  | "IRVE"
  | "INDUSTRIAL"
  | "CLIMATIZACION"
  | "EMERGENCIA";

export const LIMITES_RIC = {
  /** ΔV máximo del alimentador o subalimentador — RIC N°3 Art. 5.1.3 */
  caidaTensionAlimentadorMaxPct: 3.0,
  /** ΔV total acumulado (alimentador + circuito terminal) — RIC N°3 Art. 5.1.3 */
  caidaTensionTotalMaxPct: 5.0,
  /** @deprecated Renombrado a caidaTensionAlimentadorMaxPct. */
  caidaTensionTerminalMaxPct: 3.0,
};

export interface RICCircuitInput {
  id: string;
  name: string;
  powerWatts: number;
  lengthMeters: number;
  cantidadCentros: number;
  type: RICType;
  location: "INTERIOR" | "EXTERIOR" | "BNUP";
  phases: 1 | 3;
  
  // Campos avanzados Anexo 18.4
  centrosPort?: number;
  centrosEnch?: number;
  centrosOtros?: number;
  motorHp?: number;
  motorKw?: number;
  motorIn?: number;
  partida?: "Directa" | "Indirecta";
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
  currentIn: number; // Id — corriente de diseño (A)
  cableAmpacityCorregida: number; // Iz_corr — ampacidad corregida (A)
  disyuntorAmpNominal: number; // In — nominal del disyuntor (A)
  ocupacionDuctoPct: number; // % ocupación del ducto interior
  ductoAreaInteriorMm2: number; // Área interior ducto seleccionado (mm²)
  conductoresAreaTotalMm2: number; // Área total de conductores en ducto (mm²)
  reglaOroOk: boolean; // Id < In ≤ Iz_corr (Regla de Oro RIC N°4)
  ipRating: string;
  ikRating: string;
  warnings: string[]; // Advertencias con cita normativa
  groundWireMm2: number;
  /** Cita normativa de cada infracción detectada */
  normativeRefs: string[];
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
  /** Resumen de cumplimiento normativo por artículo */
  complianceSummary: {
    totalCircuits: number;
    compliantCircuits: number;
    infractions: Array<{
      circuitName: string;
      infraction: string;
      ref: string;
    }>;
    ricRules: Array<any>;
  };
  /** Caída de tensión acumulada del alimentador + circuito más desfavorable */
  caidaTotalMaxPct: number;
  /** ≥4 circuitos → requiere corte omnipolar fase+neutro (RIC N°2) */
  requiresOmnipolar: boolean;
  /** Advertencias de capacidad/agrupamiento de diferenciales */
  diferentialWarnings: string[];
  /** Cubicación de Materiales (Bill of Materials) extraída automáticamente */
  bom: BOMItem[];
}

export interface BOMItem {
  id: string; // e.g., "CABLE_EVA_2.5"
  category: "CONDUCTOR" | "CANALIZACION" | "PROTECCION" | "TABLERO" | "ACCESORIO";
  description: string;
  quantity: number;
  unit: "m" | "un";
}

// ── Nuevas interfaces — Alimentador, IP, BPC ─────────────────────────────────

export type TipoEdificio =
  | "VIVIENDA"
  | "COMERCIO"
  | "INDUSTRIAL"
  | "LUGAR_REUNION";

/** Tipos de consumidor con factor de demanda propio — RIC N°03 Tabla 3.1 */
export type TipoConsumidorRIC03 =
  | "CASA_HABITACION"
  | "HOSPITAL"
  | "HOTEL"
  | "BODEGA"
  | "COMERCIAL_OFICINA"
  | "OTRO";

export interface AlimentadorInput {
  tipoEdificio: TipoEdificio;
  potenciaTotalW: number;
  longitudM: number;
  fases: 1 | 3;
  temperaturaAmbC: number;
  numCondDucto: number;
}

export interface AlimentadorResult {
  factorDemanda: number;
  potenciaDemandadaW: number;
  corrienteA: number;
  seccionMm2: number;
  conductorTipo: string;
  disyuntorAmp: number;
  voltageDropPct: number;
  izCorregidaA: number;
  cumpleVDrop: boolean;
  warnings: string[];
  normRef: string;
}

export interface BPCConductor {
  seccionMm2: number;
  cantidad: number;
  descripcion?: string;
}

export interface BPCInput {
  anchoBandejaMm: number;
  altoBandejaMm: number;
  conductores: BPCConductor[];
}

export interface BPCResult {
  areaTotalMm2: number;
  areaTransversalMm2: number;
  ocupacionPct: number;
  cumple: boolean;
  warnings: string[];
}

export interface IPResult {
  codigo: string;
  descripcion: string;
  aplicaciones: string[];
}

const CONDUCTOR_OD_TABLE: Record<number, number> = {
  1.5: 5.5,
  2.5: 6.5,
  4: 7.5,
  6: 9.0,
  10: 11.0,
  16: 13.5,
  25: 16.5,
  35: 19.0,
  50: 22.5,
};

const CANALIZACIONES_AREA: { id: string; areaInteriorMm2: number }[] = [
  { id: "pvc_16", areaInteriorMm2: Math.PI * (13.0 / 2) ** 2 },
  { id: "pvc_20", areaInteriorMm2: Math.PI * (16.8 / 2) ** 2 },
  { id: "pvc_25", areaInteriorMm2: Math.PI * (21.6 / 2) ** 2 },
  { id: "pvc_32", areaInteriorMm2: Math.PI * (28.0 / 2) ** 2 },
  { id: "emt_12", areaInteriorMm2: Math.PI * (15.8 / 2) ** 2 },
  { id: "emt_34", areaInteriorMm2: Math.PI * (20.9 / 2) ** 2 },
  { id: "emt_1", areaInteriorMm2: Math.PI * (26.6 / 2) ** 2 },
  { id: "emt_114", areaInteriorMm2: Math.PI * (35.1 / 2) ** 2 },
];

export class ElectricalEngine {
  private static readonly RHO_COPPER = 0.021;
  private static readonly TEMP_AMBIENTE_DEFAULT = 25;

  // ── Empalmes BT normalizados — RIC N°01 Anexo 1.3 ──────────────────────────
  // { amp: interruptor nominal (A), kw: potencia nominal de conexión (kW) }
  private static readonly EMPALMES_MONO: { amp: number; kw: number }[] = [
    { amp: 6, kw: 1 },
    { amp: 10, kw: 2 },
    { amp: 16, kw: 3 },
    { amp: 20, kw: 4 },
    { amp: 25, kw: 5 },
    { amp: 30, kw: 6 },
    { amp: 32, kw: 6.5 },
    { amp: 40, kw: 8 },
    { amp: 50, kw: 10 },
    { amp: 63, kw: 13 },
  ];
  private static readonly EMPALMES_TRI: { amp: number; kw: number }[] = [
    { amp: 6, kw: 3.7 },
    { amp: 10, kw: 6.1 },
    { amp: 16, kw: 9.8 },
    { amp: 20, kw: 12.2 },
    { amp: 25, kw: 15.3 },
    { amp: 35, kw: 21.4 },
    { amp: 45, kw: 27.5 },
    { amp: 60, kw: 36.7 },
    { amp: 90, kw: 55.1 },
    { amp: 160, kw: 97.9 },
  ];
  /** Potencia máx. de un empalme monofásico normalizado: 63 A / 13 kW — RIC N°01 Anexo 1.3 */
  private static readonly MONO_MAX_KW = 13;

  private static getTempFactor(temp: number): number {
    if (temp <= 30) return 1.0;
    const factorObj = FACTORES_TEMPERATURA_RIC4.find(
      (f) => temp >= f.tempMin && temp <= f.tempMax,
    );
    return factorObj ? factorObj.factor : 0.5;
  }

  private static getAgrupamientoFactor(numCond: number): number {
    if (numCond < 4) return 1.0;
    const factorObj = FACTORES_AGRUPAMIENTO_RIC4.find(
      (f) => numCond >= f.numConductoresMin && numCond <= f.numConductoresMax,
    );
    return factorObj ? factorObj.factor : 0.5;
  }

  /**
   * Demanda máxima según factores de demanda RIC N°03 Tabla 3.1.
   * @param installedWatts Potencia total instalada (W).
   * @param tipo Tipo de consumidor (por defecto casa habitación — uso residencial del módulo).
   * @returns Demanda máxima (W).
   */
  public static calculateDemandedPower(
    installedWatts: number,
    tipo: TipoConsumidorRIC03 = "CASA_HABITACION",
  ): number {
    if (installedWatts <= 0) return 0;
    const kw = installedWatts / 1000;
    // Tramos [ancho_kW, factor] acumulativos — RIC N°03 Tabla 3.1
    const TRAMOS: Record<TipoConsumidorRIC03, [number, number][]> = {
      CASA_HABITACION: [
        [3, 1],
        [117, 0.35],
        [Infinity, 0.25],
      ],
      HOSPITAL: [
        [50, 0.4],
        [Infinity, 0.2],
      ],
      HOTEL: [
        [20, 0.5],
        [80, 0.4],
        [Infinity, 0.3],
      ],
      BODEGA: [
        [12.5, 1],
        [Infinity, 0.5],
      ],
      COMERCIAL_OFICINA: [
        [50, 1],
        [Infinity, 0.8],
      ],
      OTRO: [[Infinity, 1]],
    };
    let restante = kw;
    let demanda = 0;
    for (const [ancho, factor] of TRAMOS[tipo]) {
      if (restante <= 0) break;
      const tramo = Math.min(restante, ancho);
      demanda += tramo * factor;
      restante -= tramo;
    }
    return demanda * 1000;
  }

  /**
   * RIC N°03 - Dimensionamiento de Alimentadores y Subalimentadores
   * Verifica la sección del conductor, capacidad del disyuntor y caída de tensión.
   */
  public static auditAlimentador(input: AlimentadorInput): AlimentadorResult {
    // 1. Factor de Demanda
    const tipo = input.tipoEdificio === "VIVIENDA" ? "CASA_HABITACION" : "COMERCIAL_OFICINA";
    const potenciaDemandadaW = this.calculateDemandedPower(input.potenciaTotalW, tipo as TipoConsumidorRIC03);
    const factorDemanda = input.potenciaTotalW > 0 ? (potenciaDemandadaW / input.potenciaTotalW) : 1;

    // 2. Cálculo de Corriente de Diseño (Id)
    const tension = input.fases === 3 ? 380 : 220;
    const fp = 0.93;
    const corrienteA = input.fases === 3 
      ? potenciaDemandadaW / (1.732 * tension * fp)
      : potenciaDemandadaW / (tension * fp);

    // 3. Selección de conductor base (Grupo B1/B2 típico, ducto embutido)
    const tempFactor = this.getTempFactor(input.temperaturaAmbC);
    const numCondFactor = this.getAgrupamientoFactor(input.numCondDucto);
    
    let seccionMm2 = 1.5;
    let izBase = 0;
    let izCorregidaA = 0;
    let conductorTipo = "RZ1-K"; // Conductor libre de halógenos típico RIC 4

    for (const cond of CONDUCTORES_RIC_4) {
      if (cond.tipo === "RZ1-K") {
        const izCalculada = cond.capacidadAmp * tempFactor * numCondFactor;
        if (izCalculada >= corrienteA) {
          seccionMm2 = cond.seccionMm2;
          izBase = cond.capacidadAmp;
          izCorregidaA = izCalculada;
          break;
        }
      }
    }

    // 4. Caída de Tensión (ΔV) - Alimentador (máximo 3.0%)
    const vDrop = input.fases === 3 
      ? (1.732 * this.RHO_COPPER * input.longitudM * corrienteA) / seccionMm2 
      : (2 * this.RHO_COPPER * input.longitudM * corrienteA) / seccionMm2;
    
    let voltageDropPct = (vDrop / tension) * 100;
    
    // Si excede 3.0%, aumentamos sección hasta que cumpla
    while (voltageDropPct > LIMITES_RIC.caidaTensionAlimentadorMaxPct) {
      const nextIndex = CONDUCTORES_RIC_4.findIndex(c => c.seccionMm2 > seccionMm2 && c.tipo === "RZ1-K");
      if (nextIndex === -1) break;
      const nextCond = CONDUCTORES_RIC_4[nextIndex];
      seccionMm2 = nextCond.seccionMm2;
      izBase = nextCond.capacidadAmp;
      izCorregidaA = izBase * tempFactor * numCondFactor;
      
      const newVDrop = input.fases === 3 
        ? (1.732 * this.RHO_COPPER * input.longitudM * corrienteA) / seccionMm2 
        : (2 * this.RHO_COPPER * input.longitudM * corrienteA) / seccionMm2;
      voltageDropPct = (newVDrop / tension) * 100;
    }

    // 5. Selección de Disyuntor (In)
    // Regla de Oro: Id <= In <= Iz_corr
    const DISYUNTORES = [6, 10, 16, 20, 25, 32, 40, 50, 63, 80, 100, 125, 160, 200, 250, 400];
    let disyuntorAmp = 0;
    for (const inNom of DISYUNTORES) {
      if (inNom >= corrienteA && inNom <= izCorregidaA) {
        disyuntorAmp = inNom;
        break;
      }
    }
    
    // Fallback
    if (disyuntorAmp === 0) {
      const posibles = DISYUNTORES.filter(d => d <= izCorregidaA);
      disyuntorAmp = posibles.length > 0 ? posibles[posibles.length - 1] : DISYUNTORES[0];
    }

    const cumpleVDrop = voltageDropPct <= LIMITES_RIC.caidaTensionAlimentadorMaxPct;
    const warnings: string[] = [];
    
    if (!cumpleVDrop) {
      warnings.push(`Caída de tensión (${voltageDropPct.toFixed(1)}%) excede el máximo permitido del ${LIMITES_RIC.caidaTensionAlimentadorMaxPct}% (Art. 5.1.3 RIC N°03).`);
    }
    if (corrienteA > disyuntorAmp) {
      warnings.push(`Regla de Oro incumplida: Corriente de diseño (${corrienteA.toFixed(1)}A) es mayor que la capacidad del disyuntor (${disyuntorAmp}A).`);
    }

    return {
      factorDemanda,
      potenciaDemandadaW,
      corrienteA,
      seccionMm2,
      conductorTipo,
      disyuntorAmp,
      voltageDropPct,
      izCorregidaA,
      cumpleVDrop,
      warnings,
      normRef: "RIC N°03 - Art. 4.1 y 5.1",
    };
  }

  private static calcularDucto(
    sectionMm2: number,
    numConductores: number,
  ): string {
    const od =
      CONDUCTOR_OD_TABLE[sectionMm2] ?? Math.sqrt(sectionMm2) * 2.5 + 2;
    const areaCondutor = Math.PI * (od / 2) ** 2;

    const groundMm2 = sectionMm2 > 16 ? sectionMm2 / 2 : sectionMm2;
    const odTierra =
      CONDUCTOR_OD_TABLE[groundMm2] ?? Math.sqrt(groundMm2) * 2.5 + 2;
    const areaTierra = Math.PI * (odTierra / 2) ** 2;

    const totalConductores = numConductores + 1;
    const totalArea = areaCondutor * numConductores + areaTierra;
    // RIC N°4 Art. 6.3: 1 cond→53% · 2 cond→31% · ≥3 cond→33% (ductos/conduit)
    // Bandejas portaconductores usan límite independiente del 40% — ver calcBPC()
    const fillFactor =
      totalConductores === 1 ? 0.53 : totalConductores === 2 ? 0.31 : 0.33;
    const minDuctoArea = totalArea / fillFactor;

    const candidatos = CANALIZACIONES_AREA.filter((c) =>
      c.id.startsWith("pvc_"),
    );
    const seleccionado = candidatos
      .sort((a, b) => a.areaInteriorMm2 - b.areaInteriorMm2)
      .find((c) => c.areaInteriorMm2 >= minDuctoArea);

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
    const fp = input.type === "ALUMBRADO" ? 0.93 : 0.9;
    const voltage = input.phases === 3 ? 380 : 220;
    const Id =
      input.powerWatts /
      (voltage * (input.phases === 3 ? Math.sqrt(3) : 1) * fp);

    const standardBreakers = [10, 16, 20, 25, 32, 40, 50, 63, 80, 100, 125];
    const standardSections = [1.5, 2.5, 4, 6, 10, 16, 25, 35, 50];

    const minSectionByType = input.type === "ALUMBRADO" ? 1.5 : 2.5;
    const numCond = input.phases === 3 ? 4 : 2; // Fases + Neutro (sin contar tierra explícita en factor de ocupación térmica en algunos casos, pero aquí asumimos 2 o 4 activos)

    let selectedBreaker = 10;
    let selectedSection = minSectionByType;
    const conductorTipo = "H07Z1-K"; // Obligamos libre de halógenos enterprise

    // Encontrar el par (Breaker, Sección) que cumple
    for (const section of standardSections) {
      if (section < minSectionByType) continue;

      const condSpec = CONDUCTORES_RIC_4.find(
        (c) => c.seccionMm2 === section && c.tipo === conductorTipo,
      );
      const izBase = condSpec ? condSpec.capacidadAmp : 15;
      const izCorregido =
        izBase *
        this.getTempFactor(this.TEMP_AMBIENTE_DEFAULT) *
        this.getAgrupamientoFactor(numCond);

      const breaker = standardBreakers.find(
        (In) => In >= Id && In <= izCorregido,
      );

      if (breaker) {
        // Verificar caída de tensión
        const factor = input.phases === 1 ? 2 : Math.sqrt(3);
        const vDrop =
          (factor * input.lengthMeters * Id * this.RHO_COPPER) / section;
        const vDropPct = (vDrop / voltage) * 100;

        // Circuito terminal: diseño conservador ≤3% (presupuesto alimentador reservado)
        // El límite absoluto es 5% total; sin datos del alimentador se usa 3% como margen.
        if (vDropPct <= LIMITES_RIC.caidaTensionAlimentadorMaxPct) {
          selectedBreaker = breaker;
          selectedSection = section;
          break;
        }
      }
    }

    if (selectedSection < 2.5 && input.type !== "ALUMBRADO") {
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
      idDiferencialAsociado: "", // Se asignará en el tablero
    };
  }

  public static auditTablero(input: RICTableroInput): TableroAuditResult {
    const warnings: string[] = [];

    // 1. Calcular automáticamente todos los circuitos
    const computedCircuits = input.circuits.map((c) =>
      this.automagicCircuit(c),
    );

    // 2. Agrupamiento de Diferenciales (Max 3 circuitos por dif - RIC 05)
    const diferenciales: RICDiferencial[] = [];
    let currentDifCircuits: RICCircuitComputed[] = [];

    const finalizeDiferencial = () => {
      if (currentDifCircuits.length > 0) {
        // RIC: capacidad diferencial ≥ SUMA de disyuntores aguas abajo (no solo el máximo)
        const sumBreakers = currentDifCircuits.reduce(
          (acc, c) => acc + c.disyuntorAmp,
          0,
        );
        const standardDifSizes = [25, 40, 63, 80, 100];
        const difCap = standardDifSizes.find((s) => s >= sumBreakers) || 100;
        const id = `DIF-${diferenciales.length + 1}`;

        currentDifCircuits.forEach((c) => (c.idDiferencialAsociado = id));

        diferenciales.push({
          id,
          capacidadAmp: difCap,
          sensibilidadMa: 30, // 30mA estándar residencial/comercial
          circuitIds: currentDifCircuits.map((c) => c.id),
        });
        currentDifCircuits = [];
      }
    };

    computedCircuits.forEach((c) => {
      currentDifCircuits.push(c);
      if (currentDifCircuits.length === 3) {
        finalizeDiferencial();
      }
    });
    finalizeDiferencial(); // Flushear los remanentes

    // 3. Empalme Automático
    const potenciaTotalWatts = computedCircuits.reduce(
      (sum, c) => sum + c.powerWatts,
      0,
    );
    const potenciaDemandadaWatts =
      this.calculateDemandedPower(potenciaTotalWatts);

    const demandaKW = potenciaDemandadaWatts / 1000;
    let tipoEmpalme: "Monofásico" | "Trifásico" =
      input.phases === 3 ? "Trifásico" : "Monofásico";
    if (tipoEmpalme === "Monofásico" && demandaKW > this.MONO_MAX_KW) {
      // Supera el empalme monofásico máximo normalizado (63 A / 13 kW) →
      // se exige trifásico. RIC N°01 Anexo 1.3.
      tipoEmpalme = "Trifásico";
    }

    const voltage = tipoEmpalme === "Trifásico" ? 380 : 220;
    const factor = tipoEmpalme === "Trifásico" ? Math.sqrt(3) : 1;
    const corrienteTotalAmp =
      potenciaDemandadaWatts / (voltage * factor * 0.93);

    // Empalme normalizado seleccionado por potencia de conexión — RIC N°01 Anexo 1.3
    const tablaEmpalmes =
      tipoEmpalme === "Trifásico" ? this.EMPALMES_TRI : this.EMPALMES_MONO;
    const empalmeSel =
      tablaEmpalmes.find((e) => e.kw >= demandaKW) ??
      tablaEmpalmes[tablaEmpalmes.length - 1];
    const empalmeAmp = empalmeSel.amp;

    // 4. Armar resultado
    const computedTablero: RICTableroComputed = {
      ...input,
      phases: tipoEmpalme === "Trifásico" ? 3 : 1,
      circuits: computedCircuits,
      diferenciales,
      empalmeAmp,
      tipoEmpalme,
      disyuntorGeneralAmp: empalmeAmp,
    };

    const circuitResults: CircuitAuditResult[] = computedCircuits.map((c) => {
      const V = voltage;
      const factorF = c.phases === 1 ? 2 : Math.sqrt(3);
      const Id =
        c.powerWatts / (V * (c.phases === 3 ? Math.sqrt(3) : 1) * c.fp);

      // ── Ampacidad corregida real (RIC N°4 Tabla 4.1) ────────────────────────
      const condSpec = CONDUCTORES_RIC_4.find(
        (s) => s.seccionMm2 === c.sectionMm2 && s.tipo === c.conductorTipo,
      );
      const izBase = condSpec ? condSpec.capacidadAmp : 15;
      const fTemp = this.getTempFactor(this.TEMP_AMBIENTE_DEFAULT);
      const fAgrup = this.getAgrupamientoFactor(c.numConductores + 1); // +1 incluye tierra
      const izCorregida = izBase * fTemp * fAgrup;

      // ── Caída de tensión (RIC N°3 Art. 5.1.3) ──────────────────────────────
      // ΔV = ρ · L · I · factor / S   (ρ=0.021 Ω·mm²/m para Cu)
      const vDrop =
        (factorF * c.lengthMeters * Id * this.RHO_COPPER) / c.sectionMm2;
      const vDropPct = (vDrop / V) * 100;

      // ── Ocupación de ducto (RIC N°4 Art. 6.3) ──────────────────────────────
      // ≤ 33% para ≥ 3 conductores, ≤ 50% para 1 conductor
      const odFase =
        CONDUCTOR_OD_TABLE[c.sectionMm2] ?? Math.sqrt(c.sectionMm2) * 2.5 + 2;
      const groundMm2 = c.sectionMm2 > 16 ? c.sectionMm2 / 2 : c.sectionMm2;
      const odTierra =
        CONDUCTOR_OD_TABLE[groundMm2] ?? Math.sqrt(groundMm2) * 2.5 + 2;
      const areaFase = Math.PI * (odFase / 2) ** 2;
      const areaTierra = Math.PI * (odTierra / 2) ** 2;
      const conductoresAreaTotal = areaFase * c.numConductores + areaTierra;
      const totalCond = c.numConductores + 1; // incluye conductor de tierra
      const fillLimit = totalCond >= 3 ? 0.33 : totalCond === 2 ? 0.31 : 0.53;

      const ductoData = CANALIZACIONES_AREA.find(
        (a) => a.id === c.canalizacionId,
      );
      const ductoAreaInterior =
        ductoData?.areaInteriorMm2 ?? Math.PI * (13 / 2) ** 2;
      const ocupacionPct =
        ductoAreaInterior > 0
          ? (conductoresAreaTotal / ductoAreaInterior) * 100
          : 0;

      // ── Regla de Oro: Id < In ≤ Iz_corregida (RIC N°4 Art. 4.2) ───────────
      const reglaOroOk = Id < c.disyuntorAmp && c.disyuntorAmp <= izCorregida;

      // ── Recolectar warnings con citas normativas ─────────────────────────────
      const warnings: string[] = [];
      const normativeRefs: string[] = [];

      if (!reglaOroOk) {
        warnings.push(
          `INFRACCIÓN RIC N°4 Art. 4.2: Id(${Id.toFixed(1)}A) < In(${c.disyuntorAmp}A) ≤ Iz_corr(${izCorregida.toFixed(1)}A) no se cumple.`,
        );
        normativeRefs.push("RIC N°4 Art. 4.2 — Regla de Oro de Protecciones");
      }

      // RIC N°3 Art. 5.1.3 — Regla de dos umbrales:
      //   3% → límite del ALIMENTADOR (no del terminal); superarlo en un terminal
      //        consume el margen del 5% total y es advertencia.
      //   5% → límite TOTAL acumulado (alimentador + terminal). Si el terminal solo
      //        ya supera el 5%, es infracción independientemente del alimentador.
      if (vDropPct > LIMITES_RIC.caidaTensionTotalMaxPct) {
        warnings.push(
          `INFRACCIÓN RIC N°3 Art. 5.1.3: Caída de tensión terminal (${vDropPct.toFixed(2)}%) supera el límite total de 5.0%. El total (alimentador + terminal) excederá el máximo normativo.`,
        );
        normativeRefs.push("RIC N°3 Art. 5.1.3 — ΔV total acumulado máx. 5%");
      } else if (vDropPct > LIMITES_RIC.caidaTensionAlimentadorMaxPct) {
        warnings.push(
          `ADVERTENCIA RIC N°3 Art. 5.1.3: Caída de tensión terminal (${vDropPct.toFixed(2)}%) supera 3.0%. El presupuesto total es 5%; el alimentador debe aportar ≤ ${(LIMITES_RIC.caidaTensionTotalMaxPct - vDropPct).toFixed(2)}%.`,
        );
        normativeRefs.push(
          "RIC N°3 Art. 5.1.3 — Advertencia presupuesto ΔV total",
        );
      }

      if (ocupacionPct > fillLimit * 100) {
        warnings.push(
          `INFRACCIÓN RIC N°4 Art. 6.3: Ocupación ducto (${ocupacionPct.toFixed(1)}%) supera límite de ${(fillLimit * 100).toFixed(0)}% para ${totalCond} conductores.`,
        );
        normativeRefs.push("RIC N°4 Art. 6.3 — Ocupación máx. ductos");
      }

      return {
        circuitId: c.id,
        isValid: warnings.length === 0,
        voltageDropPercent: vDropPct,
        currentIn: Id,
        cableAmpacityCorregida: izCorregida,
        disyuntorAmpNominal: c.disyuntorAmp,
        ocupacionDuctoPct: ocupacionPct,
        ductoAreaInteriorMm2: ductoAreaInterior,
        conductoresAreaTotalMm2: conductoresAreaTotal,
        reglaOroOk,
        ipRating: c.location === "INTERIOR" ? "IP44" : "IP54",
        ikRating: "IK08",
        warnings,
        normativeRefs,
        groundWireMm2: groundMm2,
      };
    });

    // 5. Desequilibrio Fases (solo si es trifásico)
    let desequilibrioFasesPct = 0;
    if (tipoEmpalme === "Trifásico" && computedCircuits.length > 0) {
      const powers = [0, 0, 0];
      computedCircuits.forEach((c, idx) => (powers[idx % 3] += c.powerWatts));
      const avgP = (powers[0] + powers[1] + powers[2]) / 3;
      if (avgP > 0) {
        const maxP = Math.max(...powers);
        const minP = Math.min(...powers);
        desequilibrioFasesPct = ((maxP - minP) / avgP) * 100;
        if (desequilibrioFasesPct > 15) {
          warnings.push(
            `El desequilibrio de fases (${desequilibrioFasesPct.toFixed(1)}%) supera el 15%.`,
          );
        }
      }
    }

    // ── Caída total acumulada — RIC N°3 Art. 5.1.3: alimentador + terminal ≤ 5% ──
    // Sin datos del alimentador (calculado por separado en calculateFeeder),
    // reportamos el peor ΔV de circuito terminal para que el proyectista
    // sume su alimentador. Si el terminal solo ya supera 5%, es infracción directa.
    const caidaMaxTerminalPct =
      circuitResults.length > 0
        ? Math.max(...circuitResults.map((r) => r.voltageDropPercent))
        : 0;
    // caidaTotalMaxPct expone el peor terminal; el total real = alimentadorΔV + caidaMaxTerminalPct.
    const caidaTotalMaxPct = caidaMaxTerminalPct;

    if (caidaMaxTerminalPct > LIMITES_RIC.caidaTensionTotalMaxPct) {
      warnings.push(
        `INFRACCIÓN RIC N°3 Art. 5.1.3: Circuito terminal más desfavorable (${caidaMaxTerminalPct.toFixed(2)}%) ya supera el límite total de 5.0% sin incluir la caída del alimentador.`,
      );
    }

    // ── Resumen de cumplimiento normativo ─────────────────────────────────────
    const infractions = circuitResults
      .filter((r) => !r.isValid)
      .flatMap((r) =>
        r.warnings.map((w, i) => ({
          circuitName:
            computedCircuits.find((c) => c.id === r.circuitId)?.name ??
            r.circuitId,
          infraction: w,
          ref: r.normativeRefs[i] ?? "RIC Decreto 08",
        })),
      );

    const ctx: RicRuleContext = {
      tot: { pi: potenciaTotalWatts, pd: potenciaDemandadaWatts, I: corrienteTotalAmp, n: circuitResults.length },
      circuitos: computedCircuits,
      tablero: {
        nombre: input.name,
        tipo: "distribucion",
        ip: "IP44",
        altura: 1.5,
        omnipolar: computedCircuits.length >= 4,
        piloto: computedCircuits.length >= 4,
        instrumentos: corrienteTotalAmp >= 100,
        itm_general: empalmeAmp,
        icu_gen: 6
      },
      empalme: { icc_valor: 6, icc_origen: "estimado" },
      sistema: { tipo_uso: "vivienda" },
      meta: { tipo_trabajo: "nueva", licencia: "D" }
    };

    const complianceSummary = {
      totalCircuits: circuitResults.length,
      compliantCircuits: circuitResults.filter((r) => r.isValid).length,
      infractions,
      ricRules: runRicRules(ctx),
    };

    const allCircuitsValid = circuitResults.every((r) => r.isValid);

    // ── Omnipolar y auditoría de diferenciales ─────────────────────────────
    const requiresOmnipolar = computedCircuits.length >= 4;
    const diferentialWarnings: string[] = [];
    if (requiresOmnipolar) {
      diferentialWarnings.push(
        "RIC N°2 Art. 4.3: ≥4 circuitos → obligatorio interruptor de corte omnipolar (fase+neutro) en cabecera del tablero.",
      );
    }
    diferenciales.forEach((dif) => {
      const downstream = computedCircuits.filter(
        (c) => c.idDiferencialAsociado === dif.id,
      );
      const sumA = downstream.reduce((s, c) => s + c.disyuntorAmp, 0);
      if (dif.capacidadAmp < sumA) {
        diferentialWarnings.push(
          `${dif.id}: capacidad ${dif.capacidadAmp}A < Σ disyuntores ${sumA}A — diferencial subdimensionado.`,
        );
      }
    });

    // ── Extracción Automática de Cubicación (BOM) ──────────────────────────
    const bomMap = new Map<string, BOMItem>();

    const addBom = (
      id: string,
      category: BOMItem["category"],
      description: string,
      quantity: number,
      unit: "m" | "un"
    ) => {
      if (bomMap.has(id)) {
        bomMap.get(id)!.quantity += quantity;
      } else {
        bomMap.set(id, { id, category, description, quantity, unit });
      }
    };

    // 1. Conductores y Canalizaciones de cada circuito
    computedCircuits.forEach((c) => {
      const wireMeters = c.lengthMeters * c.numConductores;
      addBom(
        `COND_${c.conductorTipo}_${c.sectionMm2}`,
        "CONDUCTOR",
        `Conductor ${c.conductorTipo} ${c.sectionMm2}mm²`,
        wireMeters,
        "m"
      );
      
      const groundMm2 = c.sectionMm2 > 16 ? c.sectionMm2 / 2 : c.sectionMm2;
      addBom(
        `COND_TIERRA_${groundMm2}`,
        "CONDUCTOR",
        `Conductor Tierra (Verde) ${groundMm2}mm²`,
        c.lengthMeters,
        "m"
      );

      if (c.canalizacionId) {
        addBom(
          `CANAL_${c.canalizacionId}`,
          "CANALIZACION",
          `Canalización ${c.canalizacionId.replace("_", " ")}`,
          c.lengthMeters,
          "m"
        );
      }

      const curve = "Curva C";
      const poles = c.phases === 1 ? "1P" : "3P";
      addBom(
        `DISY_${poles}_${c.disyuntorAmp}A`,
        "PROTECCION",
        `Disyuntor Termomagnético ${poles} ${c.disyuntorAmp}A ${curve}`,
        1,
        "un"
      );
    });

    // 2. Diferenciales
    diferenciales.forEach((d) => {
      addBom(
        `DIF_2P_${d.capacidadAmp}A_${d.sensibilidadMa}mA`,
        "PROTECCION",
        `Interruptor Diferencial 2P ${d.capacidadAmp}A ${d.sensibilidadMa}mA`,
        1,
        "un"
      );
    });

    // 3. Tablero General
    if (requiresOmnipolar) {
      addBom(
        `OMNIPOLAR_2P_${empalmeAmp}A`,
        "PROTECCION",
        `Corte Omnipolar General 2P ${empalmeAmp}A`,
        1,
        "un"
      );
    }
    
    const totalModules = computedCircuits.reduce((sum, c) => sum + (c.phases === 1 ? 1 : 3), 0) 
                       + (diferenciales.length * 2) 
                       + (requiresOmnipolar ? 2 : 0);
                       
    let cabinetSize = 8;
    if (totalModules > 8) cabinetSize = 12;
    if (totalModules > 12) cabinetSize = 24;
    if (totalModules > 24) cabinetSize = 36;
    if (totalModules > 36) cabinetSize = 48;

    addBom(
      `TABLERO_${cabinetSize}MOD`,
      "TABLERO",
      `Gabinete Tablero Distribución ${cabinetSize} Módulos (Ocupados: ${totalModules})`,
      1,
      "un"
    );

    const bom = Array.from(bomMap.values());

    return {
      isValid: allCircuitsValid && warnings.length === 0,
      potenciaTotalWatts,
      potenciaDemandadaWatts,
      corrienteTotalAmp,
      desequilibrioFasesPct,
      circuitResults,
      warnings,
      computedTablero,
      complianceSummary,
      caidaTotalMaxPct,
      requiresOmnipolar,
      diferentialWarnings,
      bom,
    };
  }

  // ── Alimentador Principal — RIC N°3 Tabla 3.1 ─────────────────────────────
  public static calculateFeeder(input: AlimentadorInput): AlimentadorResult {
    let demandedW: number;
    let normRef: string;
    switch (input.tipoEdificio) {
      case "VIVIENDA":
        demandedW = this.calculateDemandedPower(
          input.potenciaTotalW,
          "CASA_HABITACION",
        );
        normRef =
          "RIC N°3 Tabla 3.1 — Casa habitación: 100% primeros 3 kW · 35% (3–120 kW) · 25% sobre 120 kW";
        break;
      case "COMERCIO":
        demandedW = this.calculateDemandedPower(
          input.potenciaTotalW,
          "COMERCIAL_OFICINA",
        );
        normRef =
          "RIC N°3 Tabla 3.1 — Locales comerciales y oficinas: 100% primeros 50 kW · 80% sobre 50 kW";
        break;
      default:
        // Industrial / Lugar de reunión → "todo otro tipo": 100% sin reducción
        demandedW = input.potenciaTotalW;
        normRef = "RIC N°3 Tabla 3.1 — Todo otro tipo: 100% sin reducción";
    }
    const factorDemanda = demandedW / Math.max(input.potenciaTotalW, 1);

    const voltage = input.fases === 3 ? 380 : 220;
    const phFactor = input.fases === 3 ? Math.sqrt(3) : 1;
    const Id = demandedW / (voltage * phFactor * 0.93);

    const fTemp = this.getTempFactor(input.temperaturaAmbC);
    const fAgrup = this.getAgrupamientoFactor(input.numCondDucto);
    const kFactor = input.fases === 1 ? 2 : Math.sqrt(3);

    const sections = [2.5, 4, 6, 10, 16, 25, 35, 50];
    const breakers = [16, 20, 25, 32, 40, 50, 63, 80, 100, 125, 160];

    let selSection = 2.5;
    let selBreaker = 16;
    for (const section of sections) {
      const spec = CONDUCTORES_RIC_4.find((c) => c.seccionMm2 === section);
      const iz = (spec?.capacidadAmp ?? 15) * fTemp * fAgrup;
      const bk = breakers.find((In) => In >= Id && In <= iz);
      if (bk) {
        const vdPct =
          ((kFactor * input.longitudM * Id * this.RHO_COPPER) /
            section /
            voltage) *
          100;
        if (vdPct <= 3.0) {
          selSection = section;
          selBreaker = bk;
          break;
        }
      }
    }

    const spec = CONDUCTORES_RIC_4.find((c) => c.seccionMm2 === selSection);
    const izCorregidaA = (spec?.capacidadAmp ?? 15) * fTemp * fAgrup;
    const vDropV =
      (kFactor * input.longitudM * Id * this.RHO_COPPER) / selSection;
    const voltageDropPct = (vDropV / voltage) * 100;

    const warnings: string[] = [];
    if (input.tipoEdificio === "LUGAR_REUNION") {
      warnings.push(
        "LUGAR DE REUNIÓN — RIC N°4: obligatorio conductor Libre de Halógenos (RZ1-K o H07Z1-K). Cables PVC/THHN prohibidos.",
      );
    }
    if (voltageDropPct > 3.0) {
      warnings.push(
        `INFRACCIÓN RIC N°3 Art. 5.1.3: ΔV alimentador ${voltageDropPct.toFixed(2)}% > 3%. Aumentar sección.`,
      );
    }
    if (input.temperaturaAmbC > 30) {
      warnings.push(
        `Temperatura ${input.temperaturaAmbC}°C > 30°C → f_t = ${fTemp.toFixed(2)} aplicado — RIC N°4 Tabla 4.2.`,
      );
    }
    if (input.numCondDucto >= 4) {
      warnings.push(
        `Agrupamiento: ${input.numCondDucto} conductores en ducto → f_n = ${fAgrup.toFixed(2)} — RIC N°4 Tabla 4.3.`,
      );
    }

    return {
      factorDemanda,
      potenciaDemandadaW: demandedW,
      corrienteA: Id,
      seccionMm2: selSection,
      conductorTipo: "RZ1-K",
      disyuntorAmp: selBreaker,
      voltageDropPct,
      izCorregidaA,
      cumpleVDrop: voltageDropPct <= 3.0,
      warnings,
      normRef,
    };
  }

  // ── Calculadora IP — IEC 60529 ─────────────────────────────────────────────
  public static calcIP(dust: number, water: number): IPResult {
    const dustDesc: Record<number, string> = {
      0: "Sin protección contra sólidos",
      1: "Cuerpos sólidos > 50 mm (mano)",
      2: "Cuerpos sólidos > 12.5 mm (dedo)",
      3: "Cuerpos sólidos > 2.5 mm (herramienta)",
      4: "Cuerpos sólidos > 1 mm (alambre fino)",
      5: "Protegido contra polvo (no estanco)",
      6: "Totalmente estanco al polvo",
    };
    const waterDesc: Record<number, string> = {
      0: "Sin protección contra agua",
      1: "Gotas de agua verticales",
      2: "Gotas de agua hasta 15° de la vertical",
      3: "Lluvia hasta 60° de la vertical",
      4: "Proyección de agua en todas direcciones",
      5: "Chorro de baja presión (todas direcc.)",
      6: "Chorro de agua potente",
      7: "Inmersión temporal — 1 m / 30 min",
      8: "Inmersión continua (condiciones convenidas)",
    };
    const appsMap: Partial<Record<string, string[]>> = {
      IP20: ["Tableros interiores secos (interior de edificios)"],
      IP44: ["Uso general en interiores — protección básica contra agua"],
      IP54: ["Exterior bajo cubierta, zonas húmedas, baños industriales"],
      IP55: ["Lavado a presión, plantas industriales"],
      IP65: ["Exterior, polvo fino — luminarias viales, fachadas"],
      IP66: ["Chorro potente — plantas de proceso, lavados intensivos"],
      IP67: ["Inmersión temporal — sótanos inundables, pozos"],
      IP68: ["Inmersión continua — piscinas, cámaras subacuáticas"],
    };
    const codigo = `IP${dust}${water}`;
    return {
      codigo,
      descripcion: `${dustDesc[dust] ?? "?"} · ${waterDesc[water] ?? "?"}`,
      aplicaciones: appsMap[codigo] ?? [
        `Grado de protección personalizado — ${codigo}`,
      ],
    };
  }

  // ── Bandeja Portaconductores (BPC) — RIC N°4 Art. 6.3 ────────────────────
  public static calcBPC(input: BPCInput): BPCResult {
    let areaTotalMm2 = 0;
    for (const c of input.conductores) {
      const od =
        CONDUCTOR_OD_TABLE[c.seccionMm2] ?? Math.sqrt(c.seccionMm2) * 2.5 + 2;
      areaTotalMm2 += Math.PI * (od / 2) ** 2 * c.cantidad;
    }
    const areaTransversalMm2 = input.anchoBandejaMm * input.altoBandejaMm;
    const ocupacionPct =
      areaTransversalMm2 > 0 ? (areaTotalMm2 / areaTransversalMm2) * 100 : 0;
    const cumple = ocupacionPct <= 40;
    const warnings: string[] = [];
    if (!cumple) {
      warnings.push(
        `INFRACCIÓN RIC N°4 Art. 6.3: ocupación BPC ${ocupacionPct.toFixed(1)}% > 40%. Aumentar sección de bandeja o reducir cantidad de conductores.`,
      );
    }
    return { areaTotalMm2, areaTransversalMm2, ocupacionPct, cumple, warnings };
  }
}
