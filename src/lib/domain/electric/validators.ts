/**
 * Pure validators — Módulo Eléctrico
 * Normativa: RIC N°2 · RIC N°3 · RIC N°4 · NCh Elec. 4/2003 · DS 594 MINSAL
 * Sin efectos secundarios. Sin imports de React ni estado.
 */

import {
  ElectricalEngine,
  LIMITES_RIC,
  type AlimentadorInput,
  type BPCInput,
  type TableroAuditResult,
  type AlimentadorResult,
  type BPCResult,
  type IPResult,
} from "@/lib/engines/electric";
import { CONDUCTORES_RIC_4 } from "@/lib/data/electricData";
import type {
  CircuitRow,
  ConductorDomainInput,
  CaidaDomainInput,
  CaidaResult,
  IluminacionDomainInput,
  IlumResult,
} from "./types";

// ── Constantes de dominio ────────────────────────────────────────────────────

const RHO_COPPER = 0.021; // Ω·mm²/m

/** Mínimos de iluminancia por tipo de recinto — DS 594 MINSAL */
export const RECINTOS_LUX: Array<{
  tipo: string;
  luxMin: number;
  norma: string;
}> = [
  { tipo: "Oficinas / Salas trabajo", luxMin: 500, norma: "DS 594 MINSAL" },
  { tipo: "Salas de reuniones", luxMin: 300, norma: "DS 594 MINSAL" },
  { tipo: "Aulas / Salas de clases", luxMin: 300, norma: "DS 594 MINSAL" },
  { tipo: "Recepción / Lobby", luxMin: 200, norma: "DS 594 MINSAL" },
  { tipo: "Pasillos / Circulaciones", luxMin: 100, norma: "DS 594 MINSAL" },
  { tipo: "Bodega / Almacenamiento", luxMin: 150, norma: "DS 594 MINSAL" },
  { tipo: "Taller / Maestranza", luxMin: 300, norma: "DS 594 MINSAL" },
  { tipo: "Baños / Vestuarios", luxMin: 150, norma: "DS 594 MINSAL" },
  { tipo: "Sala de máquinas", luxMin: 200, norma: "DS 594 MINSAL" },
  { tipo: "Estacionamiento cubierto", luxMin: 75, norma: "DS 594 MINSAL" },
];

// ── 1. Tablero eléctrico ─────────────────────────────────────────────────────

/**
 * Audita un tablero multi-circuito.
 * Regla de Oro RIC N°4 Art. 4.2: Id < In ≤ Iz_corr.
 * Diferencial RIC N°10: máx 3 circuitos / diferencial.
 * Omnipolar RIC N°2: ≥4 circuitos requiere corte omnipolar fase+neutro.
 */
export function validateTablero(
  circuitos: CircuitRow[],
  nombre: string,
  fases: 1 | 3,
): TableroAuditResult | null {
  if (circuitos.length === 0) return null;
  return ElectricalEngine.auditTablero({
    id: "T1",
    name: nombre,
    phases: fases,
    circuits: circuitos.map((c) => ({
      id: c._lid,
      name: c.name,
      powerWatts: c.powerWatts,
      lengthMeters: c.lengthMeters,
      cantidadCentros: c.cantidadCentros,
      type: c.type,
      location: c.location,
      phases: c.phases,
    })),
  });
}

// ── 2. Conductor simple ──────────────────────────────────────────────────────

/**
 * Dimensiona un único circuito terminal.
 * Devuelve un TableroAuditResult con 1 circuito para reutilizar los campos
 * de auditoría (regla de oro, ducto, ΔV).
 */
export function validateConductorSimple(
  input: ConductorDomainInput,
): TableroAuditResult | null {
  if (input.potenciaW <= 0) return null;
  return ElectricalEngine.auditTablero({
    id: "TS",
    name: "Conductor Simple",
    phases: input.fases,
    circuits: [
      {
        id: "cs",
        name: input.nombre,
        powerWatts: input.potenciaW,
        lengthMeters: input.longitudM,
        cantidadCentros: 1,
        type: input.tipo,
        location: input.ubicacion,
        phases: input.fases,
      },
    ],
  });
}

// ── 3. Caída de tensión ──────────────────────────────────────────────────────

/**
 * Calcula ΔV% para una sección y corriente dadas.
 *   Límite alimentador/subalimentador: ≤ 3% — RIC N°3 Art. 5.1.3
 *   Límite total acumulado: ≤ 5%           — RIC N°3 Art. 5.1.3
 */
export function validateCaida(input: CaidaDomainInput): CaidaResult | null {
  if (input.seccionMm2 <= 0 || input.corrienteA <= 0 || input.longitudM <= 0)
    return null;

  const k = input.fases === 3 ? Math.sqrt(3) : 2;
  const vDrop =
    (k * input.longitudM * input.corrienteA * RHO_COPPER) / input.seccionMm2;
  const pct = (vDrop / input.voltaje) * 100;
  const cond = CONDUCTORES_RIC_4.find((c) => c.seccionMm2 === input.seccionMm2);

  return {
    vDrop: Number(vDrop.toFixed(4)),
    pct: Number(pct.toFixed(3)),
    cumpleAlimentador: pct <= LIMITES_RIC.caidaTensionAlimentadorMaxPct,
    cumpleTotal: pct <= LIMITES_RIC.caidaTensionTotalMaxPct,
    iz: cond?.capacidadAmp ?? null,
  };
}

// ── 4. Alimentador / subalimentador ─────────────────────────────────────────

/**
 * Dimensiona el alimentador por factor de demanda según tipo de edificio.
 * RIC N°3 Table 3.1 — Factor de demanda por tipo de recinto.
 * Límite ΔV alimentador: ≤ 3% — RIC N°3 Art. 5.1.3.
 */
export function validateAlimentador(
  input: AlimentadorInput,
): AlimentadorResult | null {
  if (input.potenciaTotalW <= 0) return null;
  return ElectricalEngine.calculateFeeder(input);
}

// ── 5. Grado de protección IP ────────────────────────────────────────────────

/**
 * Calcula el código IP según IEC 60529.
 * Primer dígito: protección sólidos (0-6).
 * Segundo dígito: protección líquidos (0-8).
 */
export function validateIP(ipDust: number, ipWater: number): IPResult {
  return ElectricalEngine.calcIP(ipDust, ipWater);
}

// ── 6. Bandeja portaconductores (BPC) ────────────────────────────────────────

/**
 * Audita la ocupación de una bandeja portaconductores.
 * Límite BPC: ≤ 40% de la sección transversal libre — RIC N°4 Art. 6.3.
 * (Ductos/conduit: ≤ 33% para ≥3 conductores — ver calcularDucto en electric.ts)
 */
export function validateBPC(input: BPCInput): BPCResult | null {
  if (input.conductores.length === 0) return null;
  return ElectricalEngine.calcBPC(input);
}

// ── 7. Iluminación — Método de lúmenes ───────────────────────────────────────

/**
 * Dimensiona la cantidad de artefactos por el método de lúmenes.
 * Requisito mínimo: DS 594 MINSAL.
 */
export function validateIluminacion(
  input: IluminacionDomainInput,
): IlumResult | null {
  const area = input.largo * input.ancho;
  if (area <= 0 || input.flujoPorArtefactoLm <= 0) return null;

  const recinto =
    RECINTOS_LUX.find((r) => r.tipo === input.tipoRecinto) ?? RECINTOS_LUX[0];
  const flujoNec =
    (recinto.luxMin * area) /
    (input.factorUtilizacion * input.factorMantenimiento);
  const n = Math.ceil(flujoNec / input.flujoPorArtefactoLm);
  const luxReal =
    (n *
      input.flujoPorArtefactoLm *
      input.factorUtilizacion *
      input.factorMantenimiento) /
    area;

  return {
    area: Number(area.toFixed(2)),
    n,
    luxReal: Number(luxReal.toFixed(1)),
    flujoNec: Number(flujoNec.toFixed(0)),
    luxMin: recinto.luxMin,
    norma: recinto.norma,
    cumple: luxReal >= recinto.luxMin,
    densidad: Number(((n * 40) / area).toFixed(2)),
  };
}
