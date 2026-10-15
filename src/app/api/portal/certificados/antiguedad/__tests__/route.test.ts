/** GET /api/portal/certificados/antiguedad: PDF del trabajador de la sesión con el membrete de su empresa. */
import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

const { verificarSesionPortal, repo, limite, pdf } = vi.hoisted(() => ({
  verificarSesionPortal: vi.fn(),
  repo: { getTrabajador: vi.fn(), getOrganizacionCompleta: vi.fn() },
  limite: vi.fn(),
  pdf: { generarCertificadoAntiguedad: vi.fn() },
}));

vi.mock("@/lib/auth/apiSession", () => ({ verificarSesionPortal }));
vi.mock("@/lib/repositories/LiquidacionAdminRepository", () => ({ liquidacionAdminRepository: repo }));
vi.mock("@/lib/infrastructure/rateLimiter", () => ({ checkRateLimit: limite }));
vi.mock("@/lib/services/pdf/certificadoPortalPdfService", () => pdf);

import { GET } from "../route";

const SESION = { ok: true, sesion: { uid: "u1", organizationId: "orgA", trabajadorId: "trab1" } };
// Un intento de suplantación: el trabajador no puede elegir a quién certificar.
const get = () => GET(new NextRequest("http://localhost/api/portal/certificados/antiguedad?trabajadorId=otro&organizationId=orgB", { headers: { Authorization: "Bearer t" } }));
const ORG = { razonSocial: "Constructora Alfa SpA", logoDocumento: "data:image/png;base64,AAAA" };
const TRAB = { id: "trab1", estado: "activo", nombres: "Ana", apellidos: "Soto", fechaIngreso: { toDate: () => new Date("2024-03-04T15:00:00.000Z") } };

beforeEach(() => {
  vi.clearAllMocks();
  verificarSesionPortal.mockResolvedValue(SESION);
  limite.mockResolvedValue({ allowed: true });
  repo.getTrabajador.mockResolvedValue(TRAB);
  repo.getOrganizacionCompleta.mockResolvedValue(ORG);
  pdf.generarCertificadoAntiguedad.mockResolvedValue(Buffer.from("%PDF-1.7 certificado"));
});

describe("GET /api/portal/certificados/antiguedad", () => {
  it("exige sesión del portal", async () => {
    verificarSesionPortal.mockResolvedValue({ ok: false, status: 401, error: "Token de sesión requerido." });
    expect((await get()).status).toBe(401);
    expect(pdf.generarCertificadoAntiguedad).not.toHaveBeenCalled();
  });

  it("genera el certificado con la ficha y la empresa de la sesión, ignorando lo que diga la URL", async () => {
    const r = await get();
    expect(repo.getTrabajador).toHaveBeenCalledWith("trab1", "orgA");
    expect(repo.getOrganizacionCompleta).toHaveBeenCalledWith("orgA");
    expect(pdf.generarCertificadoAntiguedad).toHaveBeenCalledWith({ organizacion: ORG, trabajador: TRAB });
    expect(r.status).toBe(200);
    expect(r.headers.get("Content-Type")).toBe("application/pdf");
    expect(r.headers.get("Cache-Control")).toContain("no-store");
    expect(r.headers.get("Content-Disposition")).toContain("Certificado_de_antiguedad.pdf");
    expect(Buffer.from(await r.arrayBuffer()).toString()).toBe("%PDF-1.7 certificado");
  });

  it("limita los pedidos por trabajador", async () => {
    limite.mockResolvedValue({ allowed: false });
    const r = await get();
    expect(r.status).toBe(429);
    expect(limite).toHaveBeenCalledWith("certificado-portal:u1", expect.objectContaining({ maxRequests: 10 }));
    expect(pdf.generarCertificadoAntiguedad).not.toHaveBeenCalled();
  });

  it("409 si el contrato terminó: el certificado diría «se desempeña» y sería falso", async () => {
    repo.getTrabajador.mockResolvedValue({ ...TRAB, estado: "finiquitado" });
    const r = await get();
    expect(r.status).toBe(409);
    expect((await r.json()).error).toMatch(/término de relación laboral/);
    expect(pdf.generarCertificadoAntiguedad).not.toHaveBeenCalled();
  });

  it("409 si falta la fecha de ingreso y 404 si no hay ficha", async () => {
    repo.getTrabajador.mockResolvedValue({ ...TRAB, fechaIngreso: undefined });
    expect((await get()).status).toBe(409);
    repo.getTrabajador.mockResolvedValue(null);
    expect((await get()).status).toBe(404);
  });

  it("500 legible si falla el PDF", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    pdf.generarCertificadoAntiguedad.mockRejectedValue(new Error("boom"));
    const r = await get();
    expect(r.status).toBe(500);
    expect((await r.json()).error).toMatch(/certificado/);
  });
});
