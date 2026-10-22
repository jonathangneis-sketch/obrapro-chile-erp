/**
 * DDD Types — Módulo Sanitario
 * Normativa: NCh 2485 · RIDAA DS N°50 · NCh 2702
 */

export type WaterMethod = "EQUIVALENT_LENGTH" | "KINETIC";
export type FuenteTipo = "GRAVEDAD" | "BOMBA";
export type MaterialTuberia =
  | "Cobre"
  | "Cobre Tipo L"
  | "Cobre Tipo K"
  | "PPR"
  | "PEX"
  | "PVC"
  | "PE";

// ── Agua Potable ────────────────────────────────────────────────────────────

export interface ArtefactoAP {
  id: string;
  tipo: string; // 'wc', 'lavamanos', 'ducha', etc.
  nombre: string;
  qi: number; // Gasto unitario L/min — RIDAA Anexo N°1 / NCh 2485
  ueh: number; // UEH para alcantarillado
  cantidad: number;
  esInterior: boolean; // true → V_max 2.0 m/s; false → V_max 2.5 m/s — DS N°50 Art. 52
}

export interface FittingAP {
  tipo: string; // 'codo90', 'tee', 'valvulaEsfera', etc.
  k: number; // Coeficiente de pérdida singular K (Jsing = ΣK × V²/2g)
  cantidad: number;
}

export interface TramoAP {
  id: string;
  nombre: string;
  longitudM: number;
  diametroInteriorMm: number;
  material: MaterialTuberia;
  qmpLmin: number; // QMP asignado — calculado por calculateQMP()
  cotaOrigen: number; // m.s.n.m. — para cascada de presiones
  cotaDestino: number;
  esInterior: boolean;
  fittings: FittingAP[]; // Sólo en modo KINETIC
}

export interface QMPResult {
  qmp: number;
  sumQI: number;
  formulaQMP: number;
  top2QI: number;
  excepcion: "UN_ARTEFACTO" | "DOS_ARTEFACTOS" | "FORMULA" | "TOP2";
}

export interface HeadLossResult {
  velocidadMs: number;
  longitudEfectiva: number; // L×1.5 (EQUIV) | L real (KINETIC)
  jTuberiaMcaM: number; // Gradiente hidráulico J (m.c.a./m)
  jTuberia: number; // Pérdida por fricción total (m.c.a.)
  jSingular: number; // Pérdida singular (m.c.a.) — 0 en EQUIV
  hfTotal: number; // hf total = jTuberia + jSingular (m.c.a.)
}

export interface TramoAPResult {
  tramo: TramoAP;
  headLoss: HeadLossResult;
  presionFinalMca: number;
  isVelocidadOk: boolean;
  isPresionOk: boolean;
  isValid: boolean;
  warnings: string[];
}

export interface RedAPResult {
  method: WaterMethod;
  qmpResult: QMPResult;
  medidorJmapMm: number;
  tramoResults: TramoAPResult[];
  isValid: boolean;
  warnings: string[];
}

// ── Alcantarillado ──────────────────────────────────────────────────────────

export interface TramoAlcantarillado {
  id: string;
  nombre: string;
  longitudM: number;
  pendientePercent: number;
  diametroMm: number;
  uehAcumuladas: number;
  cotaTerrenoOrigen: number;
  cotaTerrenoDestino: number;
  /** Anexo 6-B: colector principal (por defecto) o ramal secundario */
  tipo?: "PRINCIPAL" | "SECUNDARIA";
}

export interface TramoAlcantarilladoResult {
  tramo: TramoAlcantarillado;
  capacidadUEH: number;
  velocidadEstimadaMs: number;
  isCapacidadOk: boolean;
  isVelocidadOk: boolean;
  isValid: boolean;
  warnings: string[];
}

// ── Cámaras de Inspección ───────────────────────────────────────────────────

export interface CamaraCI {
  id: string;
  nombre: string;
  longitudM: number; // Longitud del tramo de salida de esta cámara
  pendientePercent: number; // Pendiente del tramo de salida
  cotaTerreno: number; // Cota de tapa/anillo de terreno (m.s.n.m.)
  diametroColectorMm: number;
}

export interface CamaCIResult {
  camara: CamaraCI;
  cotaRadierEntrada: number;
  cotaRadierSalida: number;
  alturaMm: number; // Altura total de excavación (mm)
  isValid: boolean;
  warnings: string[];
}
