import { beforeEach, describe, expect, it, vi } from "vitest";

const h = vi.hoisted(() => ({ setDoc: vi.fn(), updateDoc: vi.fn(), onSnapshot: vi.fn() }));
vi.mock("@/lib/firebase", () => ({ db: {} }));
vi.mock("firebase/firestore", () => ({
  collection: (_db: unknown, ...p: string[]) => ({ ruta: p.join("/") }),
  doc: (c: { ruta: string }, id = "nuevo") => ({ ruta: `${c.ruta}/${id}`, id }),
  query: (c: { ruta: string }, ...f: unknown[]) => ({ ...c, filtros: f }),
  where: (...a: unknown[]) => a,
  ...h,
}));

import { ErrorPrevencion, prevencionService } from "../prevencionService";

const autor = { uid: "u1", nombre: "Jefe Prueba", organizationId: "org1" };
const charla = {
  fecha: "2026-01-05",
  hora: "08:00",
  tema: "Altura",
  relator: "R",
  duracionMin: 10,
  contenido: "",
  partidaId: null,
  partidaNombre: null,
  asistentes: [{ id: "t1", nombre: "Uno" }],
  externos: [],
  dotacionTotal: 2,
};
const ast = {
  fecha: "2026-01-05",
  partidaId: null,
  partidaNombre: null,
  tarea: "Izar",
  responsable: "R",
  participantes: [{ id: "t1", nombre: "Uno" }],
  externos: [],
  pasos: [{ paso: "a", peligro: "b", control: "c" }],
};

beforeEach(() => {
  h.setDoc.mockReset().mockResolvedValue(undefined);
  h.updateDoc.mockReset().mockResolvedValue(undefined);
  h.onSnapshot.mockReset().mockReturnValue(() => {});
});

describe("prevencionService", () => {
  it("sin señal devuelve el id de inmediato aunque la confirmación no llegue nunca", () => {
    h.setDoc.mockReturnValue(new Promise(() => {}));
    expect(prevencionService.guardarCharla("p1", charla, autor).id).toBe("nuevo");
    const [ref, datos] = h.setDoc.mock.calls[0];
    expect(ref.ruta).toBe("proyectos/p1/charlas_seguridad/nuevo");
    expect(datos).toMatchObject({ organizationId: "org1", creadoPor: "u1", creadoEn: expect.any(String), actualizadoEn: expect.any(String) });
  });

  it("corregir una charla no cambia quién ni cuándo la creó", () => {
    prevencionService.guardarCharla("p1", charla, { ...autor, uid: "u2" }, "c1");
    const [ref, datos] = h.updateDoc.mock.calls[0];
    expect(ref.ruta).toBe("proyectos/p1/charlas_seguridad/c1");
    expect(datos).not.toHaveProperty("creadoPor");
    expect(datos).not.toHaveProperty("creadoEn");
  });

  it("sin empresa en la sesión no escribe", () => {
    expect(() => prevencionService.guardarCharla("p1", charla, { ...autor, organizationId: "" })).toThrow(ErrorPrevencion);
    expect(h.setDoc).not.toHaveBeenCalled();
  });

  it("cerrar deja quién y cuándo en la misma escritura; guardar borrador no", () => {
    prevencionService.guardarAst("p1", ast, autor);
    expect(h.setDoc.mock.calls[0][1]).toMatchObject({ estado: "borrador", cerradoPor: null, cerradoEn: null });
    prevencionService.guardarAst("p1", ast, autor, { actual: { id: "a1", estado: "borrador" }, cerrar: true });
    expect(h.updateDoc.mock.calls[0][1]).toMatchObject({
      estado: "cerrado",
      cerradoPor: "u1",
      cerradoPorNombre: "Jefe Prueba",
      cerradoEn: expect.any(String),
    });
  });

  it("un AST cerrado no se modifica", () => {
    expect(() =>
      prevencionService.guardarAst("p1", ast, autor, { actual: { id: "a1", estado: "cerrado" } }),
    ).toThrow(/cerrado/);
    expect(h.updateDoc).not.toHaveBeenCalled();
  });

  it("marca como pendiente lo que el servidor aún no confirma y filtra por día", () => {
    const cb = vi.fn();
    prevencionService.suscribirCharlas("p1", cb, vi.fn(), "2026-01-05");
    const [consulta, opciones, alLlegar] = h.onSnapshot.mock.calls[0];
    expect(consulta.filtros).toEqual([["fecha", "==", "2026-01-05"]]);
    expect(opciones).toEqual({ includeMetadataChanges: true });
    alLlegar({
      docs: [{ id: "c1", data: () => ({ tema: "Altura" }), metadata: { hasPendingWrites: true } }],
      metadata: { fromCache: true },
    });
    expect(cb).toHaveBeenCalledWith([{ id: "c1", tema: "Altura", pendiente: true }], true);
  });
});
