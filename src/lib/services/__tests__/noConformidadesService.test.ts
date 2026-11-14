import { describe, it, expect, vi, beforeEach } from "vitest";

const h = vi.hoisted(() => ({
  contador: undefined as undefined | { ultimo: number },
  sets: [] as Array<[string, unknown, unknown?]>,
  updateDoc: vi.fn(),
  onSnapshot: vi.fn(),
}));

vi.mock("@/lib/firebase", () => ({ db: {} }));
vi.mock("firebase/firestore", () => {
  let auto = 0;
  return {
    collection: (_db: unknown, ...p: string[]) => ({ _path: p.join("/") }),
    doc: (base: { _path?: string }, ...p: string[]) =>
      p.length === 0
        ? { _path: `${base._path}/auto${++auto}`, id: `auto${auto}` }
        : base && base._path && p.length === 1
          ? { _path: `${base._path}/${p[0]}`, id: p[0] }
          : { _path: p.join("/"), id: p[p.length - 1] },
    onSnapshot: h.onSnapshot,
    updateDoc: h.updateDoc,
    arrayUnion: (...v: unknown[]) => ({ _arrayUnion: v }),
    runTransaction: async (_db: unknown, fn: (tx: unknown) => unknown) =>
      fn({
        get: async () => ({ exists: () => h.contador !== undefined, data: () => h.contador }),
        set: (ref: { _path: string }, data: unknown, opts?: unknown) => h.sets.push([ref._path, data, opts]),
      }),
  };
});

import { noConformidadesService, ErrorNC } from "../noConformidadesService";

const datos = {
  fechaDeteccion: "2026-11-10",
  descripcion: "  Recubrimiento insuficiente en losa eje 3  ",
  origen: "ito" as const,
  gravedad: "menor" as const,
  responsable: " Jefe de obra ",
  fechaCompromiso: "2026-11-20",
  ubicacion: "",
};

beforeEach(() => {
  h.contador = undefined;
  h.sets = [];
  h.updateDoc.mockReset().mockResolvedValue(undefined);
  vi.spyOn(console, "error").mockImplementation(() => {});
});

describe("crear", () => {
  it("valida antes de escribir (sin datos inventados)", async () => {
    await expect(noConformidadesService.crear("p1", { ...datos, responsable: "" }, "u1")).rejects.toBeInstanceOf(ErrorNC);
    expect(h.sets).toHaveLength(0);
  });

  it("primera NC del proyecto: NC-001, Abierta, textos limpios, sin campos vacíos", async () => {
    const nc = await noConformidadesService.crear("p1", datos, "u1", "org1");
    expect(nc).toMatchObject({ numero: "NC-001", estado: "Abierta", descripcion: "Recubrimiento insuficiente en losa eje 3", responsable: "Jefe de obra", organizationId: "org1" });
    expect(nc).not.toHaveProperty("ubicacion");
    const [contador, registro] = h.sets;
    expect(contador).toEqual(["proyectos/p1/contadores/no_conformidades", { ultimo: 1 }, { merge: true }]);
    expect(registro[0]).toMatch(/^proyectos\/p1\/no_conformidades\//);
    expect(registro[1]).not.toHaveProperty("id");
  });

  it("continúa el correlativo del contador", async () => {
    h.contador = { ultimo: 41 };
    expect((await noConformidadesService.crear("p1", datos, "u1")).numero).toBe("NC-042");
  });
});

describe("cambiarEstado", () => {
  const nc = { id: "n1", numero: "NC-001", estado: "Abierta", gravedad: "menor", accionCorrectiva: "Reparar" } as never;

  it("aplica la transición válida con historial", async () => {
    await noConformidadesService.cambiarEstado("p1", nc, "En revisión", "u2");
    const [ref, patch] = h.updateDoc.mock.calls[0];
    expect(ref._path).toBe("proyectos/p1/no_conformidades/n1");
    expect(patch).toMatchObject({ estado: "En revisión" });
    expect(patch.historial._arrayUnion[0]).toMatchObject({ uid: "u2", de: "Abierta", a: "En revisión" });
  });

  it("rechaza una transición inválida sin escribir", async () => {
    await expect(noConformidadesService.cambiarEstado("p1", nc, "Cerrada", "u2")).rejects.toBeInstanceOf(ErrorNC);
    expect(h.updateDoc).not.toHaveBeenCalled();
  });

  it("al cerrar registra fecha y quién cerró", async () => {
    const enRev = { ...(nc as object), estado: "En revisión", verificacionEficacia: "Ensayo conforme" } as never;
    await noConformidadesService.cambiarEstado("p1", enRev, "Cerrada", "u3");
    expect(h.updateDoc.mock.calls[0][1]).toMatchObject({ estado: "Cerrada", cerradaPor: "u3" });
    expect(h.updateDoc.mock.calls[0][1].fechaCierre).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  });
});

describe("actualizarTratamiento", () => {
  it("no modifica una cerrada ni deja el responsable vacío", async () => {
    await expect(
      noConformidadesService.actualizarTratamiento("p1", { id: "n", estado: "Cerrada" } as never, { causaRaiz: "x" }),
    ).rejects.toThrow(/cerrada/);
    await expect(
      noConformidadesService.actualizarTratamiento("p1", { id: "n", estado: "Abierta" } as never, { responsable: "  " }),
    ).rejects.toThrow(/responsable/);
  });
  it("guarda los textos recortados", async () => {
    await noConformidadesService.actualizarTratamiento("p1", { id: "n", estado: "Abierta" } as never, { accionCorrectiva: "  Reparar  " });
    expect(h.updateDoc.mock.calls[0][1]).toMatchObject({ accionCorrectiva: "Reparar" });
  });
});

describe("suscribir", () => {
  it("entrega la lista con id y avisa los errores", () => {
    h.onSnapshot.mockReturnValue(() => {});
    const cb = vi.fn();
    const fallo = vi.fn();
    noConformidadesService.suscribir("p1", cb, fallo);
    const [, ok, err] = h.onSnapshot.mock.calls[0];
    ok({ docs: [{ id: "a", data: () => ({ numero: "NC-001" }) }] });
    expect(cb).toHaveBeenCalledWith([{ id: "a", numero: "NC-001" }]);
    err(new Error("x"));
    expect(fallo).toHaveBeenCalled();
  });
});
