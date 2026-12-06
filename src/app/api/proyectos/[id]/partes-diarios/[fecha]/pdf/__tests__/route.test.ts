import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { crearDbMemoria, type DbMemoria } from "@/lib/testing/dbMemoria";

const h = vi.hoisted(() => ({
  verificarSesionStaff: vi.fn(),
  renderParteDiarioPdf: vi.fn(),
  guardarPdfTolerante: vi.fn(),
  leerPdfTolerante: vi.fn(),
  db: null as DbMemoria | null,
}));

vi.mock("@/lib/auth/apiSession", () => ({
  verificarSesionStaff: h.verificarSesionStaff,
}));

vi.mock("@/lib/firebaseAdmin", () => ({
  adminDb: () => h.db!.db,
}));

vi.mock("@/lib/services/parteDiarioPdfService", async () => {
  const { createHash } = await import("node:crypto");
  return {
    renderParteDiarioPdf: h.renderParteDiarioPdf,
    sha256BufferParteDiario: (buf: Buffer) =>
      createHash("sha256").update(buf).digest("hex"),
  };
});

vi.mock("@/lib/services/pdf/storageTolerante", () => ({
  guardarPdfTolerante: h.guardarPdfTolerante,
  leerPdfTolerante: h.leerPdfTolerante,
}));

import { sha256BufferParteDiario } from "@/lib/services/parteDiarioPdfService";
import { GET } from "../route";

const FECHA = "2026-12-05";

const getPdf = (id = "p_A", fecha = FECHA, qs = "") =>
  GET(
    new Request(
      `http://localhost/api/proyectos/${id}/partes-diarios/${fecha}/pdf${qs}`,
      { headers: { authorization: "Bearer tok" } },
    ),
    { params: Promise.resolve({ id, fecha }) },
  );

beforeEach(() => {
  vi.clearAllMocks();
  h.verificarSesionStaff.mockResolvedValue({
    ok: true,
    sesion: {
      uid: "u1",
      organizationId: "org_A",
      role: "editor",
      rolAplicacion: "JEFE_TERRENO",
    },
  });
  h.renderParteDiarioPdf.mockResolvedValue(Buffer.from("%PDF-1.4 generado"));
  h.guardarPdfTolerante.mockResolvedValue(true);
  h.leerPdfTolerante.mockResolvedValue(null);
  h.db = crearDbMemoria({
    "organizaciones/org_A": { razonSocial: "Constructora A SpA" },
    "proyectos/p_A": { organizationId: "org_A", nombre: "Obra A" },
    "proyectos/p_A/partes_diarios/2026-12-05": {
      organizationId: "org_A",
      fecha: FECHA,
      estado: "borrador",
      numero: 7,
    },
    "proyectos/p_B": { organizationId: "org_B", nombre: "Obra B" },
    "proyectos/p_B/partes_diarios/2026-12-05": {
      organizationId: "org_B",
      fecha: FECHA,
      estado: "cerrado",
      numero: 1,
    },
  });
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe("GET /api/proyectos/[id]/partes-diarios/[fecha]/pdf", () => {
  it("sin sesión staff responde 401 y no renderiza PDF", async () => {
    h.verificarSesionStaff.mockResolvedValue({
      ok: false,
      status: 401,
      error: "No autorizado.",
    });
    const res = await getPdf();
    expect(res.status).toBe(401);
    expect(h.renderParteDiarioPdf).not.toHaveBeenCalled();
  });

  it("aislamiento multi-tenant: proyecto de otra organización devuelve 404 sin renderizar", async () => {
    const res = await getPdf("p_B", FECHA);
    expect(res.status).toBe(404);
    expect(h.renderParteDiarioPdf).not.toHaveBeenCalled();
    expect(h.leerPdfTolerante).not.toHaveBeenCalled();
  });

  it("parte diario inexistente devuelve 404", async () => {
    const res = await getPdf("p_A", "2026-12-01");
    expect(res.status).toBe(404);
  });

  it("camino feliz borrador devuelve application/pdf con nombre RDO-BORRADOR", async () => {
    const res = await getPdf();
    expect(res.status).toBe(200);
    expect(res.headers.get("Content-Type")).toBe("application/pdf");
    expect(res.headers.get("Content-Disposition")).toBe(
      `inline; filename="RDO-BORRADOR-${FECHA}.pdf"`,
    );
    expect(h.renderParteDiarioPdf).toHaveBeenCalledWith(
      expect.objectContaining({ fecha: FECHA }),
      expect.objectContaining({ razonSocial: "Constructora A SpA" }),
      true,
    );
  });

  it("parte cerrado archivado con SHA-256 íntegro entrega el archivo sin re-renderizar", async () => {
    const archivado = Buffer.from("%PDF-1.4 archivado-integro");
    const hash = sha256BufferParteDiario(archivado);
    h.db!.docs.set(`proyectos/p_A/partes_diarios/${FECHA}`, {
      organizationId: "org_A",
      fecha: FECHA,
      estado: "cerrado",
      numero: 7,
      pdfStoragePath: "obras/org_A/p_A/parte-diario/2026-12-05/RDO-00007.pdf",
      pdfSha256: hash,
    });
    h.leerPdfTolerante.mockResolvedValue(archivado);

    const res = await getPdf();
    expect(res.status).toBe(200);
    expect(res.headers.get("Content-Disposition")).toBe(
      'inline; filename="RDO-00007.pdf"',
    );
    expect(h.renderParteDiarioPdf).not.toHaveBeenCalled();
    expect(Buffer.from(new Uint8Array(await res.arrayBuffer())).toString()).toBe(
      "%PDF-1.4 archivado-integro",
    );
  });

  it("parte cerrado cuyo PDF regenerado no coincide con el hash archivado responde 409", async () => {
    h.db!.docs.set(`proyectos/p_A/partes_diarios/${FECHA}`, {
      organizationId: "org_A",
      fecha: FECHA,
      estado: "cerrado",
      numero: 7,
      pdfStoragePath: "obras/org_A/p_A/parte-diario/2026-12-05/RDO-00007.pdf",
      pdfSha256: "hash-distinto-al-regenerado",
    });
    h.leerPdfTolerante.mockResolvedValue(null);

    const res = await getPdf();
    expect(res.status).toBe(409);
    expect(h.guardarPdfTolerante).not.toHaveBeenCalled();
  });

  it("con ?anotaciones=1 genera copia anotada con cabecera X-Documento-Copia-Anotada", async () => {
    h.db!.docs.set(`proyectos/p_A/partes_diarios/${FECHA}/anotaciones/a1`, {
      texto: "Rectificación de horario",
      motivo: "Error de tipeo",
      autor: { nombre: "Ana Jefa", rut: "15.111.111-1", cargo: "ITO" },
    });

    const res = await getPdf("p_A", FECHA, "?anotaciones=1");
    expect(res.status).toBe(200);
    expect(res.headers.get("X-Documento-Copia-Anotada")).toBe("true");
    expect(res.headers.get("Content-Disposition")).toBe(
      'attachment; filename="RDO-00007-anotaciones.pdf"',
    );
    expect(h.renderParteDiarioPdf).toHaveBeenCalledWith(
      expect.objectContaining({
        anotaciones: [
          expect.objectContaining({
            texto: "Rectificación de horario",
            motivo: "Error de tipeo",
          }),
        ],
      }),
      expect.any(Object),
      false,
    );
  });

  it("error interno al renderizar devuelve 500 sin exponer el error crudo", async () => {
    const spy = vi.spyOn(console, "error").mockImplementation(() => {});
    h.renderParteDiarioPdf.mockRejectedValueOnce(new Error("secreto-pdf-crash"));
    const res = await getPdf();
    spy.mockRestore();
    expect(res.status).toBe(500);
    expect(JSON.stringify(await res.json())).not.toContain("secreto-pdf-crash");
  });
});
