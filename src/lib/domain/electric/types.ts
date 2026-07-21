/**
 * DDD Types — Módulo Eléctrico
 * Normativa: RIC N°2 · RIC N°3 · RIC N°4 · NCh Elec. 4/2003 · DS 594 MINSAL
 *
 * Re-exporta los tipos del motor y añade las capas de dominio puro:
 * entrada por módulo, resultados tipados, tipos de UI estables.
 */

// ── Re-exports del motor ─────────────────────────────────────────────────────
export type {
  RICType,
  RICCircuitInput,
  RICCircuitComputed,
  RICTableroInput,
  RICTableroComputed,
  RICDiferencial,
  CircuitAuditResult,
  TableroAuditResult,
  AlimentadorInput,
  AlimentadorResult,
  BPCConductor,
  BPCInput,
  BPCResult,
  IPResult,
  TipoEdificio,
} from "@/lib/engines/electric";

// ── Tabs del calculador ──────────────────────────────────────────────────────
export type TabActiva =
  | "tablero"
  | "conductor"
  | "caida"
  | "iluminacion"
  | "alimentador"
  | "ip_bpc";

// ── Tablero ──────────────────────────────────────────────────────────────────

/** Fila de circuito con _lid estable para React key (no persiste en BD) */
export interface CircuitRow {
  _lid: string;
  id: string;
  name: string;
  powerWatts: number;
  lengthMeters: number;
  cantidadCentros: number;
  type: import("@/lib/engines/electric").RICType;
  location: "INTERIOR" | "EXTERIOR" | "BNUP";
  phases: 1 | 3;
}

// ── Conductor simple ─────────────────────────────────────────────────────────

export interface ConductorDomainInput {
  nombre: string;
  tipo: import("@/lib/engines/electric").RICType;
  potenciaW: number;
  longitudM: number;
  fases: 1 | 3;
  ubicacion: "INTERIOR" | "EXTERIOR" | "BNUP";
}

// ── Caída de tensión ─────────────────────────────────────────────────────────

export interface CaidaDomainInput {
  seccionMm2: number;
  corrienteA: number;
  longitudM: number;
  fases: 1 | 3;
  voltaje: 220 | 380;
}

export interface CaidaResult {
  vDrop: number;
  pct: number;
  /** ΔV ≤ 3% — límite del alimentador/subalimentador — RIC N°3 Art. 5.1.3 */
  cumpleAlimentador: boolean;
  /** ΔV ≤ 5% — límite total acumulado (alimentador + terminal) — RIC N°3 Art. 5.1.3 */
  cumpleTotal: boolean;
  iz: number | null;
}

// ── Iluminación ──────────────────────────────────────────────────────────────

export interface IluminacionDomainInput {
  tipoRecinto: string;
  largo: number;
  ancho: number;
  alturaUtil: number;
  flujoPorArtefactoLm: number;
  factorUtilizacion: number;
  factorMantenimiento: number;
}

export interface IlumResult {
  area: number;
  n: number;
  luxReal: number;
  flujoNec: number;
  luxMin: number;
  norma: string;
  cumple: boolean;
  /** Densidad de potencia estimada (W/m²) asumiendo 40 W/artefacto */
  densidad: number;
}

// ── Estado raíz del store ────────────────────────────────────────────────────

export interface ElectricInputState {
  tabActivo: TabActiva;
  nombreTablero: string;
  fasesTablero: 1 | 3;
  circuitos: CircuitRow[];
  conductor: ConductorDomainInput;
  caida: CaidaDomainInput;
  iluminacion: IluminacionDomainInput;
  alimentador: import("@/lib/engines/electric").AlimentadorInput;
  bpc: import("@/lib/engines/electric").BPCInput;
  ipDust: number;
  ipWater: number;
}
