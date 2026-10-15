/** GET /api/portal/certificados: qué certificados puede pedir el trabajador de la sesión. */
import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

const { verificarSesionPortal, repo } = vi.hoisted(() => ({
  verificarSesionPortal: vi.fn(),
  repo: { getTrabajador: vi.fn(), listLiquidacionesPorTrabajador: vi.fn() },
}));

vi.mock("@/lib/auth/apiSession", () => ({ verificarSesionPortal }));
vi.mock("@/lib/repositories/LiquidacionAdminRepository", () => ({ liquidacionAdminRepository: repo }));

import { GET } from "../route";

const SESION = { ok: true, sesion: { uid: "u1", organizationId: "orgA", trabajadorId: "trab1" } };
const get = () => GET(new NextRequest("http://localhost/api/portal/certificados", { headers: { Authorization: "Bearer t" } }));
const INGRESO = { toDate: () => new Date("2024-03-04T15:00:00.000Z") };

beforeEach(() => {
  vi.clearAllMocks();
  verificarSesionPortal.mockResolvedValue(SESION);
  repo.getTrabajador.mockResolvedValue({ id: "trab1", estado: "activo", fechaIngreso: INGRESO });
  repo.listLiquidacionesPorTrabajador.mockResolvedValue([
    { periodo: "2026-08", estado: "emitida" },
    { periodo: "2026-09", estado: "pagada" },
    { periodo: "2026-10", estado: "borrador" },
  ]);
});

describe("GET /api/portal/certificados", () => {
  it("exige sesión del portal", async () => {
    verificarSesionPortal.mockResolvedValue({ ok: false, status: 403, error: "No autorizado." });
    expect((await get()).status).toBe(403);
    expect(repo.getTrabajador).not.toHaveBeenCalled();
  });

  it("lee la ficha y las liquidaciones del trabajador de la sesión, sin caché", async () => {
    const r = await get();
    expect(r.headers.get("Cache-Control")).toContain("no-store");
    expect(repo.getTrabajador).toHaveBeenCalledWith("trab1", "orgA");
    expect(repo.listLiquidacionesPorTrabajador).toHaveBeenCalledWith("orgA", "trab1");
  });

  it("ofrece antigüedad con fecha ISO y los periodos con liquidación emitida, del más reciente al más antiguo", async () => {
    const cuerpo = await (await get()).json();
    expect(cuerpo.antiguedad).toMatchObject({ disponible: true, motivo: null, fechaIngreso: "2024-03-04T15:00:00.000Z" });
    expect(typeof cuerpo.antiguedad.antiguedad).toBe("string");
    expect(cuerpo.cotizaciones.periodos).toEqual(["2026-09", "2026-08"]);
  });

  it("no ofrece certificado de antigüedad a quien ya no trabaja en la empresa, y explica qué hacer", async () => {
    repo.getTrabajador.mockResolvedValue({ id: "trab1", estado: "finiquitado", fechaIngreso: INGRESO });
    const { antiguedad } = await (await get()).json();
    expect(antiguedad.disponible).toBe(false);
    expect(antiguedad.motivo).toMatch(/Recursos Humanos/);
  });

  it("no lo ofrece si la ficha no tiene fecha de ingreso válida", async () => {
    repo.getTrabajador.mockResolvedValue({ id: "trab1", estado: "activo", fechaIngreso: "basura" });
    const { antiguedad } = await (await get()).json();
    expect(antiguedad).toMatchObject({ disponible: false, fechaIngreso: null, antiguedad: null });
  });

  it("404 si no hay ficha y 500 legible si falla la base", async () => {
    repo.getTrabajador.mockResolvedValue(null);
    expect((await get()).status).toBe(404);
    vi.spyOn(console, "error").mockImplementation(() => {});
    repo.getTrabajador.mockRejectedValue(new Error("boom"));
    expect((await get()).status).toBe(500);
  });
});
