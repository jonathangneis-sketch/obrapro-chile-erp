import { describe, it, expect, vi, beforeEach } from "vitest";

/**
 * Cobrar la factura o la CxC de un EDP: el navegador ya NO toca el EDP (las
 * reglas lo niegan); delega en la acción de servidor, que deja todo pagado en
 * una transacción. Un documento que no viene de un EDP sigue yendo directo.
 */
const h = vi.hoisted(() => ({
  docs: new Map<string, Record<string, unknown> | undefined>(),
  updateDoc: vi.fn(),
  accion: vi.fn(),
  pagarNomina: vi.fn(),
  token: "token-falso" as string | undefined,
}));

vi.mock("../../firebase", () => ({
  db: {},
  auth: { get currentUser() { return h.token ? { getIdToken: async () => h.token } : null; } },
}));
vi.mock("@/app/actions/cobroEdpActions", () => ({ registrarCobroEdpAction: h.accion }));
vi.mock("@/app/actions/pagoNominaActions", () => ({ pagarCuentaNominaAction: h.pagarNomina }));
vi.mock("firebase/firestore", () => ({
  doc: (_db: unknown, ...partes: string[]) => ({ _path: partes.join("/") }),
  getDoc: async (ref: { _path: string }) => {
    const data = h.docs.get(ref._path);
    return { exists: () => data !== undefined, data: () => data };
  },
  updateDoc: h.updateDoc,
  collection: vi.fn(), getDocs: vi.fn(), addDoc: vi.fn(), setDoc: vi.fn(), deleteDoc: vi.fn(),
  query: vi.fn(), where: vi.fn(), orderBy: vi.fn(), limit: vi.fn(), serverTimestamp: vi.fn(),
  writeBatch: vi.fn(), runTransaction: vi.fn(), increment: vi.fn(), onSnapshot: vi.fn(),
  Timestamp: { now: vi.fn() },
}));

import { FinanzasRepository } from "../FinanzasRepository";

const rutasEscritas = () => h.updateDoc.mock.calls.map(([ref]) => (ref as { _path: string })._path);

beforeEach(() => {
  h.docs.clear();
  h.token = "token-falso";
  h.updateDoc.mockReset().mockResolvedValue(undefined);
  h.accion.mockReset().mockResolvedValue({ ok: true });
});

describe("cobrar la factura o la CxC de un EDP pasa por el servidor", () => {
  it("factura de origen EDP pagada → acción de servidor con la fecha; el navegador no escribe nada", async () => {
    h.docs.set("finanzas_facturacion/f1", { origen: "edp", edpId: "e1", projectId: "p1" });
    await FinanzasRepository.actualizarFactura("f1", { estado: "Pagada", fechaPago: "2026-11-14" });
    expect(h.accion).toHaveBeenCalledWith("token-falso", { origen: "factura", id: "f1", fechaPago: "2026-11-14" });
    expect(rutasEscritas()).toEqual([]);
  });

  it("CxC de un EDP cobrada → acción de servidor (usa proyectoId)", async () => {
    h.docs.set("cuentas_por_cobrar/edp_p1_e1", { edpId: "e1", proyectoId: "p1" });
    await FinanzasRepository.actualizarCuentaPorCobrar("edp_p1_e1", { estadoCobranza: "cobrado" });
    expect(h.accion).toHaveBeenCalledWith("token-falso", { origen: "cxc", id: "edp_p1_e1" });
    expect(rutasEscritas()).toEqual([]);
  });

  it("una factura que no viene de un EDP, u otro cambio de estado, no llama al servidor", async () => {
    h.docs.set("finanzas_facturacion/f2", { origen: "manual", edpId: "e1", projectId: "p1" });
    await FinanzasRepository.actualizarFactura("f2", { estado: "Pagada" });
    h.docs.set("finanzas_facturacion/f3", { origen: "edp", edpId: "e1", projectId: "p1" });
    await FinanzasRepository.actualizarFactura("f3", { estado: "Pendiente" });
    await FinanzasRepository.actualizarCuentaPorCobrar("x", { estadoCobranza: "pendiente" });
    expect(h.accion).not.toHaveBeenCalled();
    expect(rutasEscritas()).toEqual(["finanzas_facturacion/f2", "finanzas_facturacion/f3", "cuentas_por_cobrar/x"]);
  });

  it("si el servidor rechaza o falla, el cobro NO se da por hecho: lanza con mensaje para el usuario", async () => {
    h.docs.set("finanzas_facturacion/f1", { origen: "edp", edpId: "e1", projectId: "p1" });
    h.accion.mockResolvedValue({ ok: false, error: "Tu rol no tiene permiso para esta operación." });
    await expect(FinanzasRepository.actualizarFactura("f1", { estado: "Pagada" })).rejects.toThrow("Tu rol no tiene permiso");
    expect(rutasEscritas()).toEqual([]);
  });

  it("sin sesión no llama al servidor y pide volver a entrar", async () => {
    h.docs.set("finanzas_facturacion/f1", { origen: "edp", edpId: "e1", projectId: "p1" });
    h.token = undefined;
    await expect(FinanzasRepository.actualizarFactura("f1", { estado: "Pagada" })).rejects.toThrow(/sesión/);
    expect(h.accion).not.toHaveBeenCalled();
  });
});

describe("pagar la cuenta de una liquidación pasa por el servidor", () => {
  it("si está en borrador lanza el motivo y el navegador no escribe; conciliar tampoco la paga", async () => {
    h.docs.set("finanzas_facturacion/n1", { origen: "nomina", liquidacionId: "t1_2026-11" });
    h.pagarNomina.mockResolvedValue({ ok: false, error: "La liquidación está en borrador." });
    await expect(FinanzasRepository.actualizarFactura("n1", { estado: "Pagada" })).rejects.toThrow("borrador");
    await expect(FinanzasRepository.conciliarMovimiento("m1", "n1", "factura")).rejects.toThrow("borrador");
    expect(rutasEscritas()).toEqual([]);
  });
});

describe("conciliar un movimiento bancario con el cobro de un EDP", () => {
  it("manda el abono real del banco; si es parcial el documento sigue pendiente y se informa", async () => {
    h.docs.set("finanzas_facturacion/f1", { origen: "edp", edpId: "e1", projectId: "p1" });
    h.docs.set("finanzas_movimientos_bancarios/m1", { monto: 400_000 });
    h.accion.mockResolvedValue({ ok: true, parcial: true, saldoPendiente: 550_000 });
    const r = await FinanzasRepository.conciliarMovimiento("m1", "f1", "factura");
    expect(h.accion).toHaveBeenCalledWith("token-falso", {
      origen: "factura",
      id: "f1",
      montoCobrado: 400_000,
      movimientoId: "m1",
    });
    expect(r).toEqual({ cobroCompleto: false, saldoPendiente: 550_000 });
    expect(rutasEscritas()).toEqual(["finanzas_movimientos_bancarios/m1"]);
  });

  it("si el servidor rechaza el cobro, el movimiento NO queda conciliado", async () => {
    h.docs.set("finanzas_facturacion/f1", { origen: "edp", edpId: "e1", projectId: "p1" });
    h.docs.set("finanzas_movimientos_bancarios/m1", { monto: 950_000 });
    h.accion.mockResolvedValue({ ok: false, error: "No se pudo registrar el cobro." });
    await expect(FinanzasRepository.conciliarMovimiento("m1", "f1", "factura")).rejects.toThrow();
    expect(rutasEscritas()).toEqual([]);
  });

  it("una factura común se concilia como siempre (sin servidor)", async () => {
    h.docs.set("finanzas_facturacion/f9", { origen: "manual" });
    const r = await FinanzasRepository.conciliarMovimiento("m1", "f9", "factura");
    expect(h.accion).not.toHaveBeenCalled();
    expect(r.cobroCompleto).toBe(true);
    expect(rutasEscritas()).toEqual(["finanzas_facturacion/f9", "finanzas_movimientos_bancarios/m1"]);
  });
});
