/** GET /api/portal/certificados/cotizaciones: PDF con las liquidaciones emitidas del rango pedido. */
import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

const { verificarSesionPortal, repo, limite, pdf } = vi.hoisted(() => ({
  verificarSesionPortal: vi.fn(),
  repo: { getTrabajador: vi.fn(), getOrganizacionCompleta: vi.fn(), listLiquidacionesPorTrabajador: vi.fn() },
  limite: vi.fn(),
  pdf: { generarCertificadoCotizaciones: vi.fn() },
}));

vi.mock("@/lib/auth/apiSession", () => ({ verificarSesionPortal }));
vi.mock("@/lib/repositories/LiquidacionAdminRepository", () => ({ liquidacionAdminRepository: repo }));
vi.mock("@/lib/infrastructure/rateLimiter", () => ({ checkRateLimit: limite }));
vi.mock("@/lib/services/pdf/certificadoPortalPdfService", () => pdf);

import { GET } from "../route";

const SESION = { ok: true, sesion: { uid: "u1", organizationId: "orgA", trabajadorId: "trab1" } };
const get = (consulta = "desde=2026-01&hasta=2026-09") =>
  GET(new NextRequest(`http://localhost/api/portal/certificados/cotizaciones?${consulta}`, { headers: { Authorization: "Bearer t" } }));
const LIQS = [{ periodo: "2026-08", estado: "emitida" }];
const TRAB = { id: "trab1", estado: "activo" };

beforeEach(() => {
  vi.clearAllMocks();
  verificarSesionPortal.mockResolvedValue(SESION);
  limite.mockResolvedValue({ allowed: true });
  repo.getTrabajador.mockResolvedValue(TRAB);
  repo.getOrganizacionCompleta.mockResolvedValue({ razonSocial: "Alfa" });
  repo.listLiquidacionesPorTrabajador.mockResolvedValue(LIQS);
  pdf.generarCertificadoCotizaciones.mockResolvedValue({ buffer: Buffer.from("%PDF-1.7 cotizaciones"), resumen: { cantidadPeriodos: 1 } });
});

describe("GET /api/portal/certificados/cotizaciones", () => {
  it("exige sesión del portal", async () => {
    verificarSesionPortal.mockResolvedValue({ ok: false, status: 403, error: "No autorizado." });
    expect((await get()).status).toBe(403);
    expect(pdf.generarCertificadoCotizaciones).not.toHaveBeenCalled();
  });

  it("arma el certificado con las liquidaciones del trabajador de la sesión y el rango pedido", async () => {
    const r = await get();
    expect(repo.listLiquidacionesPorTrabajador).toHaveBeenCalledWith("orgA", "trab1");
    expect(pdf.generarCertificadoCotizaciones).toHaveBeenCalledWith(
      expect.objectContaining({ trabajador: TRAB, liquidaciones: LIQS, desde: "2026-01", hasta: "2026-09", organizacion: { razonSocial: "Alfa" } }),
    );
    expect(r.status).toBe(200);
    expect(r.headers.get("Content-Type")).toBe("application/pdf");
    expect(r.headers.get("Cache-Control")).toContain("no-store");
    expect(r.headers.get("Content-Disposition")).toContain("Certificado_de_cotizaciones_2026-01_2026-09.pdf");
  });

  it("400 con el motivo si el rango falta, está mal escrito, invertido o es de más de 5 años", async () => {
    for (const consulta of ["", "desde=2026-01", "desde=2026-1&hasta=2026-09", "desde=2026-09&hasta=2026-01", "desde=2020-01&hasta=2026-09"]) {
      const r = await get(consulta);
      expect(r.status).toBe(400);
      expect(typeof (await r.json()).error).toBe("string");
    }
    expect(pdf.generarCertificadoCotizaciones).not.toHaveBeenCalled();
    expect(repo.getTrabajador).not.toHaveBeenCalled();
  });

  it("404 con el motivo si en el rango no hay liquidaciones emitidas: nunca un certificado en blanco", async () => {
    pdf.generarCertificadoCotizaciones.mockResolvedValue({ buffer: null, resumen: { cantidadPeriodos: 0 } });
    const r = await get();
    expect(r.status).toBe(404);
    expect((await r.json()).error).toMatch(/No hay liquidaciones emitidas/);
  });

  it("limita los pedidos por trabajador", async () => {
    limite.mockResolvedValue({ allowed: false });
    expect((await get()).status).toBe(429);
    expect(pdf.generarCertificadoCotizaciones).not.toHaveBeenCalled();
  });

  it("404 si no hay ficha y 500 legible si falla", async () => {
    repo.getTrabajador.mockResolvedValue(null);
    expect((await get()).status).toBe(404);
    vi.spyOn(console, "error").mockImplementation(() => {});
    repo.getTrabajador.mockRejectedValue(new Error("boom"));
    expect((await get()).status).toBe(500);
  });
});
