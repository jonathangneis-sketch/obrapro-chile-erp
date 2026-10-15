/** GET /api/portal/empresa/documentos/[tipo]/archivo: solo RIOHS y mutual, de la carpeta de la empresa de la sesión. */
import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";
import { BUCKET_FALSO, crearDbFalsa, crearStorageFalso, type DocFalso } from "@/lib/portal/documentos/__tests__/fakes";

const { verificarSesionPortal, estado } = vi.hoisted(() => ({
  verificarSesionPortal: vi.fn(),
  estado: { db: null as unknown, storage: null as unknown },
}));

vi.mock("@/lib/auth/apiSession", () => ({ verificarSesionPortal }));
vi.mock("@/lib/firebaseAdmin", () => ({ adminDb: () => estado.db, adminStorage: () => estado.storage }));

import { GET } from "../route";

const SESION = { ok: true, sesion: { uid: "u1", organizationId: "orgA", trabajadorId: "trab1" } };
const get = (tipo: string) =>
  GET(new NextRequest(`http://localhost/api/portal/empresa/documentos/${tipo}/archivo`, { headers: { Authorization: "Bearer t" } }), { params: Promise.resolve({ tipo }) });
const urlFirebase = (ruta: string) => `https://firebasestorage.googleapis.com/v0/b/${BUCKET_FALSO}/o/${encodeURIComponent(ruta)}?alt=media&token=t`;

function montar(docs: DocFalso[], archivos: Record<string, { contenido: string; contentType?: string }>) {
  estado.db = crearDbFalsa({ documentos_empresa: docs }).db;
  const st = crearStorageFalso(archivos);
  estado.storage = st.storage;
  return st;
}

beforeEach(() => {
  vi.clearAllMocks();
  verificarSesionPortal.mockResolvedValue(SESION);
});

describe("GET /api/portal/empresa/documentos/[tipo]/archivo", () => {
  it("exige sesión del portal", async () => {
    montar([], {});
    verificarSesionPortal.mockResolvedValue({ ok: false, status: 403, error: "No autorizado." });
    expect((await get("riohs")).status).toBe(403);
  });

  it("entrega el reglamento interno de la empresa de la sesión", async () => {
    const ruta = "documentos_empresa/orgA/riohs.pdf";
    const st = montar([{ id: "orgA_riohs", data: { organizationId: "orgA", documentoUrl: urlFirebase(ruta) } }], { [ruta]: { contenido: "%PDF riohs", contentType: "application/pdf" } });
    const r = await get("riohs");
    expect(r.status).toBe(200);
    expect(r.headers.get("Content-Type")).toBe("application/pdf");
    expect(r.headers.get("Cache-Control")).toContain("no-store");
    expect(Buffer.from(await r.arrayBuffer()).toString()).toBe("%PDF riohs");
    expect(st.leidos).toEqual([ruta]);
  });

  it("si la URL guardada no sirve, prueba la ruta determinística de la empresa con cada extensión", async () => {
    const ruta = "documentos_empresa/orgA/mutual.png";
    montar([{ id: "orgA_mutual", data: { organizationId: "orgA", documentoUrl: "https://evil.example.com/x.pdf" } }], { [ruta]: { contenido: "PNG", contentType: "image/png" } });
    const r = await get("mutual");
    expect(r.status).toBe(200);
    expect(r.headers.get("Content-Type")).toBe("image/png");
  });

  it("responde 404 para el F30 y para cualquier otro tipo, aunque exista en la base", async () => {
    const st = montar([{ id: "orgA_f30", data: { organizationId: "orgA", documentoUrl: "x" } }], { "documentos_empresa/orgA/f30.pdf": { contenido: "secreto", contentType: "application/pdf" } });
    for (const tipo of ["f30", "f30_general", "..", "RIOHS", ""]) expect((await get(tipo)).status).toBe(404);
    expect(st.leidos).toEqual([]);
  });

  it("404 si la empresa aún no subió el documento o el registro es de otra empresa", async () => {
    montar([], {});
    expect((await get("riohs")).status).toBe(404);
    montar([{ id: "orgA_riohs", data: { organizationId: "orgB", documentoUrl: "x" } }], { "documentos_empresa/orgA/riohs.pdf": { contenido: "x", contentType: "application/pdf" } });
    expect((await get("riohs")).status).toBe(404);
  });

  it("no lee un archivo de la carpeta de otra empresa aunque la URL guardada lo apunte", async () => {
    const ajena = "documentos_empresa/orgB/riohs.pdf";
    const st = montar([{ id: "orgA_riohs", data: { organizationId: "orgA", documentoUrl: urlFirebase(ajena) } }], { [ajena]: { contenido: "ajeno", contentType: "application/pdf" } });
    expect((await get("riohs")).status).toBe(404);
    expect(st.leidos).toEqual([]);
  });

  it("responde 500 legible si falla la base", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    estado.db = { collection: () => ({ doc: () => ({ get: async () => { throw new Error("boom"); } }) }) };
    estado.storage = crearStorageFalso({}).storage;
    expect((await get("riohs")).status).toBe(500);
  });
});
