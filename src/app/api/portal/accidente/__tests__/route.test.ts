/**
 * GET /api/portal/accidente: organismo de la Ley 16.744 de la empresa de la
 * sesión. El de la empresa manda; el de la ficha solo es pista y se marca.
 */
import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

const { verificarSesionPortal, repo } = vi.hoisted(() => ({
  verificarSesionPortal: vi.fn(),
  repo: { getTrabajador: vi.fn(), getOrganizacionCompleta: vi.fn() },
}));

vi.mock("@/lib/auth/apiSession", () => ({ verificarSesionPortal }));
vi.mock("@/lib/repositories/LiquidacionAdminRepository", () => ({ liquidacionAdminRepository: repo }));

import { GET } from "../route";

const SESION = { ok: true, sesion: { uid: "u1", organizationId: "orgA", trabajadorId: "trab1" } };
const get = () => GET(new NextRequest("http://localhost/api/portal/accidente", { headers: { Authorization: "Bearer t" } }));

beforeEach(() => {
  vi.clearAllMocks();
  verificarSesionPortal.mockResolvedValue(SESION);
  repo.getTrabajador.mockResolvedValue({ id: "trab1", organizationId: "orgA", mutual: "achs" });
  repo.getOrganizacionCompleta.mockResolvedValue({ id: "orgA", nombre: "Alfa", organismoLey16744: "museg" });
});

describe("GET /api/portal/accidente", () => {
  it("exige sesión del portal", async () => {
    verificarSesionPortal.mockResolvedValue({ ok: false, status: 401, error: "Token de sesión requerido." });
    expect((await get()).status).toBe(401);
    expect(repo.getTrabajador).not.toHaveBeenCalled();
  });

  it("usa el organismo de la empresa de la sesión aunque la ficha diga otro, sin caché", async () => {
    const r = await get();
    expect(r.headers.get("Cache-Control")).toContain("no-store");
    expect(repo.getTrabajador).toHaveBeenCalledWith("trab1", "orgA");
    expect(repo.getOrganizacionCompleta).toHaveBeenCalledWith("orgA");
    const cuerpo = await r.json();
    expect(cuerpo.organismo).toEqual({ clave: "museg", origen: "empresa" });
    expect(cuerpo.empresa.nombre).toBe("Alfa");
  });

  it("si la empresa no lo informó usa la ficha, marcada como tal", async () => {
    repo.getOrganizacionCompleta.mockResolvedValue({ id: "orgA", nombre: "Alfa" });
    expect((await (await get()).json()).organismo).toEqual({ clave: "achs", origen: "ficha" });
  });

  it("sin ningún dato devuelve null (no se adivina la mutual)", async () => {
    repo.getOrganizacionCompleta.mockResolvedValue({ id: "orgA", nombre: "Alfa" });
    repo.getTrabajador.mockResolvedValue({ id: "trab1", organizationId: "orgA", mutual: "valor-raro" });
    expect((await (await get()).json()).organismo).toBeNull();
  });

  it("500 legible si falla", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    repo.getTrabajador.mockRejectedValue(new Error("boom"));
    const r = await get();
    expect(r.status).toBe(500);
    expect((await r.json()).error).toMatch(/mutual/i);
  });
});
