/** GET /api/portal/finiquitos/[id]/pdf: solo el finiquito propio, desde la carpeta de la empresa. */
import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";
import { BUCKET_FALSO, crearStorageFalso } from "@/lib/portal/documentos/__tests__/fakes";

const { verificarSesionPortal, repo, estado } = vi.hoisted(() => ({
  verificarSesionPortal: vi.fn(),
  repo: { getFiniquito: vi.fn() },
  estado: { storage: null as unknown },
}));

vi.mock("@/lib/auth/apiSession", () => ({ verificarSesionPortal }));
vi.mock("@/lib/repositories/DocumentosLaboralesAdminRepository", () => ({ documentosLaboralesAdminRepository: repo }));
vi.mock("@/lib/firebaseAdmin", () => ({ adminStorage: () => estado.storage }));

import { GET } from "../route";

const SESION = { ok: true, sesion: { uid: "u1", organizationId: "orgA", trabajadorId: "trab1" } };
const get = (id = "f1") => GET(new NextRequest(`http://localhost/api/portal/finiquitos/${id}/pdf`, { headers: { Authorization: "Bearer t" } }), { params: Promise.resolve({ id }) });
const RUTA = "organizaciones/orgA/finiquitos/f1.pdf";

beforeEach(() => {
  vi.clearAllMocks();
  verificarSesionPortal.mockResolvedValue(SESION);
  repo.getFiniquito.mockResolvedValue({ id: "f1", organizationId: "orgA", trabajadorId: "trab1", pdfStoragePath: RUTA });
  estado.storage = crearStorageFalso({ [RUTA]: { contenido: "%PDF-1.7 finiquito", contentType: "application/pdf" } }).storage;
});

describe("GET /api/portal/finiquitos/[id]/pdf", () => {
  it("exige sesión del portal", async () => {
    verificarSesionPortal.mockResolvedValue({ ok: false, status: 403, error: "No autorizado." });
    expect((await get()).status).toBe(403);
    expect(repo.getFiniquito).not.toHaveBeenCalled();
  });

  it("entrega el PDF del trabajador de la sesión", async () => {
    const r = await get();
    expect(repo.getFiniquito).toHaveBeenCalledWith("f1", "orgA");
    expect(r.status).toBe(200);
    expect(r.headers.get("Content-Type")).toBe("application/pdf");
    expect(r.headers.get("Cache-Control")).toContain("no-store");
    expect(Buffer.from(await r.arrayBuffer()).toString()).toBe("%PDF-1.7 finiquito");
  });

  it("usa la URL firmada antigua solo para sacar la ruta, sin descargar de ella", async () => {
    repo.getFiniquito.mockResolvedValue({
      id: "f1",
      organizationId: "orgA",
      trabajadorId: "trab1",
      urlDocumento: `https://storage.googleapis.com/${BUCKET_FALSO}/${RUTA}?X-Goog-Signature=zzz`,
    });
    const r = await get();
    expect(r.status).toBe(200);
    expect(Buffer.from(await r.arrayBuffer()).toString()).toBe("%PDF-1.7 finiquito");
  });

  it("rechaza una URL de otro host aunque el finiquito sea del trabajador", async () => {
    repo.getFiniquito.mockResolvedValue({ id: "f1", organizationId: "orgA", trabajadorId: "trab1", urlDocumento: "https://evil.example.com/organizaciones/orgA/finiquitos/f1.pdf" });
    expect((await get()).status).toBe(409);
  });

  it("responde el mismo 404 si no existe o es de otro trabajador", async () => {
    repo.getFiniquito.mockResolvedValue(null);
    const a = await get();
    repo.getFiniquito.mockResolvedValue({ id: "f1", organizationId: "orgA", trabajadorId: "otro", pdfStoragePath: RUTA });
    const b = await get();
    expect([a.status, b.status]).toEqual([404, 404]);
  });

  it("409 si el finiquito no tiene copia digital", async () => {
    repo.getFiniquito.mockResolvedValue({ id: "f1", organizationId: "orgA", trabajadorId: "trab1" });
    expect((await get()).status).toBe(409);
  });
});
