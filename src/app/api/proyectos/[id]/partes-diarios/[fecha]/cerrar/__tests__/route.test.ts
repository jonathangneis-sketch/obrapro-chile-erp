import { beforeEach, describe, expect, it, vi } from "vitest";
import { crearDbMemoria } from "@/lib/testing/dbMemoria";

const m = vi.hoisted(() => ({
  verificarSesion: vi.fn(),
  getUser: vi.fn(),
  guardarPdf: vi.fn(),
  renderPdf: vi.fn(),
  db: null as ReturnType<typeof crearDbMemoria> | null,
}));

vi.mock("@/lib/auth/apiSession", () => ({
  verificarSesionStaff: m.verificarSesion,
}));
vi.mock("@/lib/firebaseAdmin", () => ({
  adminDb: () => m.db!.db,
  adminAuth: () => ({ getUser: m.getUser }),
}));
vi.mock("@/lib/services/pdf/storageTolerante", () => ({
  guardarPdfTolerante: m.guardarPdf,
}));
vi.mock("@/lib/services/parteDiarioPdfService", () => ({
  renderParteDiarioPdf: m.renderPdf,
  sha256ParteDiario: () => "hash-contenido-123",
  sha256BufferParteDiario: () => "hash-pdf-456",
}));

import { POST } from "../route";

const llamar = (id: string, fecha: string) =>
  POST(new Request(`http://localhost/api/proyectos/${id}/partes-diarios/${fecha}/cerrar`, { method: "POST" }), {
    params: Promise.resolve({ id, fecha }),
  });

beforeEach(() => {
  vi.clearAllMocks();
  m.verificarSesion.mockResolvedValue({
    ok: true,
    sesion: { uid: "u1", organizationId: "org-1", rolAplicacion: "JEFE_TERRENO" },
  });
  m.getUser.mockResolvedValue({ displayName: "Carlos Soto" });
  m.guardarPdf.mockResolvedValue(true);
  m.renderPdf.mockResolvedValue(Buffer.from("%PDF-1.4 ok"));
  m.db = crearDbMemoria({
    "organizaciones/org-1": { nombre: "Constructora Sur" },
    "usuarios/u1": { nombre: "Carlos Soto", rut: "12.345.678-5", cargo: "Jefe de Terreno" },
    "proyectos/p-1": { organizationId: "org-1", nombre: "Obra 1", contadorParteDiario: 5 },
    "proyectos/p-ajeno": { organizationId: "org-otra", nombre: "Obra Ajena", contadorParteDiario: 1 },
    "proyectos/p-1/partes_diarios/2026-12-01": { fecha: "2026-12-01", estado: "borrador" },
    "proyectos/p-ajeno/partes_diarios/2026-12-01": { fecha: "2026-12-01", estado: "borrador" },
  });
});

describe("POST /api/proyectos/[id]/partes-diarios/[fecha]/cerrar", () => {
  it("401/403 si verificarSesionStaff rechaza la sesión o el rol", async () => {
    m.verificarSesion.mockResolvedValueOnce({ ok: false, status: 401, error: "No autorizado" });
    expect((await llamar("p-1", "2026-12-01")).status).toBe(401);

    m.verificarSesion.mockResolvedValueOnce({ ok: false, status: 403, error: "Sin permiso" });
    expect((await llamar("p-1", "2026-12-01")).status).toBe(403);
  });

  it("400 con formato de fecha inválido", async () => {
    expect((await llamar("p-1", "01-12-2026")).status).toBe(400);
  });

  it("422 si falta cargo/RUT o el RUT del firmante es inválido", async () => {
    m.db!.docs.set("usuarios/u1", { nombre: "Carlos", rut: "", cargo: "" });
    expect((await llamar("p-1", "2026-12-01")).status).toBe(422);

    m.db!.docs.set("usuarios/u1", { nombre: "Carlos", rut: "11.111.111-9", cargo: "Jefe" });
    expect((await llamar("p-1", "2026-12-01")).status).toBe(422);
    expect(m.db!.escrituras).toHaveLength(0);
  });

  it("404 aislamiento: no cierra partes de otra organización ni partes inexistentes", async () => {
    expect((await llamar("p-ajeno", "2026-12-01")).status).toBe(404);
    expect((await llamar("p-1", "2026-12-09")).status).toBe(404);
    expect(m.db!.docs.get("proyectos/p-ajeno/partes_diarios/2026-12-01")?.estado).toBe("borrador");
  });

  it("200 camino feliz: cierra con correlativo, guarda hashes e incrementa contador", async () => {
    const res = await llamar("p-1", "2026-12-01");
    expect(res.status).toBe(200);
    const data = (await res.json()) as { ok: boolean; numero: number; pdfArchivado: boolean };
    expect(data).toMatchObject({ ok: true, numero: 5, pdfArchivado: true });
    expect(m.db!.docs.get("proyectos/p-1/partes_diarios/2026-12-01")?.estado).toBe("cerrado");
    expect(m.db!.docs.get("proyectos/p-1")?.contadorParteDiario).toBe(6);
  });

  it("la dirección de la obra (objeto `ubicacion`) llega al parte cerrado y al PDF", async () => {
    m.db!.docs.get("proyectos/p-1")!.ubicacion = {
      direccion: "Av. Prueba 100",
      comuna: "Ñuñoa",
      region: "Metropolitana",
    };
    expect((await llamar("p-1", "2026-12-01")).status).toBe(200);
    const direccion = "Av. Prueba 100, Ñuñoa";
    expect(m.db!.docs.get("proyectos/p-1/partes_diarios/2026-12-01")?.proyecto).toMatchObject({ direccion });
    expect(m.renderPdf.mock.calls[0][0].proyecto).toMatchObject({ direccion });
  });
});
