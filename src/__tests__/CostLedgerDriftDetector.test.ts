import { describe, it, expect } from "vitest";
import {
  detectDrift,
  aggregateLedger,
  type PartidaSnapshot,
} from "@/lib/finance/application/CostLedgerDriftDetector";
import { CostLedgerEntry, type CostEntrySigno } from "@/lib/finance/domain/entities/CostLedgerEntry";
import {
  CostEntryCategory,
  CostEntryOriginType,
  CostEntryType,
} from "@/lib/finance/domain/enums/CostLedgerTypes";
import { Money } from "@/lib/finance/domain/value-objects/Money";
import { IdempotencyKey } from "@/lib/finance/domain/value-objects/IdempotencyKey";

function makeEntry(input: {
  id: string;
  obraId: string;
  tipo: CostEntryType;
  partidaId: string;
  monto: number;
  fecha: string;
  origenTipo: CostEntryOriginType;
  origenId: string;
  signo?: CostEntrySigno;
}): CostLedgerEntry {
  return CostLedgerEntry.create({
    id: input.id,
    orgId: "ORG-1",
    obraId: input.obraId,
    partidaId: input.partidaId,
    tipo: input.tipo,
    categoria: CostEntryCategory.MATERIALES,
    monto: new Money(input.monto, "CLP"),
    signo: input.signo ?? 1,
    origenTipo: input.origenTipo,
    origenId: input.origenId,
    fecha: input.fecha,
    creadoPor: "test",
    idempotencyKey: new IdempotencyKey(input.id),
  });
}

describe("CostLedgerDriftDetector", () => {
  it("debe agregar correctamente las entradas del ledger por partida", () => {
    const entries: CostLedgerEntry[] = [
      makeEntry({
        id: "1",
        obraId: "O-1",
        tipo: CostEntryType.COMPROMETIDO,
        partidaId: "P-1",
        monto: 100000,
        fecha: "2026-08-01",
        origenTipo: CostEntryOriginType.OC,
        origenId: "OC-1",
      }),
      makeEntry({
        id: "2",
        obraId: "O-1",
        tipo: CostEntryType.INCURRIDO,
        partidaId: "P-1",
        monto: 50000,
        fecha: "2026-08-02",
        origenTipo: CostEntryOriginType.RECEPCION,
        origenId: "SALIDA-1",
      }),
      makeEntry({
        id: "3",
        obraId: "O-1",
        tipo: CostEntryType.COMPROMETIDO,
        partidaId: "P-1",
        monto: 10000,
        fecha: "2026-08-03",
        origenTipo: CostEntryOriginType.OC,
        origenId: "OC-2",
        signo: -1, // Reversa
      }),
      makeEntry({
        id: "4",
        obraId: "O-1",
        tipo: CostEntryType.PAGADO, // No suma al comprometido ni incurrido (solo control de caja)
        partidaId: "P-1",
        monto: 10000,
        fecha: "2026-08-04",
        origenTipo: CostEntryOriginType.FACTURA,
        origenId: "PAGO-1",
      }),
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
      makeEntry({
        id: "1",
        obraId: "O-1",
        tipo: CostEntryType.COMPROMETIDO,
        partidaId: "P-1",
        monto: 100000,
        fecha: "2026-08-01",
        origenTipo: CostEntryOriginType.OC,
        origenId: "OC-1",
      }),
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
      makeEntry({
        id: "1",
        obraId: "O-1",
        tipo: CostEntryType.COMPROMETIDO,
        partidaId: "P-1",
        monto: 100000, // Ledger dice 100k
        fecha: "2026-08-01",
        origenTipo: CostEntryOriginType.OC,
        origenId: "OC-1",
      }),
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
      makeEntry({
        id: "1",
        obraId: "O-1",
        tipo: CostEntryType.INCURRIDO,
        partidaId: "P-FANTASMA",
        monto: 70000,
        fecha: "2026-08-01",
        origenTipo: CostEntryOriginType.RECEPCION,
        origenId: "SAL-1",
      }),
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
