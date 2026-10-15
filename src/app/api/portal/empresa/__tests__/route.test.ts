/**
 * GET /api/portal/empresa: datos de la empresa de la sesión. Verifica sesión,
 * que solo salgan los campos enumerados (sin el logo en base64 ni datos del
 * representante legal), el organismo y la caja, y el sitio web seguro.
 */
import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

const { verificarSesionPortal, repo } = vi.hoisted(() => ({
  verificarSesionPortal: vi.fn(),
  repo: { getOrganizacionCompleta: vi.fn() },
}));

vi.mock("@/lib/auth/apiSession", () => ({ verificarSesionPortal }));
vi.mock("@/lib/repositories/LiquidacionAdminRepository", () => ({ liquidacionAdminRepository: repo }));

import { GET } from "../route";

const SESION = { ok: true, sesion: { uid: "u1", organizationId: "orgA", trabajadorId: "trab1" } };
const get = () => GET(new NextRequest("http://localhost/api/portal/empresa", { headers: { Authorization: "Bearer t" } }));

const ORG = {
  id: "orgA",
  nombre: "Alfa",
  razonSocial: "Constructora Alfa SpA",
  rut: "76.111.222-3",
  giro: "Construcción",
  direccion: "Av. Siempre Viva 742",
  comuna: "Maipú",
  region: "Metropolitana",
  telefono: "+56 2 2345 6789",
  email: "contacto@alfa.cl",
  website: "alfa.cl",
  emailRrhh: "rrhh@alfa.cl",
  organismoLey16744: "ist",
  cajaCompensacion: "la_araucana",
  logoDocumento: "BASE64-GIGANTE",
  representanteLegal: "Juan Pérez",
  rutRepresentanteLegal: "11.111.111-1",
};

beforeEach(() => {
  vi.clearAllMocks();
  verificarSesionPortal.mockResolvedValue(SESION);
  repo.getOrganizacionCompleta.mockResolvedValue(ORG);
});

describe("GET /api/portal/empresa", () => {
  it("exige sesión del portal", async () => {
    verificarSesionPortal.mockResolvedValue({ ok: false, status: 403, error: "No autorizado." });
    expect((await get()).status).toBe(403);
    expect(repo.getOrganizacionCompleta).not.toHaveBeenCalled();
  });

  it("lee la empresa de la sesión y arma los datos legibles, sin caché", async () => {
    const r = await get();
    expect(r.headers.get("Cache-Control")).toContain("no-store");
    expect(repo.getOrganizacionCompleta).toHaveBeenCalledWith("orgA");
    const { empresa } = await r.json();
    expect(empresa).toMatchObject({
      nombre: "Constructora Alfa SpA",
      rut: "76.111.222-3",
      domicilio: "Av. Siempre Viva 742, Maipú, Metropolitana",
      emailRrhh: "rrhh@alfa.cl",
      organismo: { clave: "ist", sigla: "IST" },
      cajaCompensacion: "Caja La Araucana",
      sitioWeb: "https://alfa.cl/",
    });
  });

  it("no envía el logo ni datos del representante legal", async () => {
    const texto = JSON.stringify(await (await get()).json());
    expect(texto).not.toContain("BASE64-GIGANTE");
    expect(texto).not.toContain("Juan Pérez");
    expect(texto).not.toContain("11.111.111-1");
  });

  it("descarta sitios web que no son http(s) y no inventa organismo ni caja", async () => {
    repo.getOrganizacionCompleta.mockResolvedValue({ id: "orgA", nombre: "Alfa", website: "javascript:alert(1)", cajaCompensacion: "desconocida" });
    const { empresa } = await (await get()).json();
    expect(empresa.sitioWeb).toBeNull();
    expect(empresa.organismo).toBeNull();
    expect(empresa.cajaCompensacion).toBeNull();
    expect(empresa.emailRrhh).toBeNull();
    expect(empresa.nombre).toBe("Alfa");
  });

  it("404 si la empresa no existe y 500 legible si falla", async () => {
    repo.getOrganizacionCompleta.mockResolvedValue(null);
    expect((await get()).status).toBe(404);
    vi.spyOn(console, "error").mockImplementation(() => {});
    repo.getOrganizacionCompleta.mockRejectedValue(new Error("boom"));
    expect((await get()).status).toBe(500);
  });
});
