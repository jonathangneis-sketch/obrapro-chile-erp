import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

vi.mock("@/lib/auth/moduloGuard", () => ({
  verificarModuloDelPlan: vi.fn(async () => ({ ok: true as const })),
}));
const m = vi.hoisted(() => ({
  sesion: vi.fn(),
  leerDoc: vi.fn(),
  set: vi.fn(),
}));

vi.mock("@/lib/auth/apiSession", async () => {
  const real = await vi.importActual<typeof import("@/lib/auth/apiSession")>("@/lib/auth/apiSession");
  return { ...real, verificarSesionStaff: m.sesion };
});
vi.mock("@/lib/firebaseAdmin", () => ({
  adminAuth: () => ({}),
  adminDb: () => ({
    collection: (nombre: string) => ({
      doc: (id?: string) =>
        id === undefined ? { id: "anexo-nuevo", set: m.set } : { get: () => m.leerDoc(nombre, id) },
    }),
  }),
}));
vi.mock("firebase-admin/firestore", () => ({ FieldValue: { serverTimestamp: () => "TS" } }));

import { POST } from "../route";

const llamar = (cuerpo: unknown, crudo = false) =>
  POST(
    new NextRequest("http://localhost/api/rrhh/contratos/anexos", {
      method: "POST",
      headers: { Authorization: "Bearer t", "Content-Type": "application/json" },
      body: crudo ? (cuerpo as string) : JSON.stringify(cuerpo),
    }),
  );

const valido = {
  trabajadorId: "t1",
  contratoId: "c1",
  tipo: "modificacion_sueldo",
  fechaModificacion: "2026-12-01",
};

beforeEach(() => {
  vi.clearAllMocks();
  vi.spyOn(console, "error").mockImplementation(() => undefined);
  m.sesion.mockResolvedValue({
    ok: true,
    sesion: { uid: "u1", organizationId: "org1", role: "editor", rolAplicacion: "RRHH" },
  });
  m.leerDoc.mockResolvedValue({ exists: true, data: () => ({ organizationId: "org1" }) });
  m.set.mockResolvedValue(undefined);
});

describe("POST /api/rrhh/contratos/anexos", () => {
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
    expect(m.leerDoc).not.toHaveBeenCalled();
    expect(m.set).not.toHaveBeenCalled();
  });

  it("JSON ilegible: 400", async () => {
    const res = await llamar("{roto", true);
    expect(res.status).toBe(400);
    expect(m.set).not.toHaveBeenCalled();
  });

  it.each([
    ["sin trabajadorId", { ...valido, trabajadorId: undefined }],
    ["sin contratoId", { ...valido, contratoId: undefined }],
    ["sin tipo", { ...valido, tipo: undefined }],
    ["sin fechaModificacion", { ...valido, fechaModificacion: undefined }],
  ])("faltan campos obligatorios (%s): 400", async (_n, cuerpo) => {
    const res = await llamar(cuerpo);
    expect(res.status).toBe(400);
    expect(m.set).not.toHaveBeenCalled();
  });

  it("contrato inexistente: 404", async () => {
    m.leerDoc.mockResolvedValue({ exists: false, data: () => undefined });
    const res = await llamar(valido);
    expect(res.status).toBe(404);
    expect(m.set).not.toHaveBeenCalled();
  });

  it("contrato de otra organización: 404 y no crea el anexo", async () => {
    m.leerDoc.mockResolvedValue({ exists: true, data: () => ({ organizationId: "orgAjena" }) });
    const res = await llamar(valido);
    expect(res.status).toBe(404);
    expect((await res.json()).error).toBe("Contrato no encontrado.");
    expect(m.set).not.toHaveBeenCalled();
  });

  it("trabajador distinto al del contrato: 400 y no crea el anexo", async () => {
    m.leerDoc.mockResolvedValue({
      exists: true,
      data: () => ({ organizationId: "org1", trabajadorId: "otro-trabajador" }),
    });
    const res = await llamar(valido);
    expect(res.status).toBe(400);
    expect((await res.json()).error).toBe("El anexo no corresponde al trabajador de este contrato.");
    expect(m.set).not.toHaveBeenCalled();
  });

  it("trabajador igual al del contrato: crea el anexo", async () => {
    m.leerDoc.mockResolvedValue({
      exists: true,
      data: () => ({ organizationId: "org1", trabajadorId: "t1" }),
    });
    const res = await llamar(valido);
    expect(res.status).toBe(201);
    expect(m.set).toHaveBeenCalledTimes(1);
  });

  it("crea el anexo con la organización y el autor de la sesión, ignorando el cuerpo", async () => {
    const res = await llamar({ ...valido, organizationId: "orgAjena", creadoPor: "otro", firmado: true });
    expect(res.status).toBe(201);
    expect(await res.json()).toEqual({ id: "anexo-nuevo" });
    expect(m.leerDoc).toHaveBeenCalledWith("contratos_trabajo", "c1");
    const doc = m.set.mock.calls[0][0];
    expect(doc).toMatchObject({
      organizationId: "org1",
      creadoPor: "u1",
      trabajadorId: "t1",
      contratoId: "c1",
      tipo: "modificacion_sueldo",
      fechaModificacion: "2026-12-01",
      firmado: false,
      creadoEn: "TS",
    });
    expect(JSON.stringify(doc)).not.toContain("orgAjena");
  });

  it("guarda solo los campos opcionales presentes (incluido el cero)", async () => {
    await llamar({
      ...valido,
      sueldoBaseAnterior: 500000,
      sueldoBaseNuevo: 650000,
      bonoColacionNuevo: 0,
      cargoNuevo: "Capataz",
    });
    const doc = m.set.mock.calls[0][0];
    expect(doc).toMatchObject({
      sueldoBaseAnterior: 500000,
      sueldoBaseNuevo: 650000,
      bonoColacionNuevo: 0,
      cargoNuevo: "Capataz",
    });
    expect(doc).not.toHaveProperty("clausulaLibre");
    expect(doc).not.toHaveProperty("lugarNuevo");
    expect(doc).not.toHaveProperty("horarioNuevo");
  });

  it("falla interna: 500 genérico, sin filtrar el error", async () => {
    m.set.mockRejectedValue(new Error("secreto-interno"));
    const res = await llamar(valido);
    expect(res.status).toBe(500);
    expect(JSON.stringify(await res.json())).not.toContain("secreto-interno");
  });
});
