import { runRicRules, RicRuleContext } from "./ricRules";
import {
  capacidadTabulada,
  demandaAlumbradoW,
  diametroExteriorCableMm,
  ductoNominalMm,
  factorAgrupamiento,
  factorTemperatura,
  TEMPERATURA_MAX_TABULADA_C,
  ocupacionMaximaTuberiaPct,
  seccionPEProteccion,
  seleccionarEmpalme,
  SECCION_MINIMA_MM2,
  SECCIONES_NORMALIZADAS_MM2,
} from "../electrico/pliegos";
import type { FamiliaAislacion, MetodoInstalacionRIC } from "../electrico/pliegos";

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
  /** Columna «FASE» del Anexo 18.4: fase a la que se conecta el circuito. */
  faseAsignada?: "R" | "S" | "T" | "R-S-T";
  /** Columna «MOTOR N°» de la figura 18.4.2. */
  motorNumero?: string;
  /** Columna «TERM.» de la figura 18.4.2: protección térmica del comando. */
  termico?: string;
  /** Figura del Anexo 18.4 elegida por el proyectista, si corrige la de oficio. */
  figuraAnexo?: "18.4.1" | "18.4.2" | "18.4.3";

  /**
   * Condiciones de instalación (RIC N°04 Tablas 4.4/4.5, 4.6 y 4.7). Si no se
   * declaran se usan los valores históricos del motor: 25 °C, familia 70 °C,
   * método B1 y solo los conductores del propio circuito.
   */
  temperaturaAmbC?: number;
  familiaAislacion?: FamiliaAislacion;
  metodoInstalacion?: MetodoInstalacionRIC;
  /** Conductores CON CARGA en el mismo ducto (suma de los circuitos agrupados). */
  conductoresActivosDucto?: number;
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

/** Lo que el proyectista declara del tablero; `undefined` = sin declarar. */
export interface TableroDeclarado {
  /** Interruptor general omnipolar (RIC N°02 6.6.2). */
  omnipolar?: boolean;
  /** Luz piloto de presencia de energía por fase (RIC N°02 6.2.14). */
  piloto?: boolean;
  /** Instrumentos de medida V e I por fase (RIC N°02 6.2.13). */
  instrumentos?: boolean;
  /** Icu del interruptor general (kA). */
  icuGeneralKA?: number;
  /** Icc en el empalme informada por la distribuidora (kA). */
  iccEmpalmeKA?: number;
}

export interface RICTableroInput {
  id: string;
  name: string;
  phases: 1 | 3;
  circuits: RICCircuitInput[];
  /** Declaraciones del tablero; sin ellas las reglas quedan «por verificar». */
  declarado?: TableroDeclarado;
}

export interface RICTableroComputed extends RICTableroInput {
  circuits: RICCircuitComputed[];
  diferenciales: RICDiferencial[];
  empalmeAmp: number;
  tipoEmpalme: "Monofásico" | "Trifásico";
  disyuntorGeneralAmp: number;
}

export interface CondicionesAmpacidad {
  temperaturaAmbC: number;
  familiaAislacion: FamiliaAislacion;
  metodoInstalacion: MetodoInstalacionRIC;
  /** Conductores con carga considerados para fn. */
  conductoresActivos: number;
  /** It — capacidad tabulada (A), RIC N°04 Tablas 4.4/4.5; null si no está tabulada. */
  ampacidadTabuladaA: number | null;
  /** ft — Tabla 4.7. */
  factorTemperatura: number;
  /** fn — Tabla 4.6. */
  factorAgrupamiento: number;
}

export interface CircuitAuditResult {
  circuitId: string;
  isValid: boolean;
  voltageDropPercent: number;
  currentIn: number; // Id — corriente de diseño (A)
  cableAmpacityCorregida: number; // Iz_corr — ampacidad corregida (A)
  /** Condiciones y factores con que se obtuvo Iz_corr (memoria 6.2.3.2.2). */
  condicionesAmpacidad?: CondicionesAmpacidad;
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
    ricRules: ReturnType<typeof runRicRules>;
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
  /**
   * Potencia instalada total (W). Si no se informa `potenciaFuerzaW`, se trata
   * toda como alumbrado y enchufes y se le aplica la Tabla 3.1 (RIC N°03).
   */
  potenciaTotalW: number;
  /**
   * Parte de `potenciaTotalW` que es fuerza o climatización (W). La Tabla 3.1
   * aplica solo al alumbrado (RIC N°03, 6.3): esta parte se demanda al 100 %.
   */
  potenciaFuerzaW?: number;
  longitudM: number;
  fases: 1 | 3;
  temperaturaAmbC: number;
  /** Conductores CON CARGA en el mismo ducto (el de tierra no cuenta). */
  numCondDucto: number;
  /** Método de instalación de la Tabla 4.4. Por defecto B1 (ducto adosado). */
  metodoInstalacion?: MetodoInstalacionRIC;
  /** Familia de aislación: 90 °C (RZ1-K, por defecto) o 70 °C (H07). */
  familiaAislacion?: FamiliaAislacion;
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
  /** Factores aplicados (Tablas 4.7 y 4.6) y conductores asociados. */
  factorTemperatura?: number;
  factorAgrupamiento?: number;
  seccionPEMm2?: number;
  /** Ø nominal de tubería (Tabla 4.19) para fases + neutro + tierra, si está tabulado. */
  ductoNominalMm?: number | null;
  /** Empalme normalizado que cubre la demanda (RIC N°01, Anexo 1.3). */
  empalmeAmp?: number;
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

/**
 * Diámetro exterior (mm) de un conductor de cobre aislado — RIC N°04, Tabla
 * N°4.17 (H07, uso interior). Para secciones fuera de tabla se estima por
 * área, de forma conservadora.
 */
function odConductorMm(seccionMm2: number): number {
  return (
    diametroExteriorCableMm(seccionMm2, "H07") ??
    Math.sqrt(seccionMm2) * 1.35 + 1.2
  );
}

const CANALIZACIONES_AREA: { id: string; areaInteriorMm2: number }[] = [
  { id: "pvc_16", areaInteriorMm2: Math.PI * (13.0 / 2) ** 2 },
  { id: "pvc_20", areaInteriorMm2: Math.PI * (16.8 / 2) ** 2 },
  { id: "pvc_25", areaInteriorMm2: Math.PI * (21.6 / 2) ** 2 },
  { id: "pvc_32", areaInteriorMm2: Math.PI * (28.0 / 2) ** 2 },
  // Diámetros nominales mayores de las Tablas 4.17/4.19 (diámetro interior típico).
  { id: "pvc_40", areaInteriorMm2: Math.PI * (35.6 / 2) ** 2 },
  { id: "pvc_50", areaInteriorMm2: Math.PI * (44.8 / 2) ** 2 },
  { id: "pvc_63", areaInteriorMm2: Math.PI * (57.0 / 2) ** 2 },
  { id: "pvc_75", areaInteriorMm2: Math.PI * (68.0 / 2) ** 2 },
  { id: "pvc_100", areaInteriorMm2: Math.PI * (91.0 / 2) ** 2 },
  { id: "emt_12", areaInteriorMm2: Math.PI * (15.8 / 2) ** 2 },
  { id: "emt_34", areaInteriorMm2: Math.PI * (20.9 / 2) ** 2 },
  { id: "emt_1", areaInteriorMm2: Math.PI * (26.6 / 2) ** 2 },
  { id: "emt_114", areaInteriorMm2: Math.PI * (35.1 / 2) ** 2 },
];

export class ElectricalEngine {
  private static readonly RHO_COPPER = 0.021;
  private static readonly TEMP_AMBIENTE_DEFAULT = 25;

  // Empalmes BT normalizados: ver `seleccionarEmpalme` (RIC N°01, Anexo 1.3).

  /** Factor ft — RIC N°04, Tabla 4.7 (según familia de aislación). */
  private static getTempFactor(
    temp: number,
    familia: FamiliaAislacion = "70C",
  ): number {
    return factorTemperatura(familia, "B1", temp);
  }

  /** Factor fn — RIC N°04, Tabla 4.6, sobre conductores CON CARGA. */
  private static getAgrupamientoFactor(conductoresActivos: number): number {
    return factorAgrupamiento(conductoresActivos);
  }

  /** Capacidad tabulada (A) de la Tabla 4.4, método B1, según familia. */
  private static ampacidadB1(seccionMm2: number, familia: FamiliaAislacion): number {
    return capacidadTabulada(seccionMm2, familia, "B1") ?? 0;
  }

  /**
   * Condiciones de instalación efectivas de un circuito: lo declarado o, si
   * falta, los valores históricos del motor. fn se calcula con los conductores
   * con carga del propio circuito o los del ducto, el que sea mayor.
   */
  private static condiciones(input: RICCircuitInput): {
    temperaturaAmbC: number;
    familia: FamiliaAislacion;
    metodo: MetodoInstalacionRIC;
    conductoresActivos: number;
  } {
    const propios = input.phases === 3 ? 3 : 2;
    const declarados = input.conductoresActivosDucto;
    return {
      temperaturaAmbC:
        typeof input.temperaturaAmbC === "number" &&
        Number.isFinite(input.temperaturaAmbC)
          ? input.temperaturaAmbC
          : this.TEMP_AMBIENTE_DEFAULT,
      familia: input.familiaAislacion ?? "70C",
      metodo: input.metodoInstalacion ?? "B1",
      conductoresActivos:
        typeof declarados === "number" && Number.isFinite(declarados)
          ? Math.max(propios, Math.floor(declarados))
          : propios,
    };
  }

  /** Iz_corr = It × ft × fn (RIC N°04, 6.2.6) con las condiciones del circuito. */
  private static ampacidadCircuito(
    seccionMm2: number,
    input: RICCircuitInput,
  ): { izCorregida: number; detalle: CondicionesAmpacidad } {
    const c = this.condiciones(input);
    const tabulada = capacidadTabulada(seccionMm2, c.familia, c.metodo);
    const ft = factorTemperatura(c.familia, c.metodo, c.temperaturaAmbC);
    const fn = factorAgrupamiento(c.conductoresActivos);
    return {
      izCorregida: (tabulada ?? 0) * ft * fn,
      detalle: {
        temperaturaAmbC: c.temperaturaAmbC,
        familiaAislacion: c.familia,
        metodoInstalacion: c.metodo,
        conductoresActivos: c.conductoresActivos,
        ampacidadTabuladaA: tabulada,
        factorTemperatura: ft,
        factorAgrupamiento: fn,
      },
    };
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
   * RIC N°03 — dimensionamiento de alimentadores y subalimentadores.
   * Delegado en `calculateFeeder` (única implementación, tablas oficiales).
   */
  public static auditAlimentador(input: AlimentadorInput): AlimentadorResult {
    return this.calculateFeeder(input);
  }

  /**
   * Tubería PVC para `numConductores` activos más el conductor de tierra.
   * Primero la Tabla 4.17 (RIC N°04, 7.16.1.12); si el tramo no está tabulado
   * (más de 5 conductores o sección fuera de tabla) se calcula por área con
   * los límites de la Tabla 4.21 (50 % / 33 %).
   */
  private static calcularDucto(
    sectionMm2: number,
    numConductores: number,
  ): string {
    const totalConductores = numConductores + 1; // incluye tierra (Tabla 4.21)
    const nominal = ductoNominalMm(sectionMm2, totalConductores, "H07");
    if (nominal !== null) return `pvc_${nominal}`;

    const areaFase = Math.PI * (odConductorMm(sectionMm2) / 2) ** 2;
    const areaTierra =
      Math.PI * (odConductorMm(seccionPEProteccion(sectionMm2)) / 2) ** 2;
    const totalArea = areaFase * numConductores + areaTierra;
    const minDuctoArea =
      totalArea / (ocupacionMaximaTuberiaPct(totalConductores) / 100);

    const seleccionado = CANALIZACIONES_AREA.filter((c) =>
      c.id.startsWith("pvc_"),
    )
      .sort((a, b) => a.areaInteriorMm2 - b.areaInteriorMm2)
      .find((c) => c.areaInteriorMm2 >= minDuctoArea);

    return seleccionado?.id ?? "pvc_100";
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

    const standardBreakers = [10, 16, 20, 25, 32, 40, 50, 63, 80, 100, 125, 160, 200, 250];
    const standardSections = [1.5, 2.5, 4, 6, 10, 16, 25, 35, 50, 70, 95, 120, 150, 185, 240];

    // Sección mínima — RIC N°04, 5.4 (iluminación 1,5 mm²; enchufes/fuerza 2,5 mm²).
    const minSectionByType =
      input.type === "ALUMBRADO"
        ? SECCION_MINIMA_MM2.ILUMINACION
        : SECCION_MINIMA_MM2.ENCHUFES;
    // Conductores del circuito: fases + neutro (el de tierra se suma en el ducto).
    const numCond = input.phases === 3 ? 4 : 2;

    let selectedBreaker = 10;
    let selectedSection = minSectionByType;
    const cond = this.condiciones(input);
    // H07Z1-K es de la familia 70 °C; en 90 °C se usa RZ1-K (Tabla 4.5).
    const conductorTipo = cond.familia === "70C" ? "H07Z1-K" : "RZ1-K";

    // Encontrar el par (Breaker, Sección) que cumple
    for (const section of standardSections) {
      if (section < minSectionByType) continue;

      // Tabla 4.4/4.5 (método declarado) × ft (4.7) × fn (4.6). Una sección sin
      // valor tabulado para ese método no se puede usar: se salta.
      const izCorregido = this.ampacidadCircuito(section, input).izCorregida;
      if (izCorregido <= 0) continue;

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
    // RIC N°03, 6.3: la Tabla 3.1 aplica solo al alumbrado (y enchufes de uso
    // general); la fuerza se demanda al 100 %.
    const potenciaAlumbradoYEnchufesW = computedCircuits
      .filter((c) => c.type === "ALUMBRADO" || c.type === "ENCHUFES")
      .reduce((sum, c) => sum + c.powerWatts, 0);
    const potenciaDemandadaWatts =
      this.calculateDemandedPower(potenciaAlumbradoYEnchufesW) +
      (potenciaTotalWatts - potenciaAlumbradoYEnchufesW);

    const demandaKW = potenciaDemandadaWatts / 1000;
    // Empalme normalizado — RIC N°01, Anexo 1.3 (monofásico hasta 63 A / 13 kW;
    // sobre eso, trifásico hasta 1000 A / 612 kW).
    const seleccion = seleccionarEmpalme(demandaKW, input.phases === 3 ? 3 : 1);
    const tipoEmpalme: "Monofásico" | "Trifásico" =
      seleccion.fases === 3 ? "Trifásico" : "Monofásico";

    const voltage = tipoEmpalme === "Trifásico" ? 380 : 220;
    const factor = tipoEmpalme === "Trifásico" ? Math.sqrt(3) : 1;
    const corrienteTotalAmp =
      potenciaDemandadaWatts / (voltage * factor * 0.93);

    // Empalme normalizado seleccionado por potencia de conexión — RIC N°01 Anexo 1.3
    const empalmeAmp = seleccion.empalme.amp;
    if (seleccion.excedeBajaTension) {
      warnings.push(
        `La demanda (${demandaKW.toFixed(1)} kW) supera el mayor empalme de baja tensión normalizado (612 kW): corresponde empalme en media tensión (RIC N°01 y N°13).`,
      );
    }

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
      // Tensión propia del circuito: un circuito monofásico en un tablero
      // trifásico trabaja a 220 V fase-neutro, no a 380 V (antes se auditaba
      // con la del tablero y se subestimaba la corriente en 42 %).
      const V = c.phases === 3 ? 380 : 220;
      const factorF = c.phases === 1 ? 2 : Math.sqrt(3);
      const Id =
        c.powerWatts / (V * (c.phases === 3 ? Math.sqrt(3) : 1) * c.fp);

      // ── Ampacidad corregida real (RIC N°4 Tabla 4.1) ────────────────────────
      // Tabla 4.4 (B1, familia 70 °C) × ft (4.7) × fn (4.6). El conductor de
      // tierra y el neutro de un circuito equilibrado no llevan carga.
      const amp = this.ampacidadCircuito(c.sectionMm2, c);
      const izCorregida = amp.izCorregida;

      // ── Caída de tensión (RIC N°3 Art. 5.1.3) ──────────────────────────────
      // ΔV = ρ · L · I · factor / S   (ρ=0.021 Ω·mm²/m para Cu)
      const vDrop =
        (factorF * c.lengthMeters * Id * this.RHO_COPPER) / c.sectionMm2;
      const vDropPct = (vDrop / V) * 100;

      // ── Ocupación de ducto (RIC N°04, 7.16.1.14, Tabla 4.21) ───────────────
      // ≤ 50 % con 1 conductor, ≤ 33 % con 2 o más (el de tierra se incluye).
      const odFase = odConductorMm(c.sectionMm2);
      const groundMm2 = seccionPEProteccion(c.sectionMm2); // RIC N°06, Anexo 6.7
      const odTierra = odConductorMm(groundMm2);
      const areaFase = Math.PI * (odFase / 2) ** 2;
      const areaTierra = Math.PI * (odTierra / 2) ** 2;
      const conductoresAreaTotal = areaFase * c.numConductores + areaTierra;
      const totalCond = c.numConductores + 1; // incluye conductor de tierra
      const fillLimit = ocupacionMaximaTuberiaPct(totalCond) / 100;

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

      if (amp.detalle.ampacidadTabuladaA === null) {
        warnings.push(
          `VERIFICAR RIC N°04: la sección ${c.sectionMm2} mm² no tiene capacidad tabulada para el método ${amp.detalle.metodoInstalacion} (${amp.detalle.familiaAislacion === "70C" ? "70 °C" : "90 °C"}); no se puede afirmar la ampacidad.`,
        );
        normativeRefs.push("RIC N°04 Tablas 4.4/4.5 — método sin capacidad tabulada");
      }
      if (amp.detalle.temperaturaAmbC > TEMPERATURA_MAX_TABULADA_C || amp.detalle.temperaturaAmbC < 5) {
        warnings.push(
          `VERIFICAR RIC N°04 Tabla 4.7: ${amp.detalle.temperaturaAmbC} °C está fuera del rango tabulado (5 a ${TEMPERATURA_MAX_TABULADA_C} °C); ft = ${amp.detalle.factorTemperatura.toFixed(2)} es el del extremo.`,
        );
        normativeRefs.push("RIC N°04 Tabla 4.7 — temperatura fuera de rango");
      }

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
          `INFRACCIÓN RIC N°04, 7.16.1.14 (Tabla 4.21): Ocupación ducto (${ocupacionPct.toFixed(1)}%) supera límite de ${(fillLimit * 100).toFixed(0)}% para ${totalCond} conductores.`,
        );
        normativeRefs.push("RIC N°04, 7.16.1.14 — Tabla 4.21: ocupación máx. de tuberías");
      }

      return {
        circuitId: c.id,
        isValid: warnings.length === 0,
        voltageDropPercent: vDropPct,
        currentIn: Id,
        cableAmpacityCorregida: izCorregida,
        condicionesAmpacidad: amp.detalle,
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
      // Reparto de diseño: los circuitos trifásicos se dividen en las tres
      // fases y los monofásicos se asignan, de mayor a menor, a la fase menos
      // cargada (lo que haría el proyectista al equilibrar el tablero).
      const powers = [0, 0, 0];
      computedCircuits
        .filter((c) => c.phases === 3)
        .forEach((c) => powers.forEach((_, k) => (powers[k] += c.powerWatts / 3)));
      [...computedCircuits]
        .filter((c) => c.phases !== 3)
        .sort((a, b) => b.powerWatts - a.powerWatts)
        .forEach((c) => {
          const k = powers.indexOf(Math.min(...powers));
          powers[k] += c.powerWatts;
        });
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
        omnipolar: input.declarado?.omnipolar,
        piloto: input.declarado?.piloto,
        instrumentos: input.declarado?.instrumentos,
        itm_general: empalmeAmp,
        icu_gen: input.declarado?.icuGeneralKA ?? null,
      },
      empalme: {
        icc_valor: input.declarado?.iccEmpalmeKA ?? null,
        icc_origen: input.declarado?.iccEmpalmeKA === undefined ? "sin declarar" : "distribuidora",
      },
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
      
      const groundMm2 = seccionPEProteccion(c.sectionMm2);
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

  // ── Alimentador principal — RIC N°03 (Tabla 3.1) y N°04 (Tablas 4.4, 4.6, 4.7) ─
  public static calculateFeeder(input: AlimentadorInput): AlimentadorResult {
    const warnings: string[] = [];
    const fuerzaW = Math.min(
      Math.max(input.potenciaFuerzaW ?? 0, 0),
      Math.max(input.potenciaTotalW, 0),
    );
    const alumbradoW = Math.max(input.potenciaTotalW - fuerzaW, 0);

    // ── Demanda: Tabla 3.1 solo al alumbrado; la fuerza al 100 % ─────────────
    let tipoN03: "CASA_HABITACION" | "COMERCIAL_OFICINA" | "OTRO";
    let normRef: string;
    switch (input.tipoEdificio) {
      case "VIVIENDA":
        tipoN03 = "CASA_HABITACION";
        normRef =
          "RIC N°03 Tabla 3.1 — Casa habitación: 100% primeros 3 kW · 35% (3–120 kW) · 25% sobre 120 kW";
        break;
      case "COMERCIO":
        tipoN03 = "COMERCIAL_OFICINA";
        normRef =
          "RIC N°03 Tabla 3.1 — Locales comerciales y oficinas: 100% primeros 50 kW · 80% sobre 50 kW";
        break;
      default:
        // Industrial / Lugar de reunión → «todo otro tipo»: 100 % sin reducción
        tipoN03 = "OTRO";
        normRef = "RIC N°03 Tabla 3.1 — Todo otro tipo: 100% sin reducción";
    }
    const demandedW = demandaAlumbradoW(alumbradoW, tipoN03) + fuerzaW;
    if (input.potenciaFuerzaW === undefined && tipoN03 !== "OTRO" && input.potenciaTotalW > 3000) {
      warnings.push(
        "No se separó la potencia de fuerza/climatización: la Tabla 3.1 (RIC N°03) aplica solo al alumbrado. Informe `potenciaFuerzaW` para no subestimar la demanda.",
      );
    }
    const factorDemanda = demandedW / Math.max(input.potenciaTotalW, 1);

    const voltage = input.fases === 3 ? 380 : 220;
    const phFactor = input.fases === 3 ? Math.sqrt(3) : 1;
    const Id = demandedW / (voltage * phFactor * 0.93);

    const familia: FamiliaAislacion = input.familiaAislacion ?? "90C";
    const metodo: MetodoInstalacionRIC = input.metodoInstalacion ?? "B1";
    const fTemp = factorTemperatura(familia, metodo, input.temperaturaAmbC);
    const fAgrup = factorAgrupamiento(input.numCondDucto);
    const kFactor = input.fases === 1 ? 2 : Math.sqrt(3);

    const sections = SECCIONES_NORMALIZADAS_MM2.filter(
      (sec) => sec >= SECCION_MINIMA_MM2.ALIMENTADOR,
    );
    const breakers = [
      16, 20, 25, 32, 40, 50, 63, 80, 100, 125, 160, 200, 250, 315, 400, 500, 630, 800, 1000,
    ];

    let selSection = sections[sections.length - 1];
    let selBreaker = 0;
    let found = false;
    for (const section of sections) {
      const it = capacidadTabulada(section, familia, metodo);
      if (it === null) continue;
      const iz = it * fTemp * fAgrup;
      const bk = breakers.find((In) => In >= Id && In <= iz);
      if (!bk) continue;
      const vdPct =
        ((kFactor * input.longitudM * Id * this.RHO_COPPER) / section / voltage) * 100;
      if (vdPct <= LIMITES_RIC.caidaTensionAlimentadorMaxPct) {
        selSection = section;
        selBreaker = bk;
        found = true;
        break;
      }
    }

    const itSel = capacidadTabulada(selSection, familia, metodo) ?? 0;
    const izCorregidaA = itSel * fTemp * fAgrup;
    if (!found) {
      const posibles = breakers.filter((d) => d <= izCorregidaA);
      selBreaker = posibles.length > 0 ? posibles[posibles.length - 1] : breakers[0];
      warnings.push(
        `Ninguna sección única hasta ${selSection} mm² cumple corriente y caída de tensión: usar conductores en paralelo (RIC N°04, 5.28.6; RIC N°03 Anexo 3.1) o revisar la longitud.`,
      );
    }
    const vDropV = (kFactor * input.longitudM * Id * this.RHO_COPPER) / selSection;
    const voltageDropPct = (vDropV / voltage) * 100;

    if (input.tipoEdificio === "LUGAR_REUNION") {
      warnings.push(
        "LUGAR DE REUNIÓN — RIC N°04: obligatorio conductor Libre de Halógenos (RZ1-K o H07Z1-K). Cables PVC/THHN prohibidos.",
      );
    }
    if (voltageDropPct > LIMITES_RIC.caidaTensionAlimentadorMaxPct) {
      warnings.push(
        `INFRACCIÓN RIC N°03, 5.1.3: ΔV alimentador ${voltageDropPct.toFixed(2)}% > ${LIMITES_RIC.caidaTensionAlimentadorMaxPct}%. Aumentar sección.`,
      );
    }
    if (Id > selBreaker) {
      warnings.push(
        `Regla de oro incumplida: Id ${Id.toFixed(1)} A > In ${selBreaker} A.`,
      );
    }
    if (input.temperaturaAmbC > 30) {
      warnings.push(
        `Temperatura ${input.temperaturaAmbC}°C → ft = ${fTemp.toFixed(2)} aplicado (RIC N°04, Tabla 4.7).`,
      );
    }
    if (input.temperaturaAmbC > 60) {
      warnings.push(
        "Temperatura ambiente sobre 60 °C: fuera de la Tabla 4.7; requiere estudio específico.",
      );
    }
    if (input.numCondDucto >= 4) {
      warnings.push(
        `Agrupamiento: ${input.numCondDucto} conductores con carga → fn = ${fAgrup.toFixed(2)} (RIC N°04, Tabla 4.6).`,
      );
    }
    const empalme = seleccionarEmpalme(demandedW / 1000, input.fases === 3 ? 3 : 1);
    if (empalme.excedeBajaTension) {
      warnings.push(
        "La demanda supera el mayor empalme de baja tensión normalizado (612 kW): corresponde media tensión (RIC N°13 y N°16).",
      );
    }

    return {
      factorDemanda,
      potenciaDemandadaW: demandedW,
      corrienteA: Id,
      seccionMm2: selSection,
      conductorTipo: familia === "90C" ? "RZ1-K" : "H07Z1-K",
      disyuntorAmp: selBreaker,
      voltageDropPct,
      izCorregidaA,
      cumpleVDrop: voltageDropPct <= LIMITES_RIC.caidaTensionAlimentadorMaxPct,
      warnings,
      normRef,
      factorTemperatura: fTemp,
      factorAgrupamiento: fAgrup,
      seccionPEMm2: seccionPEProteccion(selSection),
      ductoNominalMm: ductoNominalMm(
        selSection,
        input.fases === 3 ? 5 : 3,
        "FUERZA",
      ),
      empalmeAmp: empalme.empalme.amp,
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
      // Tabla 4.19: cables de fuerza (RZ1-K, RV-K), más voluminosos que H07.
      const od =
        diametroExteriorCableMm(c.seccionMm2, "FUERZA") ??
        odConductorMm(c.seccionMm2);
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
