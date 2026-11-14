import { describe, it, expect, vi, beforeEach } from "vitest";

const m = vi.hoisted(() => ({
  setDoc: vi.fn(),
  deleteDoc: vi.fn(),
  getDocs: vi.fn(),
  onSnapshot: vi.fn(),
  orderBy: vi.fn((campo: string) => ({ orderBy: campo })),
}));

vi.mock("@/lib/firebase", () => ({ db: {} }));
vi.mock("firebase/firestore", () => ({
  collection: (_db: unknown, path: string) => ({ _path: path }),
  doc: (_db: unknown, path: string, id: string) => ({ _path: `${path}/${id}` }),
  query: (c: { _path: string }, o: unknown) => ({ ...c, _order: o }),
  orderBy: m.orderBy,
  getDocs: m.getDocs,
  setDoc: m.setDoc,
  deleteDoc: m.deleteDoc,
  onSnapshot: m.onSnapshot,
}));

import { presupuestoMaestroService } from "../presupuestoMaestroService";

beforeEach(() => {
  vi.clearAllMocks();
  vi.spyOn(console, "error").mockImplementation(() => {});
});

describe("partidas", () => {
  it("savePartida hace merge para no pisar campos que el llamador omite (p. ej. el avance físico)", async () => {
    await presupuestoMaestroService.savePartida("p1", { id: "a", codigo: "1.001" } as never);
    expect(m.setDoc).toHaveBeenCalledWith(
      { _path: "proyectos/p1/presupuesto_partidas/a" },
      { id: "a", codigo: "1.001" },
      { merge: true },
    );
  });

  it("deletePartida borra el documento de esa partida", async () => {
    await presupuestoMaestroService.deletePartida("p1", "a");
    expect(m.deleteDoc).toHaveBeenCalledWith({ _path: "proyectos/p1/presupuesto_partidas/a" });
  });

  it("listPartidas devuelve el dato de cada documento", async () => {
    m.getDocs.mockResolvedValue({ docs: [{ data: () => ({ id: "a" }) }, { data: () => ({ id: "b" }) }] });
    expect(await presupuestoMaestroService.listPartidas("p1")).toEqual([{ id: "a" }, { id: "b" }]);
    expect(m.getDocs.mock.calls[0][0]._path).toBe("proyectos/p1/presupuesto_partidas");
  });

  it("subscribeToPartidas ordena por código, entrega los datos y devuelve la función para desuscribirse", () => {
    const unsub = vi.fn();
    m.onSnapshot.mockReturnValue(unsub);
    const cb = vi.fn();
    const r = presupuestoMaestroService.subscribeToPartidas("p1", cb);
    expect(r).toBe(unsub);
    const [q, ok, fallo] = m.onSnapshot.mock.calls[0];
    expect(q._path).toBe("proyectos/p1/presupuesto_partidas");
    expect(q._order).toEqual({ orderBy: "codigo" });
    ok({ docs: [{ data: () => ({ id: "a" }) }] });
    expect(cb).toHaveBeenCalledWith([{ id: "a" }]);
    fallo(new Error("x")); // un error de suscripción no rompe la pantalla
    expect(console.error).toHaveBeenCalled();
    expect(cb).toHaveBeenCalledTimes(1);
  });
});

describe("estados de pago", () => {
  it("saveEDP hace merge sobre el EDP", async () => {
    await presupuestoMaestroService.saveEDP("p1", { id: "e1", numero: 1 } as never);
    expect(m.setDoc).toHaveBeenCalledWith({ _path: "proyectos/p1/edps/e1" }, { id: "e1", numero: 1 }, { merge: true });
  });

  it("updateEDPEstado cambia solo el estado", async () => {
    await presupuestoMaestroService.updateEDPEstado("p1", "e1", "aprobado");
    expect(m.setDoc).toHaveBeenCalledWith({ _path: "proyectos/p1/edps/e1" }, { estado: "aprobado" }, { merge: true });
  });

  it("subscribeToEDPs ordena por número", () => {
    m.onSnapshot.mockReturnValue(vi.fn());
    const cb = vi.fn();
    presupuestoMaestroService.subscribeToEDPs("p1", cb);
    const [q, ok, fallo] = m.onSnapshot.mock.calls[0];
    expect(q._order).toEqual({ orderBy: "numero" });
    ok({ docs: [{ data: () => ({ id: "e1", numero: 1 }) }] });
    expect(cb).toHaveBeenCalledWith([{ id: "e1", numero: 1 }]);
    fallo(new Error("x"));
    expect(console.error).toHaveBeenCalled();
  });
});
