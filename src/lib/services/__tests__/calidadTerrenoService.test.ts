import { beforeEach, describe, expect, it, vi } from "vitest";

const h = vi.hoisted(() => ({ setDoc: vi.fn(), updateDoc: vi.fn(), onSnapshot: vi.fn(), getDocs: vi.fn(), BORRAR: { borrar: true } }));
vi.mock("@/lib/firebase", () => ({ db: {} }));
vi.mock("firebase/firestore", () => ({
  collection: (_db: unknown, ...p: string[]) => ({ ruta: p.join("/") }),
  doc: (c: { ruta: string }, id = "auto1") => ({ ruta: `${c.ruta}/${id}`, id }),
  setDoc: h.setDoc,
  updateDoc: h.updateDoc,
  onSnapshot: h.onSnapshot,
  getDocs: h.getDocs,
  deleteField: () => h.BORRAR,
}));

import { formHormigonado, formProbeta, type Hormigonado } from "@/lib/domain/calidad/hormigones";
import { formProtocolo, type Protocolo } from "@/lib/domain/calidad/protocolos";
import { listarPendientesCalidad } from "@/lib/repositories/CalidadTerrenoRepository";
import { calidadTerrenoService } from "../calidadTerrenoService";

const ctx = { proyectoId: "p1", organizationId: "org1", uid: "u1", exigePartida: false };
const form = formHormigonado({
  fecha: "2026-01-10", hora: "09:00", ubicacion: " Losa ", proveedor: "Proveedor Uno", guia: "123",
  tipoHormigon: "Según guía", volumenM3: 7.5, recepcion: "aceptado", responsable: "Jefe",
});
const camion = { id: "h1", fecha: "2026-01-10", probetas: { a: { id: "a", codigo: "P-1", edadDias: 7 } } } as unknown as Hormigonado;
const revisado = { tipo: "moldaje" as const, ubicacion: "Muro", fecha: "2026-01-10", puntos: [{ id: "1", texto: "Limpio", resultado: "conforme" as const }] };

beforeEach(() => {
  vi.clearAllMocks();
  // Sin señal: Firestore NO resuelve la promesa hasta que vuelve la conexión.
  h.setDoc.mockReturnValue(new Promise(() => {}));
  h.updateDoc.mockReturnValue(new Promise(() => {}));
});

describe("hormigonados", () => {
  it("sin señal devuelve de inmediato, con id del equipo y datos de la sesión", () => {
    const e = calidadTerrenoService.guardarHormigonado(ctx, { ...form, organizationId: "OTRA" } as typeof form);
    expect(e.id).toBe("auto1");
    const [ref, datos] = h.setDoc.mock.calls[0];
    expect(ref.ruta).toBe("proyectos/p1/hormigonados/auto1");
    expect(datos).toMatchObject({ organizationId: "org1", creadoPor: "u1", proyectoId: "p1", ubicacion: "Losa", volumenM3: 7.5 });
    expect(datos.creadoEn).toBe(datos.actualizadoEn);
    expect(Object.values(datos)).not.toContain(undefined);
  });
  it("no escribe si falta un dato o la sesión no está lista", () => {
    expect(() => calidadTerrenoService.guardarHormigonado(ctx, { ...form, guia: "" })).toThrow(/guía/);
    expect(() => calidadTerrenoService.guardarHormigonado({ ...ctx, organizationId: "" }, form)).toThrow(/sesión/);
    expect(h.setDoc).not.toHaveBeenCalled();
  });
  it("corregir borra el opcional que quedó vacío y no toca autoría ni probetas", () => {
    calidadTerrenoService.guardarHormigonado(ctx, form, camion);
    const [, cambios] = h.updateDoc.mock.calls[0];
    expect(cambios.conoMedido).toBe(h.BORRAR);
    for (const k of ["creadoPor", "creadoEn", "organizationId", "probetas"]) expect(cambios).not.toHaveProperty(k);
  });
  it("cada probeta se guarda en su propia clave (no pisa las demás)", () => {
    calidadTerrenoService.guardarProbeta(ctx, camion, formProbeta({ codigo: "P-2", edadDias: 28 }));
    const [, cambios] = h.updateDoc.mock.calls[0];
    expect(Object.keys(cambios).filter((k) => k !== "actualizadoEn")).toEqual([expect.stringMatching(/^probetas\.[\w-]+$/)]);
    expect(() => calidadTerrenoService.guardarProbeta(ctx, camion, formProbeta({ codigo: "P-1", edadDias: 28 }))).toThrow(/código/);
    expect(() => calidadTerrenoService.guardarProbeta(ctx, camion, formProbeta({ codigo: "P-1", edadDias: 28 }), "a")).not.toThrow();
  });
});

describe("protocolos", () => {
  const aprobado = { id: "x", ...revisado, aprobadoPor: "u9", aprobadoEn: "2026-01-10T12:00:00Z" } as unknown as Protocolo;
  it("aprobar deja quién y cuándo en la misma escritura", () => {
    calidadTerrenoService.aprobarProtocolo(ctx, formProtocolo(revisado), "Ana Prueba");
    expect(h.setDoc.mock.calls[0][1]).toMatchObject({ aprobadoPor: "u1", aprobadoPorNombre: "Ana Prueba", aprobadoEn: expect.any(String), puntos: revisado.puntos });
  });
  it("no aprueba con puntos sin revisar o no conformes", () => {
    for (const resultado of [undefined, "no_conforme" as const])
      expect(() => calidadTerrenoService.aprobarProtocolo(ctx, formProtocolo({ ...revisado, puntos: [{ id: "1", texto: "Limpio", resultado }] }), "Ana")).toThrow();
    expect(h.setDoc).not.toHaveBeenCalled();
  });
  it("un borrador que llega tarde quita la aprobación: nadie queda firmando cambios que no vio", () => {
    calidadTerrenoService.guardarProtocolo(ctx, formProtocolo(revisado), { id: "x", ...revisado } as unknown as Protocolo);
    const cambios = h.updateDoc.mock.calls[0][1] as Record<string, unknown>;
    for (const k of ["aprobadoPor", "aprobadoPorNombre", "aprobadoEn"]) expect(k in cambios).toBe(true);
  });
  it("quita una probeta sin resultado; con resultado no", () => {
    const camion = (extra: object) => ({ id: "c1", fecha: "2026-01-02", probetas: { a: { id: "a", codigo: "1", edadDias: 7, ...extra } } }) as never;
    calidadTerrenoService.quitarProbeta(ctx, camion({}), "a");
    expect("probetas.a" in (h.updateDoc.mock.calls[0][1] as object)).toBe(true);
    expect(() => calidadTerrenoService.quitarProbeta(ctx, camion({ resistenciaObtenida: 20 }), "a")).toThrow(/resultado/);
  });
  it("aprobado no se edita ni se vuelve a aprobar", () => {
    expect(() => calidadTerrenoService.guardarProtocolo(ctx, formProtocolo(revisado), aprobado)).toThrow(/aprobado/);
    expect(() => calidadTerrenoService.aprobarProtocolo(ctx, formProtocolo(revisado), "Ana", aprobado)).toThrow(/aprobado/);
    expect(h.updateDoc).not.toHaveBeenCalled();
  });
});

describe("lecturas", () => {
  it("marca lo que aún no llega al servidor", () => {
    const cb = vi.fn();
    calidadTerrenoService.suscribir("p1", "hormigonados", cb, vi.fn());
    const [, opciones, ok] = h.onSnapshot.mock.calls[0];
    expect(opciones).toEqual({ includeMetadataChanges: true });
    ok({ metadata: { fromCache: true }, docs: [{ id: "a", data: () => ({ guia: "1" }), metadata: { hasPendingWrites: true } }] });
    expect(cb).toHaveBeenCalledWith([{ id: "a", guia: "1", pendienteDeEnviar: true }], true);
  });
  it("listarPendientesCalidad lee solo los hormigones y avisa si salió de la caché", async () => {
    h.getDocs.mockImplementation(async (c: { ruta: string }) => ({
      metadata: { fromCache: c.ruta.endsWith("hormigonados") },
      docs: c.ruta.endsWith("hormigonados")
        ? [{ data: () => ({ fecha: "2020-01-01", probetas: { a: { id: "a", codigo: "1", edadDias: 7 } } }) }]
        : [{ data: () => ({ puntos: [{ id: "1", texto: "x", resultado: "no_conforme" }] }) }],
    }));
    expect(await listarPendientesCalidad("p1")).toEqual({ probetasPorEnsayar: 0, probetasVencidas: 1, desdeCache: true });
    expect(h.getDocs).toHaveBeenCalledTimes(1);
  });
  it("si la lectura falla, lanza (no devuelve ceros)", async () => {
    h.getDocs.mockRejectedValue(new Error("x"));
    await expect(listarPendientesCalidad("p1")).rejects.toThrow();
  });
});
