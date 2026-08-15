/**
 * ObraPro Chile — Cost Ledger Drift Detector (Fase 9)
 *
 * Compara el estado del rollup `presupuesto_partidas` (campos costoComprometido,
 * costoIncurridoTotal) contra la suma canónica del `cost_ledger`.
 *
 * Si la diferencia supera el umbral, reporta un DriftResult por partida
 * para que el módulo de reconciliación pueda corregir o alertar.
 *
 * ARQUITECTURA:
 *   cost_ledger  →  suma por (partidaId, tipo)  →  expected
 *   presupuesto_partidas                          →  actual
 *   |expected - actual| > threshold              →  DRIFT
 *
 * Esta función NO corrige el rollup automáticamente — solo detecta.
 * La corrección queda a cargo de CostLedgerReconciliationService
 * que puede aplicar `writeBatch` para recalcular.
 */

import type { CostLedgerEntry } from "@/lib/finance/domain/entities/CostLedgerEntry";
import { CostEntryType } from "@/lib/finance/domain/enums/CostLedgerTypes";

// ── Tipos ─────────────────────────────────────────────────────────────────────

export type DriftSeverity = "OK" | "WARNING" | "CRITICAL";

export interface PartidaSnapshot {
  partidaId: string;
  costoComprometido: number;
  costoIncurridoTotal: number;
}

export interface LedgerAggregate {
  partidaId: string;
  sumComprometido: number;
  sumIncurrido: number;
  entryCount: number;
}

export interface DriftResult {
  partidaId: string;
  severity: DriftSeverity;
  /** Delta entre lo que dice el rollup y lo que suma el Ledger */
  deltaComprometido: number;
  deltaIncurrido: number;
  /** Lo que dice el rollup */
  rollupComprometido: number;
  rollupIncurrido: number;
  /** Lo que suma el Ledger (fuente de verdad) */
  ledgerComprometido: number;
  ledgerIncurrido: number;
  entryCount: number;
}

export interface DriftReport {
  obraId: string;
  generadoEn: string; // ISO timestamp
  totalPartidas: number;
  partidasConDrift: number;
  drifts: DriftResult[];
  /** Drift acumulado en pesos (comprometido + incurrido) */
  totalDriftAbsoluto: number;
}

// ── Motor ─────────────────────────────────────────────────────────────────────

const WARNING_THRESHOLD_CLP = 1_000;  // $1.000 de diferencia → WARNING
const CRITICAL_THRESHOLD_CLP = 50_000; // $50.000 de diferencia → CRITICAL

/**
 * Agrega entradas del Cost Ledger por partidaId.
 * Filtra entradas REVERSA y solo suma tipos COMPROMETIDO e INCURRIDO.
 */
export function aggregateLedger(entries: CostLedgerEntry[]): Map<string, LedgerAggregate> {
  const map = new Map<string, LedgerAggregate>();

  for (const entry of entries) {
    if (!entry.partidaId) continue;

    const acc = map.get(entry.partidaId) ?? {
      partidaId: entry.partidaId,
      sumComprometido: 0,
      sumIncurrido: 0,
      entryCount: 0,
    };

    // signo: 1 (normal) o -1 (reversa)
    const signo = entry.signo ?? 1;

    if (entry.tipo === CostEntryType.COMPROMETIDO) {
      acc.sumComprometido += entry.monto.amount * signo;
    } else if (entry.tipo === CostEntryType.INCURRIDO) {
      acc.sumIncurrido += entry.monto.amount * signo;
    }
    // PAGADO y FORECAST_AJUSTE no afectan el rollup de costo ejecutado

    acc.entryCount++;
    map.set(entry.partidaId, acc);
  }

  return map;
}

/**
 * Compara rollup vs. agregado del Ledger y produce un reporte de drift.
 *
 * @param obraId     ID del proyecto
 * @param partidas   Array de snapshots del rollup actual (presupuesto_partidas)
 * @param entries    Todas las CostLedgerEntry de la obra
 */
export function detectDrift(
  obraId: string,
  partidas: PartidaSnapshot[],
  entries: CostLedgerEntry[],
): DriftReport {
  const ledgerMap = aggregateLedger(entries);
  const drifts: DriftResult[] = [];
  let totalDriftAbsoluto = 0;

  for (const partida of partidas) {
    const ledger = ledgerMap.get(partida.partidaId);

    const ledgerComprometido = ledger?.sumComprometido ?? 0;
    const ledgerIncurrido = ledger?.sumIncurrido ?? 0;

    const deltaComprometido = partida.costoComprometido - ledgerComprometido;
    const deltaIncurrido = partida.costoIncurridoTotal - ledgerIncurrido;

    const driftAbs = Math.abs(deltaComprometido) + Math.abs(deltaIncurrido);

    // Umbral adaptativo: $1.000 absolutos o 0.1% de lo presupuestado/comprometido/incurrido
    // Para no asustar con diferencias de redondeo proporcionales al tamaño de la partida.
    const baseCalculo = Math.max(partida.costoComprometido, partida.costoIncurridoTotal);
    const umbralWarning = Math.max(WARNING_THRESHOLD_CLP, baseCalculo * 0.001); // Max(1000, 0.1%)
    const umbralCritical = Math.max(CRITICAL_THRESHOLD_CLP, baseCalculo * 0.05); // Max(50000, 5%)

    let severity: DriftSeverity = "OK";
    if (driftAbs >= umbralCritical) {
      severity = "CRITICAL";
    } else if (driftAbs >= umbralWarning) {
      severity = "WARNING";
    }

    if (severity !== "OK") {
      drifts.push({
        partidaId: partida.partidaId,
        severity,
        deltaComprometido,
        deltaIncurrido,
        rollupComprometido: partida.costoComprometido,
        rollupIncurrido: partida.costoIncurridoTotal,
        ledgerComprometido,
        ledgerIncurrido,
        entryCount: ledger?.entryCount ?? 0,
      });
      totalDriftAbsoluto += driftAbs;
    }
  }

  // También detectar partidas que están en el Ledger pero NO en el rollup
  for (const [partidaId, ledger] of ledgerMap.entries()) {
    const enRollup = partidas.some((p) => p.partidaId === partidaId);
    if (!enRollup && (ledger.sumComprometido !== 0 || ledger.sumIncurrido !== 0)) {
      const driftAbs = Math.abs(ledger.sumComprometido) + Math.abs(ledger.sumIncurrido);
      drifts.push({
        partidaId,
        severity: "CRITICAL", // partida en el Ledger pero sin rollup = fuga silenciosa
        deltaComprometido: -ledger.sumComprometido,
        deltaIncurrido: -ledger.sumIncurrido,
        rollupComprometido: 0,
        rollupIncurrido: 0,
        ledgerComprometido: ledger.sumComprometido,
        ledgerIncurrido: ledger.sumIncurrido,
        entryCount: ledger.entryCount,
      });
      totalDriftAbsoluto += driftAbs;
    }
  }

  return {
    obraId,
    generadoEn: new Date().toISOString(),
    totalPartidas: partidas.length,
    partidasConDrift: drifts.length,
    drifts,
    totalDriftAbsoluto,
  };
}
