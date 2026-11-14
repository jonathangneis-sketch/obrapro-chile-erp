import { describe, it, expect, vi, beforeEach } from "vitest";

const h = vi.hoisted(() => ({
  docs: new Map<string, Record<string, unknown> | undefined>(),
  updateDoc: vi.fn(),
}));

vi.mock("../../firebase", () => ({ db: {} }));
vi.mock("firebase/firestore", () => ({
  doc: (_db: unknown, ...partes: string[]) => ({ _path: partes.join("/") }),
  getDoc: async (ref: { _path: string }) => {
    const data = h.docs.get(ref._path);
    return { exists: () => data !== undefined, data: () => data };
  },
  updateDoc: h.updateDoc,
  collection: vi.fn(),
  getDocs: vi.fn(),
  addDoc: vi.fn(),
  setDoc: vi.fn(),
  deleteDoc: vi.fn(),
  query: vi.fn(),
  where: vi.fn(),
  orderBy: vi.fn(),
  limit: vi.fn(),
  serverTimestamp: vi.fn(),
  writeBatch: vi.fn(),
  runTransaction: vi.fn(),
  increment: vi.fn(),
  Timestamp: { now: vi.fn() },
}));

import { FinanzasRepository } from "../FinanzasRepository";

const llamadasA = (prefijo: string) =>
  h.updateDoc.mock.calls.filter(([ref]) => (ref as { _path: string })._path.startsWith(prefijo));

beforeEach(() => {
  h.docs.clear();
  h.updateDoc.mockReset().mockResolvedValue(undefined);
  vi.spyOn(console, "warn").mockImplementation(() => {});
});

describe("cobrar la factura o la CxC de un EDP marca el EDP como pagado", () => {
  it("factura de origen EDP pagada → EDP pagado con la misma fecha", async () => {
    h.docs.set("finanzas_facturacion/f1", { origen: "edp", edpId: "e1", projectId: "p1" });
    await FinanzasRepository.actualizarFactura("f1", { estado: "Pagada", fechaPago: "2026-11-14" });
    const [[ref, patch]] = llamadasA("proyectos/");
    expect(ref._path).toBe("proyectos/p1/estados_de_pago/e1");
    expect(patch).toMatchObject({ estadoPago: "pagado", fechaPago: "2026-11-14" });
  });

  it("CxC de un EDP cobrada → EDP pagado (usa proyectoId)", async () => {
    h.docs.set("cuentas_por_cobrar/edp_p1_e1", { edpId: "e1", proyectoId: "p1", fechaPago: "2026-11-10" });
    await FinanzasRepository.actualizarCuentaPorCobrar("edp_p1_e1", { estadoCobranza: "cobrado" });
    const [[ref, patch]] = llamadasA("proyectos/");
    expect(ref._path).toBe("proyectos/p1/estados_de_pago/e1");
    expect(patch).toMatchObject({ estadoPago: "pagado", fechaPago: "2026-11-10" });
  });

  it("una factura que no viene de un EDP, u otro cambio de estado, no toca ningún EDP", async () => {
    h.docs.set("finanzas_facturacion/f2", { origen: "manual", edpId: "e1", projectId: "p1" });
    await FinanzasRepository.actualizarFactura("f2", { estado: "Pagada" });
    h.docs.set("finanzas_facturacion/f3", { origen: "edp", edpId: "e1", projectId: "p1" });
    await FinanzasRepository.actualizarFactura("f3", { estado: "Pendiente" });
    await FinanzasRepository.actualizarCuentaPorCobrar("x", { estadoCobranza: "pendiente" });
    expect(llamadasA("proyectos/")).toHaveLength(0);
  });

  it("si actualizar el EDP falla, el pago igual queda registrado (no lanza)", async () => {
    h.docs.set("finanzas_facturacion/f1", { origen: "edp", edpId: "e1", projectId: "p1" });
    h.updateDoc.mockImplementation(async (ref: { _path: string }) => {
      if (ref._path.startsWith("proyectos/")) throw new Error("permission-denied");
    });
    await expect(FinanzasRepository.actualizarFactura("f1", { estado: "Pagada" })).resolves.toBeUndefined();
    expect(llamadasA("finanzas_facturacion/")).toHaveLength(1);
    expect(console.warn).toHaveBeenCalled();
  });
});
