/**
 * CONTRATOS DE DATOS — Sistema Eléctrico RIC/SEC (Capa 1 + Capa 2)
 *
 * Fuente única de tipos para el flujo: Input → Motor RIC → Validación → Documento.
 * Módulo PURO: sin React, sin imports de UI, sin side-effects.
 *
 * Normativa de referencia (numeración de pliegos a verificar contra SEC vigente):
 *   - RIC N°03: empalmes, alimentadores, demanda, caída de tensión
 *   - RIC N°04: conductores, canalización, ampacidad, factores de corrección
 *   - RIC N°06: puesta a tierra
 *   - RIC N°11/12/13: reglas activadas por destino de instalación
 *   - RIC N°18: simbología y representación unifilar
 *   - RIC N°19: verificación, pruebas, checklist
 */

import type { MetodoInstalacion } from "@/lib/data/conductorCatalog";

export type { MetodoInstalacion };

// ══════════════════════════════════════════════════════════════════════════════
//  ETIQUETA DE ORIGEN — separación cálculo normativo exacto vs referencial
// ══════════════════════════════════════════════════════════════════════════════

/**
 * Todo valor de salida debe declarar su origen.
 * - "normativo_exacto": derivado de fórmula/tabla RIC aplicada literalmente.
 * - "referencial": estimación, default o supuesto editable por el proyectista.
 * Regla de negocio: NUNCA presentar un valor referencial como exacto.
 */
export type Origen = "normativo_exacto" | "referencial";

// ══════════════════════════════════════════════════════════════════════════════
//  CAPA 1 — INPUT
// ══════════════════════════════════════════════════════════════════════════════

/**
 * Destino de la instalación — VARIABLE CENTRAL del proyecto eléctrico.
 * Activa reglas RIC específicas (Capa 2). Sin destino no hay cálculo normativo.
 * (Mapeo de pliegos marcado como hipótesis hasta verificación contra SEC vigente.)
 */
export type DestinoInstalacion =
  | "vivienda"
  | "comercial"
  | "oficinas"
  | "industrial"
  | "recinto_medico"
  | "estacionamiento"
  | "lugar_concurrencia";

export const DESTINOS_VALIDOS: readonly DestinoInstalacion[] = [
  "vivienda",
  "comercial",
  "oficinas",
  "industrial",
  "recinto_medico",
  "estacionamiento",
  "lugar_concurrencia",
] as const;

export type FuncionCircuito =
  | "alumbrado"
  | "enchufes"
  | "fuerza"
  | "calefaccion"
  | "especial";

export type Conexion = "mono" | "tri";
export type Fase = "L1" | "L2" | "L3";

export interface CircuitoInput {
  id: string;
  nombre: string;
  funcion: FuncionCircuito;
  conexion: Conexion;
  /** Obligatoria en monofásico para balance de fases; ignorada en trifásico. */
  fase?: Fase;
  potenciaW: number;   // > 0
  cantidad: number;    // entero ≥ 1
  longitudM: number;   // > 0
  fp: number;          // 0 < fp ≤ 1
}

export interface EmpalmeInput {
  tipo: Conexion;
  tensionV: 220 | 380;
  potenciaInstaladaW: number;       // > 0
  potenciaContratadaW?: number;     // opcional; si se da, > 0
}

export interface AmbienteInput {
  temperaturaC: number;             // rango físico razonable
  agrupamiento: number;             // entero ≥ 1
  metodo: MetodoInstalacion;
}

export interface AlimentadorInput {
  longitudM: number;                // > 0
  material: "Cu" | "Al";
}

export interface TierraInput {
  tipo: "electrodo" | "malla";
  /** Resistencia MEDIDA en terreno. null = pendiente de medición por TE1. */
  resistenciaMedidaOhm?: number | null;
}

/** Contrato de entrada completo del proyecto eléctrico. */
export interface ProyectoElectricoInput {
  nombre: string;
  destino: DestinoInstalacion;      // ← obligatorio
  empalme: EmpalmeInput;
  ambiente: AmbienteInput;
  alimentador: AlimentadorInput;
  circuitos: CircuitoInput[];       // al menos 1
  tierra?: TierraInput;
}

// ══════════════════════════════════════════════════════════════════════════════
//  VALIDACIÓN
// ══════════════════════════════════════════════════════════════════════════════

export type Severidad = "error" | "advertencia" | "info";

export interface ValidacionRIC {
  /** Código trazable, ej. "RIC03-5.1.3" o "INPUT-FP". */
  codigo: string;
  severidad: Severidad;
  mensaje: string;
  /** Ruta al campo conflictivo, ej. "circuitos[2].fp". */
  campo?: string;
  cumple: boolean;
}

/**
 * Resultado tipo Either para la validación dura de entrada.
 * `ok: false` ⇒ el motor NO debe ejecutarse.
 */
export type ResultadoValidacion =
  | { ok: true; advertencias: ValidacionRIC[] }
  | { ok: false; errores: ValidacionRIC[]; advertencias: ValidacionRIC[] };

// ══════════════════════════════════════════════════════════════════════════════
//  CAPA 2 — OUTPUT DEL MOTOR
// ══════════════════════════════════════════════════════════════════════════════

export interface EspecificacionConductor {
  seccionMm2: number;
  calibreComercial: string;
  ampacidadBaseA: number;
  ampacidadCorregidaA: number;
  kt: number;
  ka: number;
  seccionPEmm2: number;
  origen: Origen;
}

export interface EspecificacionProteccion {
  disyuntorA: number;
  poderCorteKA: number;
  curva: "B" | "C" | "D";
  diferencialmA: number;
  polos: "1P+N" | "2P" | "3P+N" | "4P";
  cumpleReglaOro: boolean;
  origen: Origen;
}

export interface ResultadoCircuitoRIC {
  input: CircuitoInput;
  corrienteDisenoA: number;
  caidaTerminalPct: number;
  caidaTotalPct: number;
  conductor: EspecificacionConductor;
  proteccion: EspecificacionProteccion;
  validaciones: ValidacionRIC[];
}

/**
 * Nivel de respaldo normativo de una regla:
 * - "verificada": cita literal confirmada contra el pliego SEC vigente.
 * - "conservadora": exigencia más estricta que la mínima, segura por defecto.
 * - "hipotesis": aplicabilidad o cita por confirmar — NO afirmar como exacta.
 */
export type Trazabilidad = "verificada" | "conservadora" | "hipotesis";

export interface ReglaActivada {
  codigo: string;          // "RIC11" o "RIC11-X.Y" cuando haya cita exacta
  pliego: "RIC11" | "RIC12" | "RIC13";
  destino: DestinoInstalacion;
  descripcion: string;
  exigencia: string;
  trazabilidad: Trazabilidad;
  /**
   * true = cumple · false = incumple (regla dura) · null = requiere
   * verificación manual / en terreno (no se puede afirmar automáticamente).
   */
  cumple: boolean | null;
  /** true ⇒ si cumple===false, bloquea exportación (RIC 19). */
  esDura: boolean;
}

// ══════════════════════════════════════════════════════════════════════════════
//  CHECKLIST RIC 19 — verificación previa a exportación
// ══════════════════════════════════════════════════════════════════════════════

export interface ChecklistItemRIC19 {
  id: string;
  descripcion: string;
  requerido: boolean;       // si true y !cumplido ⇒ bloquea
  cumplido: boolean;
  severidad: Severidad;
  detalle?: string;
}

export interface ChecklistRIC19 {
  items: ChecklistItemRIC19[];
  completo: boolean;            // todos los `requerido` cumplidos
  bloqueaExportacion: boolean;  // !completo
}

/**
 * Resumen de cumplimiento que alimenta el checklist RIC 19.
 * El motor (Capa 2) lo deriva de ResultadoMotorRIC; se mantiene como contrato
 * estrecho para que el checklist sea testeable sin fabricar el motor completo.
 */
export interface ResumenCumplimiento {
  entradaValida: boolean;
  circuitos: Array<{ nombre: string; cumpleTerminal: boolean; cumpleAmpacidad: boolean }>;
  caidaTotalMaxPct: number;
  balanceCumple: boolean;
  reglasDestino: ReglaActivada[];
}

export interface BalanceFases {
  L1kW: number;
  L2kW: number;
  L3kW: number;
  desbalancePct: number;
  cumple: boolean;       // ≤ 10%
}

export interface ResultadoMotorRIC {
  destino: DestinoInstalacion;
  demanda: {
    instaladaW: number;
    demandadaW: number;
    fdEfectivo: number;
    corrienteDisenoA: number;
    origen: Origen;
  };
  empalme: { clase: string; advertencia: string | null };
  alimentador: EspecificacionConductor & { caidaPct: number };
  balanceFases: BalanceFases;
  circuitos: ResultadoCircuitoRIC[];
  reglasDestino: ReglaActivada[];
  validaciones: ValidacionRIC[];   // globales
  cumpleGlobal: boolean;
}
