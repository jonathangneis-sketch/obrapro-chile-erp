import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

vi.mock("@/lib/auth/moduloGuard", () => ({
  verificarModuloDelPlan: vi.fn(async () => ({ ok: true as const })),
}));
const m = vi.hoisted(() => ({
  sesion: vi.fn(),
  limite: vi.fn(),
  leerDoc: vi.fn(),
  actualizar: vi.fn(),
  getTrabajador: vi.fn(),
  getOrg: vi.fn(),
  generar: vi.fn(),
  descargar: vi.fn(),
}));

vi.mock("@/lib/auth/apiSession", async () => {
  const real = await vi.importActual<typeof import("@/lib/auth/apiSession")>("@/lib/auth/apiSession");
  return { ...real, verificarSesionStaff: m.sesion };
});
vi.mock("@/lib/firebaseAdmin", () => ({
  adminAuth: () => ({}),
  adminDb: () => ({
    collection: (nombre: string) => ({
      doc: (id: string) => ({
        get: () => m.leerDoc(nombre, id),
        update: (datos: Record<string, unknown>) => m.actualizar(nombre, id, datos),
      }),
    }),
  }),
}));
vi.mock("firebase-admin/firestore", () => ({ FieldValue: { serverTimestamp: () => "TS" } }));
vi.mock("@/lib/infrastructure/rateLimiter", () => ({
  checkRateLimit: m.limite,
  getClientIp: () => "1.2.3.4",
}));
vi.mock("@/lib/utils/appOrigin", () => ({ resolverAppOrigin: () => "https://app.test" }));
vi.mock("@/lib/repositories/LiquidacionAdminRepository", () => ({
  liquidacionAdminRepository: { getTrabajador: m.getTrabajador, getOrganizacionCompleta: m.getOrg },
}));
vi.mock("@/lib/pdf/marca/empresaDocumento", () => ({
  empresaDocumentoDesdeOrganizacion: (o: Record<string, unknown>) => ({ razonSocial: o.razonSocial }),
}));
vi.mock("@/lib/services/pdf/contratoPdfService", () => ({
  generarYSubirContratoPdf: m.generar,
  descargarPdfContrato: m.descargar,
  rutaStorageContrato: (c: { id: string }) => `contratos/${c.id}.pdf`,
  numeroDocumentoContrato: (c: { id: string }) => `CT-${c.id}`,
}));

import { GET, POST } from "../route";

const contratoDe = (org: string, extra: Record<string, unknown> = {}) => ({
  exists: true,
  id: "c1",
  data: () => ({ organizationId: org, trabajadorId: "t1", estadoContrato: "pendiente_firma", ...extra }),
});

const get = (id = "c1") =>
  GET(new NextRequest(`http://localhost/api/rrhh/contratos/generar/${id}`, { headers: { Authorization: "Bearer t" } }), {
    params: Promise.resolve({ id }),
  });

const post = (id = "c1") =>
  POST(
    new NextRequest(`http://localhost/api/rrhh/contratos/generar/${id}`, {
      method: "POST",
      headers: { Authorization: "Bearer t" },
    }),
    { params: Promise.resolve({ id }) },
  );

beforeEach(() => {
  vi.clearAllMocks();
  vi.spyOn(console, "error").mockImplementation(() => undefined);
  m.sesion.mockResolvedValue({
    ok: true,
    sesion: { uid: "u1", organizationId: "org1", role: "editor", rolAplicacion: "RRHH" },
  });
  m.limite.mockResolvedValue({ allowed: true });
  m.leerDoc.mockResolvedValue(contratoDe("org1"));
  m.actualizar.mockResolvedValue(undefined);
  m.getTrabajador.mockResolvedValue({
    nombres: "Ana",
    apellidos: "Pérez",
    rut: "11.111.111-1",
    cargoId: "maestro",
    emailPersonal: "ana@correo.cl",
  });
  m.getOrg.mockResolvedValue({ razonSocial: "Constructora SpA" });
  m.descargar.mockResolvedValue(Buffer.from("%PDF-contrato"));
  m.generar.mockResolvedValue({
    buffer: Buffer.from("%PDF-nuevo"),
    pdfHash: "hash1",
    contenidoHash: "chash1",
    codigoVerificacion: "COD123",
    almacenado: true,
    storagePath: "contratos/c1.pdf",
  });
});

describe("GET /api/rrhh/contratos/generar/[id]", () => {
  it("exige sesión de staff con los roles de nómina", async () => {
    await get();
    const roles = m.sesion.mock.calls[0][1] as string[];
    expect(roles).toEqual(expect.arrayContaining(["SUPER_ADMIN", "ADMIN", "RRHH", "CONTADOR"]));
    expect(roles).not.toContain("BODEGUERO");
  });

  it("sin permiso: responde con el estado de la sesión y no lee el contrato", async () => {
    m.sesion.mockResolvedValue({ ok: false, status: 403, error: "Sin permiso." });
    const res = await get();
    expect(res.status).toBe(403);
    expect(m.leerDoc).not.toHaveBeenCalled();
  });

  it("contrato inexistente: 404", async () => {
    m.leerDoc.mockResolvedValue({ exists: false, id: "c1", data: () => undefined });
    expect((await get()).status).toBe(404);
    expect(m.descargar).not.toHaveBeenCalled();
  });

  it("contrato de otra organización: 404 y no descarga el PDF", async () => {
    m.leerDoc.mockResolvedValue(contratoDe("orgAjena"));
    const res = await get();
    expect(res.status).toBe(404);
    expect(m.descargar).not.toHaveBeenCalled();
  });

  it("PDF aún no generado: 409", async () => {
    m.descargar.mockResolvedValue(null);
    expect((await get()).status).toBe(409);
  });

  it("entrega el PDF privado, sin caché y con nosniff", async () => {
    const res = await get();
    expect(res.status).toBe(200);
    expect(m.leerDoc).toHaveBeenCalledWith("contratos_trabajo", "c1");
    expect(m.descargar).toHaveBeenCalledWith("contratos/c1.pdf");
    expect(res.headers.get("Content-Type")).toBe("application/pdf");
    expect(res.headers.get("Content-Disposition")).toBe('inline; filename="Contrato_CT-c1.pdf"');
    expect(res.headers.get("Cache-Control")).toContain("no-store");
    expect(res.headers.get("X-Content-Type-Options")).toBe("nosniff");
    expect(Buffer.from(await res.arrayBuffer()).toString()).toBe("%PDF-contrato");
  });

  it("falla interna: 500 genérico, sin filtrar el error", async () => {
    m.descargar.mockRejectedValue(new Error("secreto-interno"));
    const res = await get();
    expect(res.status).toBe(500);
    expect(JSON.stringify(await res.json())).not.toContain("secreto-interno");
  });
});

describe("POST /api/rrhh/contratos/generar/[id]", () => {
  it("exige sesión de staff con los roles de nómina", async () => {
    await post();
    const roles = m.sesion.mock.calls[0][1] as string[];
    expect(roles).toEqual(expect.arrayContaining(["SUPER_ADMIN", "ADMIN", "RRHH", "CONTADOR"]));
  });

  it("sin permiso: no genera nada", async () => {
    m.sesion.mockResolvedValue({ ok: false, status: 401, error: "Sesión inválida." });
    const res = await post();
    expect(res.status).toBe(401);
    expect(m.generar).not.toHaveBeenCalled();
    expect(m.limite).not.toHaveBeenCalled();
  });

  it("límite de solicitudes: 429 por usuario y no genera", async () => {
    m.limite.mockResolvedValue({ allowed: false });
    const res = await post();
    expect(res.status).toBe(429);
    expect(m.limite.mock.calls[0][0]).toBe("generar-contrato:u1");
    expect(m.generar).not.toHaveBeenCalled();
  });

  it("contrato inexistente: 404", async () => {
    m.leerDoc.mockResolvedValue({ exists: false, id: "c1", data: () => undefined });
    expect((await post()).status).toBe(404);
    expect(m.generar).not.toHaveBeenCalled();
  });

  it("contrato de otra organización: 404 y no genera ni actualiza", async () => {
    m.leerDoc.mockResolvedValue(contratoDe("orgAjena"));
    const res = await post();
    expect(res.status).toBe(404);
    expect(m.generar).not.toHaveBeenCalled();
    expect(m.actualizar).not.toHaveBeenCalled();
  });

  it("trabajador no encontrado: 404 y no genera", async () => {
    m.getTrabajador.mockResolvedValue(null);
    const res = await post();
    expect(res.status).toBe(404);
    expect(m.generar).not.toHaveBeenCalled();
  });

  it("organización sin datos: 404 y no genera", async () => {
    m.getOrg.mockResolvedValue(null);
    const res = await post();
    expect(res.status).toBe(404);
    expect(m.generar).not.toHaveBeenCalled();
  });

  it("trabajador y organización se piden con la organización de la sesión", async () => {
    await post();
    expect(m.getTrabajador).toHaveBeenCalledWith("t1", "org1");
    expect(m.getOrg).toHaveBeenCalledWith("org1");
  });

  it("genera, actualiza Firestore con hashes y autor, y entrega el PDF", async () => {
    const res = await post();
    expect(res.status).toBe(200);
    expect(m.actualizar).toHaveBeenCalledWith(
      "contratos_trabajo",
      "c1",
      expect.objectContaining({
        pdfStoragePath: "contratos/c1.pdf",
        pdfHash: "hash1",
        contenidoHash: "chash1",
        codigoVerificacion: "COD123",
        pdfGeneradoEn: "TS",
        pdfGeneradoPor: "u1",
      }),
    );
    expect(res.headers.get("Content-Type")).toBe("application/pdf");
    expect(res.headers.get("X-PDF-Hash")).toBe("hash1");
    expect(res.headers.get("X-Codigo-Verificacion")).toBe("COD123");
    expect(res.headers.get("Cache-Control")).toContain("no-store");
    expect(Buffer.from(await res.arrayBuffer()).toString()).toBe("%PDF-nuevo");
  });

  it("si el PDF no quedó almacenado: no guarda la ruta de Storage", async () => {
    m.generar.mockResolvedValue({
      buffer: Buffer.from("%PDF"),
      pdfHash: "h",
      contenidoHash: "c",
      codigoVerificacion: "X",
      almacenado: false,
      storagePath: "contratos/c1.pdf",
    });
    await post();
    expect(m.actualizar.mock.calls[0][2]).not.toHaveProperty("pdfStoragePath");
  });

  it("contrato ya firmado: 409 y no regenera el PDF", async () => {
    m.leerDoc.mockResolvedValue(contratoDe("org1", { firmado: true }));
    const res = await post();
    expect(res.status).toBe(409);
    expect(m.generar).not.toHaveBeenCalled();
    expect(m.actualizar).not.toHaveBeenCalled();
  });

  it("contrato con fecha de firma (firmadaEn): 409 y no regenera", async () => {
    m.leerDoc.mockResolvedValue(contratoDe("org1", { firmadaEn: "2026-11-01" }));
    const res = await post();
    expect(res.status).toBe(409);
    expect(m.generar).not.toHaveBeenCalled();
  });

  it("el correo del trabajador viaja al PDF y la organización sale de la sesión", async () => {
    await post();
    const args = m.generar.mock.calls[0][0];
    expect(args.trabajador.correo).toBe("ana@correo.cl");
    expect(args.empresa).toEqual({ razonSocial: "Constructora SpA" });
    expect(args.appOrigin).toBe("https://app.test");
  });

  it("conserva el estado del contrato al actualizar", async () => {
    await post();
    expect(m.actualizar.mock.calls[0][2]).toMatchObject({ estadoContrato: "pendiente_firma" });
  });

  it("falla al generar: 500 genérico, sin filtrar el error ni actualizar", async () => {
    m.generar.mockRejectedValue(new Error("secreto-interno"));
    const res = await post();
    expect(res.status).toBe(500);
    expect(JSON.stringify(await res.json())).not.toContain("secreto-interno");
    expect(m.actualizar).not.toHaveBeenCalled();
  });
});
