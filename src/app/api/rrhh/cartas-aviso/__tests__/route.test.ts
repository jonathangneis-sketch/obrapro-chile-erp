import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

vi.mock("@/lib/auth/moduloGuard", () => ({
  verificarModuloDelPlan: vi.fn(async () => ({ ok: true as const })),
}));
import { verificarModuloDelPlan } from "@/lib/auth/moduloGuard";
const m = vi.hoisted(() => ({
  sesion: vi.fn(),
  getTrabajador: vi.fn(),
  set: vi.fn(),
  coleccion: vi.fn(),
  docId: vi.fn(),
}));

vi.mock("@/lib/auth/apiSession", async () => {
  const real = await vi.importActual<typeof import("@/lib/auth/apiSession")>("@/lib/auth/apiSession");
  return { ...real, verificarSesionStaff: m.sesion };
});
vi.mock("@/lib/firebaseAdmin", () => ({
  adminAuth: () => ({}),
  adminDb: () => ({
    collection: (nombre: string) => {
      m.coleccion(nombre);
      return {
        doc: (id?: string) => {
          m.docId(nombre, id);
          return id === undefined
            ? { id: "carta-nueva", set: m.set }
            : { get: () => m.getTrabajador(nombre, id) };
        },
      };
    },
  }),
}));
vi.mock("firebase-admin/firestore", () => ({ FieldValue: { serverTimestamp: () => "TS" } }));

import { POST } from "../route";

const llamar = (cuerpo: unknown, crudo = false) =>
  POST(
    new NextRequest("http://localhost/api/rrhh/cartas-aviso", {
      method: "POST",
      headers: { Authorization: "Bearer t", "Content-Type": "application/json" },
      body: crudo ? (cuerpo as string) : JSON.stringify(cuerpo),
    }),
  );

const valido = {
  trabajadorId: "t1",
  causal: "161",
  hechos: "  Reducción de faenas.  ",
  fechaTermino: "2026-12-31",
};

beforeEach(() => {
  vi.clearAllMocks();
  vi.spyOn(console, "error").mockImplementation(() => undefined);
  m.sesion.mockResolvedValue({
    ok: true,
    sesion: { uid: "u1", organizationId: "org1", role: "editor", rolAplicacion: "RRHH" },
  });
  m.getTrabajador.mockResolvedValue({ exists: true, data: () => ({ organizationId: "org1" }) });
  m.set.mockResolvedValue(undefined);
});

describe("POST /api/rrhh/cartas-aviso", () => {
  it("plan sin el módulo RRHH: 402 y no procesa nada", async () => {
    vi.mocked(verificarModuloDelPlan).mockResolvedValueOnce({ ok: false, status: 402, error: "Tu plan no incluye RRHH." });
    const res = await llamar(valido);
    expect(res.status).toBe(402);
    expect(await res.json()).toEqual({ error: "Tu plan no incluye RRHH." });
  });

  it("exige sesión de staff con los roles de nómina", async () => {
    await llamar(valido);
    const roles = m.sesion.mock.calls[0][1] as string[];
    expect(roles).toEqual(expect.arrayContaining(["SUPER_ADMIN", "ADMIN", "RRHH", "CONTADOR"]));
    expect(roles).not.toContain("BODEGUERO");
  });

  it("sin permiso: responde con el estado de la sesión y no escribe", async () => {
    m.sesion.mockResolvedValue({ ok: false, status: 403, error: "Sin permiso." });
    const res = await llamar(valido);
    expect(res.status).toBe(403);
    expect(m.set).not.toHaveBeenCalled();
    expect(m.coleccion).not.toHaveBeenCalled();
  });

  it("JSON ilegible: 400", async () => {
    const res = await llamar("{roto", true);
    expect(res.status).toBe(400);
    expect(m.set).not.toHaveBeenCalled();
  });

  it.each([
    ["sin trabajadorId", { ...valido, trabajadorId: undefined }],
    ["sin causal", { ...valido, causal: undefined }],
    ["sin hechos", { ...valido, hechos: "" }],
    ["sin fechaTermino", { ...valido, fechaTermino: undefined }],
  ])("faltan campos obligatorios (%s): 400", async (_n, cuerpo) => {
    const res = await llamar(cuerpo);
    expect(res.status).toBe(400);
    expect(m.set).not.toHaveBeenCalled();
  });

  it("trabajador inexistente: 404 y no escribe", async () => {
    m.getTrabajador.mockResolvedValue({ exists: false, data: () => undefined });
    const res = await llamar(valido);
    expect(res.status).toBe(404);
    expect(m.set).not.toHaveBeenCalled();
  });

  it("trabajador de otra organización: 404 sin revelar que existe", async () => {
    m.getTrabajador.mockResolvedValue({ exists: true, data: () => ({ organizationId: "orgAjena" }) });
    const res = await llamar(valido);
    expect(res.status).toBe(404);
    expect((await res.json()).error).toBe("Trabajador no encontrado.");
    expect(m.set).not.toHaveBeenCalled();
  });

  it("crea la carta con la organización y el autor de la sesión, ignorando el cuerpo", async () => {
    const res = await llamar({ ...valido, organizationId: "orgAjena", creadoPor: "otro", firmado: undefined });
    expect(res.status).toBe(201);
    expect(await res.json()).toEqual({ id: "carta-nueva" });
    expect(m.docId).toHaveBeenCalledWith("trabajadores", "t1");
    expect(m.set).toHaveBeenCalledTimes(1);
    const doc = m.set.mock.calls[0][0];
    expect(doc).toMatchObject({
      organizationId: "org1",
      creadoPor: "u1",
      trabajadorId: "t1",
      causal: "161",
      hechos: "Reducción de faenas.",
      fechaTermino: "2026-12-31",
      cotizacionesPagadas: true,
      firmado: false,
      creadoEn: "TS",
    });
    expect(JSON.stringify(doc)).not.toContain("orgAjena");
  });

  it("causal que no existe en el dominio: 400 y no escribe", async () => {
    const res = await llamar({ ...valido, causal: "inventada" });
    expect(res.status).toBe(400);
    expect((await res.json()).error).toBe("Causal de término no válida.");
    expect(m.set).not.toHaveBeenCalled();
  });

  it("guarda los opcionales solo si vienen y normaliza el monto a número", async () => {
    await llamar({
      ...valido,
      pagaIndemnizacionSustitutiva: true,
      montoSustitutiva: "450000",
      cotizacionesPagadas: false,
      folioInspeccion: "  F-123 ",
      firmado: true,
    });
    const doc = m.set.mock.calls[0][0];
    expect(doc).toMatchObject({
      pagaIndemnizacionSustitutiva: true,
      montoSustitutiva: 450000,
      cotizacionesPagadas: false,
      folioInspeccion: "F-123",
      // `firmado` enviado por el cliente se ignora: la firma la registra su propio flujo.
      firmado: false,
    });
  });

  it("sin opcionales: no incluye las claves", async () => {
    await llamar(valido);
    const doc = m.set.mock.calls[0][0];
    expect(doc).not.toHaveProperty("pagaIndemnizacionSustitutiva");
    expect(doc).not.toHaveProperty("montoSustitutiva");
    expect(doc).not.toHaveProperty("folioInspeccion");
  });

  it.each([
    ["un número", 123],
    ["un objeto", { texto: "x" }],
    ["una lista", ["a"]],
    ["solo espacios", "   "],
  ])("hechos que no es texto válido (%s): 400 y no escribe", async (_n, hechos) => {
    const res = await llamar({ ...valido, hechos });
    expect(res.status).toBe(400);
    expect(m.set).not.toHaveBeenCalled();
  });

  it("falla interna al guardar: 500 genérico, sin filtrar el error", async () => {
    m.set.mockRejectedValue(new Error("secreto-interno"));
    const res = await llamar(valido);
    expect(res.status).toBe(500);
    expect(JSON.stringify(await res.json())).not.toContain("secreto-interno");
  });

  it("falla interna al leer el trabajador: 500 genérico", async () => {
    m.getTrabajador.mockRejectedValue(new Error("secreto-interno"));
    const res = await llamar(valido);
    expect(res.status).toBe(500);
    expect(JSON.stringify(await res.json())).not.toContain("secreto-interno");
    expect(m.set).not.toHaveBeenCalled();
  });
});
