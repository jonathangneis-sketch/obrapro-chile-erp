/**
 * DDD Types — Módulo Gas
 * Normativa: DS N°66/2007 SEC Chile
 */

// ── Re-exports del motor ─────────────────────────────────────────────────────
export type {
  GasType,
  GasFittings,
  GasSection,
  GasSectionResult,
  GasAuditResult,
} from "@/lib/engines/gas";

// ── Tipo de instalación ──────────────────────────────────────────────────────

/** Tipo de instalación GLP — determina limitaciones reglamentarias */
export type TipoInstalacionGLP =
  | "CILINDROS_45KG"
  | "TANQUE_120KG"
  | "TANQUE_500KG"
  | "TANQUE_1000KG";

/** Método para calcular longitudes equivalentes de accesorios */
export type MetodoFittings = "TABLA_IX" | "FACTOR_20PCT";

// ── Artefacto de gas ─────────────────────────────────────────────────────────

export interface ArtefactoGas {
  id: string;
  nombre: string;
  potenciaKw: number;
  /** Caudal unitario en m³/h (calculado de potencia y PCI) */
  caudalM3h?: number;
}

// ── Entrada de tramo ─────────────────────────────────────────────────────────

export interface GasTramoDomainInput {
  id: string;
  nombre: string;
  longitudFisicaM: number;
  diametroInteriorMm: number;
  material: "Cobre Tipo L" | "Cobre Tipo K" | "Acero Sch 40" | "PE SDR 11";
  /** Caudal simultáneo que circula por este tramo (m³/h) */
  caudalM3h: number;
  fittings: import("@/lib/engines/gas").GasFittings;
  /** Artefacto o punto de entrega al final del tramo (solo descriptivo) */
  artefacto?: string;
}

// ── Resultado por tramo ───────────────────────────────────────────────────────

export interface GasTramoResult {
  tramo: GasTramoDomainInput;
  leqFittingsM: number; // Longitud equivalente de accesorios (Tabla IX DS 66)
  longitudEfectivaM: number; // L_fisico + L_eq_fittings
  deltaPMbar: number;
  deltaPPa: number;
  deltaPAcumMbar: number; // ΔP acumulada desde la fuente
  deltaPAcumPa: number;
  velocidadMs: number;
  esCritico: boolean; // true si es el punto final del camino crítico (max ΔP acumulada)
  isValid: boolean;
  warnings: string[];
}

// ── Artefactos Tipo A — DS N°66 Art. 61, 62, 63 ─────────────────────────────

export type TipoVentilacionTipoA = "DIRECTA" | "INDIRECTA";

export interface ArtefactoTipoAInput {
  potenciaKw: number;
  /** Volumen bruto del recinto donde se instala el artefacto (m³) */
  volumenRecintoM3?: number;
  /** Superficie libre real de la celosía de ventilación (cm²) */
  superficieCelosiaRealCm2?: number;
  tipoVentilacion: TipoVentilacionTipoA;
}

export interface ArtefactoTipoAResult {
  potenciaKw: number;
  tipoVentilacion: TipoVentilacionTipoA;
  /** DS N°66 Art. 62: aplica cuando P > 16 kW */
  requiereVolumenMinimo: boolean;
  volumenMinimoM3: number | null;
  cumpleVolumen: boolean | null;
  /** DS N°66 Art. 63: aplica cuando P > 25 kW */
  requiereCelosiaEspecial: boolean;
  superficieCelosiaMinCm2: number;
  cumpleCelosia: boolean | null;
  warnings: string[];
}

// ── Resultado simultáneo ──────────────────────────────────────────────────────

export interface QMSResult {
  artefactosOrdenados: ArtefactoGas[];
  caudalSimultaneoM3h: number;
  factoresPorArtefacto: number[];
}

// ── Resultado batería ─────────────────────────────────────────────────────────

export interface BateriaResult {
  tipoInstalacion: TipoInstalacionGLP;
  potenciaTotalKw: number;
  caudalTotalM3h: number;
  temperaturaDisenoCelsius: number;
  tasaVaporizacionKgh: number; // kg/h por unidad al temp de diseño
  cantidadUnidades: number;
  cantidadMinimaPorRespaldo: number; // 2× para instalaciones críticas
  warnings: string[];
}

// ── Resultado red completa ────────────────────────────────────────────────────

export interface GasNetworkResult {
  gasType: import("@/lib/engines/gas").GasType;
  metodoFittings: MetodoFittings;
  comuna: string;
  temperaturaDisenoCelsius: number;
  qmsResult: QMSResult | null;
  tramoResults: GasTramoResult[];
  deltaPTotalMbar: number;
  deltaPTotalPa: number;
  deltaPMaxPermitidoMbar: number;
  deltaPMaxPermitidoPa: number;
  presionNominalMbar: number;
  tramoCriticoId: string | null;
  bateriaResult: BateriaResult | null;
  isValid: boolean;
  warnings: string[];
}
