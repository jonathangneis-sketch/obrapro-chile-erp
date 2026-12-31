import { beforeEach, describe, expect, it, vi } from "vitest";
import { crearDbMemoria, type DbMemoria } from "@/lib/testing/dbMemoria";

const h = vi.hoisted(() => ({
  verificarSesionStaff: vi.fn(),
  exists: vi.fn(),
  getSignedUrl: vi.fn(),
  file: vi.fn(),
  db: null as DbMemoria | null,
}));

vi.mock("@/lib/auth/apiSession", () => ({
  verificarSesionStaff: h.verificarSesionStaff,
}));

vi.mock("@/lib/firebaseAdmin", () => ({
  adminDb: () => h.db!.db,
  adminStorage: () => ({ name: "bucket-obrapro", file: h.file }),
}));

import { GET } from "../route";

const pedir = (proyecto: string, doc: string) =>
  GET(new Request(`http://localhost/api/proyectos/${proyecto}/cde/${doc}`), {
    params: Promise.resolve({ id: proyecto, docId: doc }),
  });

beforeEach(() => {
  vi.clearAllMocks();
  h.verificarSesionStaff.mockResolvedValue({
    ok: true,
    sesion: { uid: "u1", organizationId: "org_A", role: "viewer", rolAplicacion: "ITO" },
  });
  h.exists.mockResolvedValue([true]);
  h.getSignedUrl.mockResolvedValue(["https://storage.googleapis.com/firmada"]);
  h.file.mockImplementation(() => ({ exists: h.exists, getSignedUrl: h.getSignedUrl }));
  h.db = crearDbMemoria({
    "proyectos/p_A": { organizationId: "org_A" },
    "proyectos/p_A/cde_documentos/d1": {
      id: "d1",
      folderId: "planos",
      nombre: "plano.pdf",
      storagePath: "proyectos/p_A/cde/planos/d1_plano.pdf",
    },
    "proyectos/p_A/cde_documentos/viejo": {
      id: "viejo",
      folderId: "contratos",
      nombre: "contrato.pdf",
      storageUrl:
        "https://firebasestorage.googleapis.com/v0/b/bucket-obrapro/o/proyectos%2Fp_A%2Fcde%2Fcontratos%2Fviejo_contrato.pdf?alt=media&token=abc",
    },
    "proyectos/p_A/cde_documentos/ajeno": {
      id: "ajeno",
      folderId: "planos",
      nombre: "x.pdf",
      storagePath: "proyectos/p_B/cde/planos/x.pdf",
      storageUrl: "https://firebasestorage.googleapis.com/v0/b/otro-bucket/o/x?alt=media",
    },
    "proyectos/p_B": { organizationId: "org_B" },
    "proyectos/p_B/cde_documentos/d2": {
      id: "d2",
      folderId: "planos",
      nombre: "secreto.pdf",
      storagePath: "proyectos/p_B/cde/planos/d2_secreto.pdf",
    },
  });
});

describe("GET /api/proyectos/[id]/cde/[docId]", () => {
  it("sin sesión responde 401 y no firma nada", async () => {
    h.verificarSesionStaff.mockResolvedValue({ ok: false, status: 401, error: "No autorizado." });
    const res = await pedir("p_A", "d1");
    expect(res.status).toBe(401);
    expect(h.getSignedUrl).not.toHaveBeenCalled();
  });

  it("devuelve un enlace firmado de pocos minutos para un miembro de la empresa", async () => {
    const antes = Date.now();
    const res = await pedir("p_A", "d1");
    expect(res.status).toBe(200);
    expect(res.headers.get("Cache-Control")).toBe("no-store");
    expect(await res.json()).toEqual({ url: "https://storage.googleapis.com/firmada" });
    expect(h.file).toHaveBeenCalledWith("proyectos/p_A/cde/planos/d1_plano.pdf");
    const opciones = h.getSignedUrl.mock.calls[0][0] as { action: string; expires: number };
    expect(opciones.action).toBe("read");
    expect(opciones.expires - antes).toBeLessThanOrEqual(5 * 60_000 + 1000);
  });

  it("lee los documentos antiguos que solo guardaron la URL con token", async () => {
    const res = await pedir("p_A", "viejo");
    expect(res.status).toBe(200);
    expect(h.file).toHaveBeenCalledWith("proyectos/p_A/cde/contratos/viejo_contrato.pdf");
  });

  it("una obra de otra empresa responde 404 sin firmar", async () => {
    const res = await pedir("p_B", "d2");
    expect(res.status).toBe(404);
    expect(h.getSignedUrl).not.toHaveBeenCalled();
  });

  it("no firma un archivo fuera de la carpeta CDE de la obra aunque el documento lo apunte", async () => {
    const res = await pedir("p_A", "ajeno");
    expect(res.status).toBe(200);
    // cae al patrón de subida de la propia obra, nunca a la ruta de p_B
    expect(h.file).toHaveBeenCalledWith("proyectos/p_A/cde/planos/ajeno_x.pdf");
  });

  it("documento inexistente responde 404", async () => {
    const res = await pedir("p_A", "nada");
    expect(res.status).toBe(404);
  });

  it("archivo borrado del almacenamiento responde 404", async () => {
    h.exists.mockResolvedValue([false]);
    const res = await pedir("p_A", "d1");
    expect(res.status).toBe(404);
    expect(h.getSignedUrl).not.toHaveBeenCalled();
  });

  it("si falla la firma responde 500 sin el detalle del error", async () => {
    h.getSignedUrl.mockRejectedValue(new Error("signBlob denied for sa@x"));
    vi.spyOn(console, "error").mockImplementation(() => {});
    const res = await pedir("p_A", "d1");
    expect(res.status).toBe(500);
    expect(JSON.stringify(await res.json())).not.toContain("signBlob");
  });
});
