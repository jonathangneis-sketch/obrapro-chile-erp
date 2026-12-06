import { beforeEach, describe, expect, it, vi } from "vitest";
import { crearDbMemoria } from "@/lib/testing/dbMemoria";

const m = vi.hoisted(() => ({
  verificarSesion: vi.fn(),
  renderPdf: vi.fn(),
  db: null as ReturnType<typeof crearDbMemoria> | null,
}));

vi.mock("@/lib/auth/apiSession", () => ({
  verificarSesionStaff: m.verificarSesion,
}));
vi.mock("@/lib/firebaseAdmin", () => ({
  adminDb: () => m.db!.db,
}));
vi.mock("@/lib/services/parteDiarioPdfService", () => ({
  renderPeriodoParteDiarioPdf: m.renderPdf,
}));

import { GET } from "../route";

const llamar = (id: string, qs: string) =>
  GET(new Request(`http://localhost/api/proyectos/${id}/partes-diarios/pdf${qs}`), {
    params: Promise.resolve({ id }),
  });

beforeEach(() => {
  vi.clearAllMocks();
  m.verificarSesion.mockResolvedValue({
    ok: true,
    sesion: { uid: "u1", organizationId: "org-1", rolAplicacion: "ADMIN" },
  });
  m.renderPdf.mockResolvedValue(Buffer.from("%PDF-1.4 ok"));
  m.db = crearDbMemoria({
    "organizaciones/org-1": { nombre: "Constructora Norte" },
    "proyectos/p-1": { organizationId: "org-1", nombre: "Obra 1" },
    "proyectos/p-ajeno": { organizationId: "org-otra", nombre: "Obra Ajena" },
    "proyectos/p-1/partes_diarios/2026-12-01": {
      fecha: "2026-12-01",
      estado: "cerrado",
      clima: { fotos: [{ bytes: 1000 }] },
    },
  });
});

describe("GET /api/proyectos/[id]/partes-diarios/pdf", () => {
  it("401 sin sesión", async () => {
    m.verificarSesion.mockResolvedValue({ ok: false, status: 401, error: "No autorizado" });
    expect((await llamar("p-1", "?desde=2026-12-01&hasta=2026-12-05")).status).toBe(401);
  });

  it("400 con fechas inválidas o invertidas", async () => {
    expect((await llamar("p-1", "?desde=mal&hasta=2026-12-05")).status).toBe(400);
    expect((await llamar("p-1", "?desde=2026-12-06&hasta=2026-12-01")).status).toBe(400);
  });

  it("413 cuando el período supera 93 días", async () => {
    expect((await llamar("p-1", "?desde=2026-01-01&hasta=2026-06-01")).status).toBe(413);
  });

  it("404 aislamiento: no genera PDF de un proyecto de otra organización", async () => {
    const res = await llamar("p-ajeno", "?desde=2026-12-01&hasta=2026-12-05");
    expect(res.status).toBe(404);
    expect(m.renderPdf).not.toHaveBeenCalled();
  });

  it("200 devuelve PDF con Content-Disposition saneado y 500 sin filtrar e.message si falla", async () => {
    const ok = await llamar("p-1", "?desde=2026-12-01&hasta=2026-12-05");
    expect(ok.status).toBe(200);
    expect(ok.headers.get("Content-Type")).toBe("application/pdf");
    expect(ok.headers.get("Content-Disposition")).toBe('attachment; filename="RDO-2026-12-01-2026-12-05.pdf"');

    m.renderPdf.mockRejectedValueOnce(new Error("SECRET_PDF_RENDER_ERR"));
    const err = await llamar("p-1", "?desde=2026-12-01&hasta=2026-12-05");
    expect(err.status).toBe(500);
    expect(await err.text()).not.toContain("SECRET_PDF_RENDER_ERR");
  });
});

