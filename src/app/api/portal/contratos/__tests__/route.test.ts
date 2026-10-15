/** GET /api/portal/contratos: sesión, sin borradores, fechas ISO y copia digital sin exponer la ruta. */
import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

const { verificarSesionPortal, repo } = vi.hoisted(() => ({
  verificarSesionPortal: vi.fn(),
  repo: { listContratosPorTrabajador: vi.fn() },
}));

vi.mock("@/lib/auth/apiSession", () => ({ verificarSesionPortal }));
vi.mock("@/lib/repositories/DocumentosLaboralesAdminRepository", () => ({ documentosLaboralesAdminRepository: repo }));

import { GET } from "../route";

const SESION = { ok: true, sesion: { uid: "u1", organizationId: "orgA", trabajadorId: "trab1" } };
const get = () => GET(new NextRequest("http://localhost/api/portal/contratos", { headers: { Authorization: "Bearer t" } }));
const ts = (iso: string) => ({ toDate: () => new Date(iso) });

const contrato = (extra: Record<string, unknown> = {}) => ({
  id: "c1",
  tipoContrato: "por_faena",
  cargo: "Maestro",
  sueldoBase: 900000,
  estadoContrato: "vigente",
  firmado: false,
  fechaInicio: ts("2026-03-03T15:00:00.000Z"),
  pdfStoragePath: "organizaciones/orgA/contratos/c1.pdf",
  ...extra,
});

beforeEach(() => {
  vi.clearAllMocks();
  verificarSesionPortal.mockResolvedValue(SESION);
  repo.listContratosPorTrabajador.mockResolvedValue([contrato()]);
});

describe("GET /api/portal/contratos", () => {
  it("exige sesión del portal", async () => {
    verificarSesionPortal.mockResolvedValue({ ok: false, status: 403, error: "No autorizado." });
    expect((await get()).status).toBe(403);
    expect(repo.listContratosPorTrabajador).not.toHaveBeenCalled();
  });

  it("lee los contratos del trabajador de la sesión, sin caché, y deja fuera los borradores", async () => {
    repo.listContratosPorTrabajador.mockResolvedValue([contrato({ id: "b", estadoContrato: "borrador" }), contrato()]);
    const r = await get();
    expect(r.headers.get("Cache-Control")).toContain("no-store");
    expect(repo.listContratosPorTrabajador).toHaveBeenCalledWith("orgA", "trab1");
    expect((await r.json()).contratos.map((c: { id: string }) => c.id)).toEqual(["c1"]);
  });

  it("entrega fechas ISO, el tipo en palabras y si hay copia digital, sin la ruta", async () => {
    repo.listContratosPorTrabajador.mockResolvedValue([contrato({ fechaTermino: { _seconds: Date.parse("2026-12-31T15:00:00Z") / 1000 } })]);
    const cuerpo = await (await get()).json();
    expect(cuerpo.contratos[0]).toMatchObject({
      fechaInicio: "2026-03-03T15:00:00.000Z",
      fechaTermino: "2026-12-31T15:00:00.000Z",
      tipoContratoTexto: "Por obra o faena",
      tienePdf: true,
      firmado: false,
      firmadaEn: null,
    });
    expect(JSON.stringify(cuerpo)).not.toContain("organizaciones/orgA");
  });

  it("un contrato firmado trae su fecha de firma ISO y uno sin archivo marca tienePdf en falso", async () => {
    repo.listContratosPorTrabajador.mockResolvedValue([contrato({ pdfStoragePath: undefined, firmadaEn: "2026-03-05T12:00:00.000Z", fechaInicio: undefined })]);
    const { contratos } = await (await get()).json();
    expect(contratos[0]).toMatchObject({ firmado: true, firmadaEn: "2026-03-05T12:00:00.000Z", tienePdf: false, fechaInicio: null });
  });

  it("responde 500 legible si falla la base", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    repo.listContratosPorTrabajador.mockRejectedValue(new Error("boom"));
    expect((await get()).status).toBe(500);
  });
});
