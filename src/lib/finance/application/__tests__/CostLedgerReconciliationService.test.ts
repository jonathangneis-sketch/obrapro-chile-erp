import { describe, expect, it, vi } from "vitest";

vi.mock("@/lib/firebase", () => ({ db: {} }));
vi.mock("firebase/firestore", () => ({
  collection: vi.fn(),
  getDocs: vi.fn(),
  query: vi.fn(),
  writeBatch: vi.fn(() => {
    throw new Error("no debería escribir");
  }),
  doc: vi.fn(),
}));

import {
  CORRECCION_HABILITADA,
  CostLedgerReconciliationService,
} from "../CostLedgerReconciliationService";
import type { ICostLedgerRepository } from "../../domain/repositories/CostLedgerRepository";

/**
 * La corrección automática del rollup queda bloqueada mientras la mano de
 * obra y los equipos no escriban en el ledger: corregir borraría ese costo.
 */
describe("CostLedgerReconciliationService.reconcileAndFixDrift", () => {
  it("está bloqueada y lo dice, sin leer ni escribir nada", async () => {
    expect(CORRECCION_HABILITADA).toBe(false);
    const list = vi.fn();
    const servicio = new CostLedgerReconciliationService({ list } as Partial<ICostLedgerRepository> as ICostLedgerRepository);
    await expect(servicio.reconcileAndFixDrift("org-1", "obra-1")).rejects.toThrow(/mano de obra y los equipos/);
    expect(list).not.toHaveBeenCalled();
  });
});
