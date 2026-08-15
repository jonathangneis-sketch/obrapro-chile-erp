import { describe, it, expect } from "vitest";
import {
  detectDrift,
  aggregateLedger,
  type PartidaSnapshot,
} from "@/lib/finance/application/CostLedgerDriftDetector";
import type { CostLedgerEntry } from "@/lib/finance/domain/entities/CostLedgerEntry";
import { CostEntryType } from "@/lib/finance/domain/enums/CostLedgerTypes";

describe("CostLedgerDriftDetector", () => {
  it("debe agregar correctamente las entradas del ledger por partida", () => {
    const entries: CostLedgerEntry[] = [
      {
        id: "1",
        obraId: "O-1",
        tipo: CostEntryType.COMPROMETIDO,
        partidaId: "P-1",
        monto: { amount: 100000, currency: "CLP" } as any,
        fecha: "2026-08-01",
        origenTipo: "OC",
        origenId: "OC-1",
        idempotencyKey: { value: "1" } as any,
      } as any,
      {
        id: "2",
        obraId: "O-1",
        tipo: CostEntryType.INCURRIDO,
        partidaId: "P-1",
        monto: { amount: 50000, currency: "CLP" } as any,
        fecha: "2026-08-02",
        origenTipo: "RECEPCION",
        origenId: "SALIDA-1",
        idempotencyKey: { value: "2" } as any,
      } as any,
      {
        id: "3",
        obraId: "O-1",
        tipo: CostEntryType.COMPROMETIDO,
        partidaId: "P-1",
        monto: { amount: 10000, currency: "CLP" } as any,
        fecha: "2026-08-03",
        origenTipo: "OC",
        origenId: "OC-2",
        idempotencyKey: { value: "3" } as any,
        signo: -1, // Reversa
      } as any,
      {
        id: "4",
        obraId: "O-1",
        tipo: CostEntryType.PAGADO, // No suma al comprometido ni incurrido (solo control de caja)
        partidaId: "P-1",
        monto: { amount: 10000, currency: "CLP" } as any,
        fecha: "2026-08-04",
        origenTipo: "FACTURA",
        origenId: "PAGO-1",
        idempotencyKey: { value: "4" } as any,
      } as any,
    ];

    const map = aggregateLedger(entries);
    const agg = map.get("P-1");
    expect(agg).toBeDefined();
    expect(agg?.sumComprometido).toBe(90000); // 100000 - 10000
    expect(agg?.sumIncurrido).toBe(50000);
    expect(agg?.entryCount).toBe(4);
  });

  it("debe reportar severidad OK si no hay drift", () => {
    const entries: CostLedgerEntry[] = [
      {
        id: "1",
        obraId: "O-1",
        tipo: CostEntryType.COMPROMETIDO,
        partidaId: "P-1",
        monto: { amount: 100000, currency: "CLP" } as any,
        fecha: "2026-08-01",
        origenTipo: "OC",
        origenId: "OC-1",
        idempotencyKey: { value: "1" } as any,
      } as any,
    ];
    const snapshots: PartidaSnapshot[] = [
      {
        partidaId: "P-1",
        costoComprometido: 100000,
        costoIncurridoTotal: 0,
      },
    ];

    const report = detectDrift("O-1", snapshots, entries);
    expect(report.partidasConDrift).toBe(0);
    expect(report.totalDriftAbsoluto).toBe(0);
  });

  it("debe detectar drift si la diferencia supera los umbrales", () => {
    const entries: CostLedgerEntry[] = [
      {
        id: "1",
        obraId: "O-1",
        tipo: CostEntryType.COMPROMETIDO,
        partidaId: "P-1",
        monto: { amount: 100000, currency: "CLP" } as any, // Ledger dice 100k
        fecha: "2026-08-01",
        origenTipo: "OC",
        origenId: "OC-1",
        idempotencyKey: { value: "1" } as any,
      } as any,
    ];
    const snapshots: PartidaSnapshot[] = [
      {
        partidaId: "P-1",
        costoComprometido: 105000, // Rollup dice 105k
        costoIncurridoTotal: 0,
      },
    ];

    const report = detectDrift("O-1", snapshots, entries);
    expect(report.partidasConDrift).toBe(1);
    expect(report.drifts[0].severity).toBe("WARNING"); // delta de 5000 está entre 1k y 50k
    expect(report.drifts[0].deltaComprometido).toBe(5000); // 105k - 100k
    expect(report.drifts[0].ledgerComprometido).toBe(100000);
    expect(report.drifts[0].rollupComprometido).toBe(105000);
    expect(report.totalDriftAbsoluto).toBe(5000);
  });

  it("debe reportar fuga silenciosa si la partida está en ledger pero no en rollup", () => {
    const entries: CostLedgerEntry[] = [
      {
        id: "1",
        obraId: "O-1",
        tipo: CostEntryType.INCURRIDO,
        partidaId: "P-FANTASMA",
        monto: { amount: 70000, currency: "CLP" } as any,
        fecha: "2026-08-01",
        origenTipo: "RECEPCION",
        origenId: "SAL-1",
        idempotencyKey: { value: "1" } as any,
      } as any,
    ];
    const snapshots: PartidaSnapshot[] = [];

    const report = detectDrift("O-1", snapshots, entries);
    expect(report.partidasConDrift).toBe(1);
    expect(report.drifts[0].severity).toBe("CRITICAL");
    expect(report.drifts[0].deltaIncurrido).toBe(-70000);
    expect(report.drifts[0].ledgerIncurrido).toBe(70000);
    expect(report.drifts[0].rollupIncurrido).toBe(0);
    expect(report.totalDriftAbsoluto).toBe(70000);
  });
});
