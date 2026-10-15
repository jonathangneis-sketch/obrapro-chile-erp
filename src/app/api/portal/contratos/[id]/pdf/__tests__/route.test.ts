/** GET /api/portal/contratos/[id]/pdf: solo el contrato propio y vigente, desde la carpeta de la empresa. */
import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";
import { crearStorageFalso } from "@/lib/portal/documentos/__tests__/fakes";

const { verificarSesionPortal, repo, estado } = vi.hoisted(() => ({
  verificarSesionPortal: vi.fn(),
  repo: { getContrato: vi.fn() },
  estado: { storage: null as unknown },
}));

vi.mock("@/lib/auth/apiSession", () => ({ verificarSesionPortal }));
vi.mock("@/lib/repositories/DocumentosLaboralesAdminRepository", () => ({ documentosLaboralesAdminRepository: repo }));
vi.mock("@/lib/firebaseAdmin", () => ({ adminStorage: () => estado.storage }));

import { GET } from "../route";

const SESION = { ok: true, sesion: { uid: "u1", organizationId: "orgA", trabajadorId: "trab1" } };
const get = (id = "c1") => GET(new NextRequest(`http://localhost/api/portal/contratos/${id}/pdf`, { headers: { Authorization: "Bearer t" } }), { params: Promise.resolve({ id }) });
const RUTA = "organizaciones/orgA/contratos/c1.pdf";

function montar(archivos: Record<string, { contenido: string; contentType?: string }>) {
  const fake = crearStorageFalso(archivos);
  estado.storage = fake.storage;
  return fake;
}

beforeEach(() => {
  vi.clearAllMocks();
  verificarSesionPortal.mockResolvedValue(SESION);
  repo.getContrato.mockResolvedValue({ id: "c1", organizationId: "orgA", trabajadorId: "trab1", estadoContrato: "vigente", pdfStoragePath: RUTA });
  montar({ [RUTA]: { contenido: "%PDF-1.7 contrato", contentType: "application/pdf" } });
});

describe("GET /api/portal/contratos/[id]/pdf", () => {
  it("exige sesión del portal", async () => {
    verificarSesionPortal.mockResolvedValue({ ok: false, status: 401, error: "Token de sesión requerido." });
    expect((await get()).status).toBe(401);
    expect(repo.getContrato).not.toHaveBeenCalled();
  });

  it("entrega el PDF del trabajador de la sesión, con cabeceras de documento personal", async () => {
    const r = await get();
    expect(repo.getContrato).toHaveBeenCalledWith("c1", "orgA");
    expect(r.status).toBe(200);
    expect(r.headers.get("Content-Type")).toBe("application/pdf");
    expect(r.headers.get("Cache-Control")).toContain("no-store");
    expect(r.headers.get("X-Content-Type-Options")).toBe("nosniff");
    expect(Buffer.from(await r.arrayBuffer()).toString()).toBe("%PDF-1.7 contrato");
  });

  it("responde el mismo 404 si no existe, es de otro trabajador o es un borrador", async () => {
    repo.getContrato.mockResolvedValue(null);
    const noExiste = await get();
    repo.getContrato.mockResolvedValue({ id: "c1", organizationId: "orgA", trabajadorId: "otro", estadoContrato: "vigente", pdfStoragePath: RUTA });
    const ajeno = await get();
    repo.getContrato.mockResolvedValue({ id: "c1", organizationId: "orgA", trabajadorId: "trab1", estadoContrato: "borrador", pdfStoragePath: RUTA });
    const borrador = await get();
    expect([noExiste.status, ajeno.status, borrador.status]).toEqual([404, 404, 404]);
    expect(await noExiste.json()).toEqual(await ajeno.json());
  });

  it("avisa con 409 si el contrato no tiene copia digital", async () => {
    repo.getContrato.mockResolvedValue({ id: "c1", organizationId: "orgA", trabajadorId: "trab1", estadoContrato: "vigente" });
    const r = await get();
    expect(r.status).toBe(409);
    expect((await r.json()).error).toMatch(/Recursos Humanos/);
  });

  it("no lee un archivo que no sea de la carpeta de la empresa de la sesión", async () => {
    const fake = montar({ "organizaciones/orgB/contratos/c1.pdf": { contenido: "secreto", contentType: "application/pdf" } });
    repo.getContrato.mockResolvedValue({ id: "c1", organizationId: "orgA", trabajadorId: "trab1", estadoContrato: "vigente", pdfStoragePath: "organizaciones/orgB/contratos/c1.pdf" });
    expect((await get()).status).toBe(409);
    expect(fake.leidos).toEqual([]);
  });

  it("404 si el archivo ya no está en Storage y 500 legible si falla", async () => {
    montar({});
    expect((await get()).status).toBe(404);
    vi.spyOn(console, "error").mockImplementation(() => {});
    repo.getContrato.mockRejectedValue(new Error("boom"));
    expect((await get()).status).toBe(500);
  });
});
