/** GET /api/portal/finiquitos: sesión, solo datos propios, fechas ISO y causal en palabras. */
import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

const { verificarSesionPortal, repo } = vi.hoisted(() => ({
  verificarSesionPortal: vi.fn(),
  repo: { listFiniquitosPorTrabajador: vi.fn() },
}));

vi.mock("@/lib/auth/apiSession", () => ({ verificarSesionPortal }));
vi.mock("@/lib/repositories/DocumentosLaboralesAdminRepository", () => ({ documentosLaboralesAdminRepository: repo }));

import { GET } from "../route";

const SESION = { ok: true, sesion: { uid: "u1", organizationId: "orgA", trabajadorId: "trab1" } };
const get = () => GET(new NextRequest("http://localhost/api/portal/finiquitos", { headers: { Authorization: "Bearer t" } }));

const finiquito = (extra: Record<string, unknown> = {}) => ({
  id: "f1",
  causal: "159_5",
  fechaTermino: { toDate: () => new Date("2026-09-30T15:00:00.000Z") },
  total: 1500000,
  firmado: false,
  pdfStoragePath: "organizaciones/orgA/finiquitos/f1.pdf",
  urlDocumento: "https://storage.googleapis.com/b/organizaciones/orgA/finiquitos/f1.pdf?X-Goog-Signature=zzz",
  ...extra,
});

beforeEach(() => {
  vi.clearAllMocks();
  verificarSesionPortal.mockResolvedValue(SESION);
  repo.listFiniquitosPorTrabajador.mockResolvedValue([finiquito()]);
});

describe("GET /api/portal/finiquitos", () => {
  it("exige sesión del portal", async () => {
    verificarSesionPortal.mockResolvedValue({ ok: false, status: 401, error: "Token de sesión requerido." });
    expect((await get()).status).toBe(401);
    expect(repo.listFiniquitosPorTrabajador).not.toHaveBeenCalled();
  });

  it("lee los finiquitos del trabajador de la sesión, sin caché", async () => {
    const r = await get();
    expect(r.headers.get("Cache-Control")).toContain("no-store");
    expect(repo.listFiniquitosPorTrabajador).toHaveBeenCalledWith("orgA", "trab1");
  });

  it("entrega fecha ISO, causal en palabras y si hay copia, sin la URL firmada de Storage", async () => {
    const cuerpo = await (await get()).json();
    expect(cuerpo.finiquitos[0]).toMatchObject({
      id: "f1",
      causalTexto: "Art. 159 N°5 — Conclusión del trabajo o servicio (fin de obra o faena)",
      fechaTermino: "2026-09-30T15:00:00.000Z",
      firmado: false,
      firmadaEn: null,
      tienePdf: true,
    });
    expect(JSON.stringify(cuerpo)).not.toContain("storage.googleapis.com");
    expect(JSON.stringify(cuerpo)).not.toContain("X-Goog-Signature");
  });

  it("una causal desconocida o una fecha ilegible no rompen la respuesta", async () => {
    repo.listFiniquitosPorTrabajador.mockResolvedValue([finiquito({ causal: "999", fechaTermino: "basura", pdfStoragePath: undefined, urlDocumento: undefined, firmadaEn: "2026-10-01T12:00:00.000Z" })]);
    const { finiquitos } = await (await get()).json();
    expect(finiquitos[0]).toMatchObject({ causalTexto: null, fechaTermino: null, tienePdf: false, firmado: true, firmadaEn: "2026-10-01T12:00:00.000Z" });
  });

  it("responde 500 legible si falla la base", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    repo.listFiniquitosPorTrabajador.mockRejectedValue(new Error("boom"));
    expect((await get()).status).toBe(500);
  });
});
