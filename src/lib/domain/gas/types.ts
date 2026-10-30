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
  "CILINDROS_45KG" | "TANQUE_120KG" | "TANQUE_500KG" | "TANQUE_1000KG";

/** Método para calcular longitudes equivalentes de accesorios */
export type MetodoFittings = "TABLA_IX" | "FACTOR_20PCT" | "LONGITUD_REAL";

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
  /** Longitud equivalente real de accesorios ingresada por el proyectista (m). */
  longitudEquivalenteRealM?: number;
  diametroInteriorMm: number;
  material: "Cobre Tipo L" | "Cobre Tipo K" | "Acero Sch 40" | "PE SDR 11";
  /** Caudal simultáneo que circula por este tramo (m³/h) */
  caudalM3h: number;
  fittings: import("@/lib/engines/gas").GasFittings;
  /** Artefacto o punto de entrega al final del tramo (solo descriptivo) */
  artefacto?: string;
  /**
   * Nodos de la red (p. ej. «1» → «2»). Si TODOS los tramos los declaran, la
   * ΔP se acumula por recorrido desde el punto de abastecimiento; si no, la
   * tabla se trata como un único recorrido en serie y queda «verificar».
   */
  desde?: string;
  hasta?: string;
  /**
   * Tramo generado por «Red típica» o «Completar faltantes»: valores
   * ESTIMATIVOS (largo, diámetro) que el proyectista confirma o corrige.
   */
  propuesta?: boolean;
}

// ── Resultado por tramo ───────────────────────────────────────────────────────

export interface GasTramoResult {
  tramo: GasTramoDomainInput;
  leqFittingsM: number; // Longitud equivalente de accesorios (Tabla IX DS 66)
  longitudEfectivaM: number; // L_fisico + L_eq_fittings
  deltaPMbar: number;
  deltaPPa: number;
  deltaPAcumMbar: number; // ΔP acumulada desde la fuente por su recorrido
  deltaPAcumPa: number;
  velocidadMs: number;
  esCritico: boolean; // true si es el punto final del camino crítico (max ΔP acumulada)
  /** true si el tramo pertenece al recorrido más desfavorable. */
  enRecorridoCritico?: boolean;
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
  /**
   * «recorrido»: la ΔP se acumuló por recorrido sobre el árbol desde/hasta.
   * «serie»: sin nodos (o con nodos inválidos) la tabla se trató como un solo
   * recorrido en serie; con más de un tramo queda una advertencia VERIFICAR_.
   */
  modoAcumulacion?: "recorrido" | "serie";
  /** Recorridos desde el punto de abastecimiento a cada nodo terminal. */
  recorridos?: import("@/lib/gas/perdidaPorRecorrido").RecorridoGas[];
  recorridoCritico?: import("@/lib/gas/perdidaPorRecorrido").RecorridoGas | null;
  /** Suma de la ΔP de todos los tramos (no es un recorrido; sólo referencia). */
  sumaTodosLosTramosPa?: number;
  isValid: boolean;
  warnings: string[];
}
