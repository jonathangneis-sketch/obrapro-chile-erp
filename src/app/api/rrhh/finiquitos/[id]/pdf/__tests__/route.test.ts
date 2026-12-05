import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

vi.mock("@/lib/auth/moduloGuard", () => ({
  verificarModuloDelPlan: vi.fn(async () => ({ ok: true as const })),
}));
const m = vi.hoisted(() => ({
  sesion: vi.fn(),
  getFiniquito: vi.fn(),
  getTrabajador: vi.fn(),
  getOrg: vi.fn(),
  generar: vi.fn(),
  descargar: vi.fn(),
  ruta: vi.fn(),
}));

vi.mock("@/lib/auth/apiSession", async () => {
  const real = await vi.importActual<typeof import("@/lib/auth/apiSession")>("@/lib/auth/apiSession");
  return { ...real, verificarSesionStaff: m.sesion };
});
vi.mock("@/lib/firebaseAdmin", () => ({
  adminDb: () => ({}),
  adminAuth: () => ({}),
  adminStorage: () => ({}),
}));
vi.mock("@/lib/repositories/DocumentosLaboralesAdminRepository", () => ({
  documentosLaboralesAdminRepository: { getFiniquito: m.getFiniquito },
}));
vi.mock("@/lib/repositories/LiquidacionAdminRepository", () => ({
  liquidacionAdminRepository: { getTrabajador: m.getTrabajador, getOrganizacionCompleta: m.getOrg },
}));
vi.mock("@/lib/services/pdf/finiquitoPdfService", () => ({
  generarYSubirFiniquitoPdf: m.generar,
  descargarPdfFiniquito: m.descargar,
  rutaStorageFiniquito: m.ruta,
}));
vi.mock("@/lib/pdf/marca/empresaDocumento", () => ({
  empresaDocumentoDesdeOrganizacion: (org: Record<string, unknown>) => ({ nombre: String(org.razonSocial ?? "Empresa") }),
}));

import { GET } from "../route";

const llamar = (id = "fin1") =>
  GET(
    new NextRequest(`http://localhost/api/rrhh/finiquitos/${id}/pdf`, {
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
  m.getFiniquito.mockResolvedValue({ id: "fin1", organizationId: "org1", trabajadorId: "11.111.111-1", causal: "x" });
  m.ruta.mockReturnValue("organizaciones/org1/finiquitos/fin1.pdf");
  m.descargar.mockResolvedValue(null);
  m.getTrabajador.mockResolvedValue({
    nombres: "Ana",
    apellidos: "Pérez",
    rut: "11111111-1",
    cargoId: "c1",
    fechaIngreso: "2020-01-01",
  });
  m.getOrg.mockResolvedValue({ razonSocial: "Constructora SpA" });
  m.generar.mockResolvedValue({ buffer: Buffer.from("%PDF-nuevo"), pdfHash: "hash123" });
});

describe("GET /api/rrhh/finiquitos/[id]/pdf", () => {
  it("exige sesión de staff con los roles de nómina", async () => {
    await llamar();
    const roles = m.sesion.mock.calls[0][1] as string[];
    expect(roles).toEqual(expect.arrayContaining(["SUPER_ADMIN", "ADMIN", "RRHH", "CONTADOR"]));
    expect(roles).not.toContain("BODEGUERO");
  });

  it("sin permiso: responde con el estado de la sesión y no toca el finiquito", async () => {
    m.sesion.mockResolvedValue({ ok: false, status: 403, error: "Tu rol no tiene permiso." });
    const res = await llamar();
    expect(res.status).toBe(403);
    expect(m.getFiniquito).not.toHaveBeenCalled();
    expect(m.generar).not.toHaveBeenCalled();
  });

  it("la organización sale de la sesión, nunca del cliente", async () => {
    await llamar("finX");
    expect(m.getFiniquito).toHaveBeenCalledWith("finX", "org1");
    expect(m.getTrabajador).toHaveBeenCalledWith("11.111.111-1", "org1");
    expect(m.getOrg).toHaveBeenCalledWith("org1");
  });

  it("finiquito inexistente o de otra organización: 404 sin generar", async () => {
    m.getFiniquito.mockResolvedValue(null);
    const res = await llamar();
    expect(res.status).toBe(404);
    expect(m.descargar).not.toHaveBeenCalled();
    expect(m.generar).not.toHaveBeenCalled();
  });

  it("PDF ya archivado: lo sirve sin regenerar, con headers correctos", async () => {
    m.descargar.mockResolvedValue(Buffer.from("%PDF-archivado"));
    const res = await llamar();
    expect(res.status).toBe(200);
    expect(m.descargar).toHaveBeenCalledWith("organizaciones/org1/finiquitos/fin1.pdf");
    expect(m.generar).not.toHaveBeenCalled();
    expect(m.getTrabajador).not.toHaveBeenCalled();
    expect(res.headers.get("Content-Type")).toBe("application/pdf");
    expect(res.headers.get("Content-Disposition")).toBe('inline; filename="Finiquito_111111111.pdf"');
    expect(res.headers.get("Cache-Control")).toContain("no-store");
    expect(res.headers.get("Cache-Control")).toContain("private");
    expect(res.headers.get("X-Content-Type-Options")).toBe("nosniff");
    expect(Buffer.from(await res.arrayBuffer()).toString()).toBe("%PDF-archivado");
  });

  it("PDF archivado: el nombre de archivo se sanea y se acota a 10 caracteres", async () => {
    m.getFiniquito.mockResolvedValue({
      id: "fin1",
      organizationId: "org1",
      trabajadorId: '../"evil"\r\nabcdefghijklmnop',
    });
    m.descargar.mockResolvedValue(Buffer.from("%PDF"));
    const res = await llamar();
    const disp = res.headers.get("Content-Disposition") ?? "";
    expect(disp).toBe('inline; filename="Finiquito_evilabcdef.pdf"');
  });

  it("PDF no archivado: lo genera, lo entrega con hash y headers correctos", async () => {
    const res = await llamar();
    expect(res.status).toBe(200);
    expect(m.generar).toHaveBeenCalledTimes(1);
    const args = m.generar.mock.calls[0][0] as {
      trabajador: { nombres: string; rut: string; cargo: string };
      empresa: { nombre: string };
    };
    expect(args.trabajador).toMatchObject({ nombres: "Ana", rut: "11111111-1", cargo: "c1" });
    expect(args.empresa.nombre).toBe("Constructora SpA");
    expect(res.headers.get("Content-Type")).toBe("application/pdf");
    expect(res.headers.get("Content-Disposition")).toBe('inline; filename="Finiquito_11111111-1.pdf"');
    expect(res.headers.get("X-PDF-Hash")).toBe("hash123");
    expect(res.headers.get("Cache-Control")).toContain("no-store");
    expect(res.headers.get("X-Content-Type-Options")).toBe("nosniff");
    expect(Buffer.from(await res.arrayBuffer()).toString()).toBe("%PDF-nuevo");
  });

  it("trabajador del finiquito inexistente: 404 sin generar", async () => {
    m.getTrabajador.mockResolvedValue(null);
    const res = await llamar();
    expect(res.status).toBe(404);
    expect(m.generar).not.toHaveBeenCalled();
  });

  it("organización sin datos: 404 sin generar", async () => {
    m.getOrg.mockResolvedValue(null);
    const res = await llamar();
    expect(res.status).toBe(404);
    expect(m.generar).not.toHaveBeenCalled();
  });

  it("falla al generar: 500 genérico, sin filtrar el error", async () => {
    m.generar.mockRejectedValue(new Error("secreto-interno"));
    const res = await llamar();
    expect(res.status).toBe(500);
    expect(JSON.stringify(await res.json())).not.toContain("secreto-interno");
  });

  it("falla al leer el finiquito: 500 genérico, sin filtrar el error", async () => {
    m.getFiniquito.mockRejectedValue(new Error("secreto-interno"));
    const res = await llamar();
    expect(res.status).toBe(500);
    expect(JSON.stringify(await res.json())).not.toContain("secreto-interno");
  });
});
