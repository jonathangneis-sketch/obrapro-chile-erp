/** GET /api/portal/documentos/[id]/archivo: archivos de la ficha y comprobantes de feriado, solo propios. */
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
const get = (id: string, tipo: string) =>
  GET(new NextRequest(`http://localhost/api/portal/documentos/${id}/archivo?tipo=${tipo}`, { headers: { Authorization: "Bearer t" } }), { params: Promise.resolve({ id }) });

function montar(colecciones: Record<string, DocFalso[]>, archivos: Record<string, { contenido: string; contentType?: string }>) {
  estado.db = crearDbFalsa(colecciones).db;
  const st = crearStorageFalso(archivos);
  estado.storage = st.storage;
  return st;
}

const urlFirebase = (ruta: string) => `https://firebasestorage.googleapis.com/v0/b/${BUCKET_FALSO}/o/${encodeURIComponent(ruta)}?alt=media&token=t`;
const FICHA = (documentos: Record<string, unknown>, organizationId = "orgA"): DocFalso => ({ id: "trab1", data: { organizationId, documentos } });

beforeEach(() => {
  vi.clearAllMocks();
  verificarSesionPortal.mockResolvedValue(SESION);
});

describe("GET /api/portal/documentos/[id]/archivo", () => {
  it("exige sesión del portal", async () => {
    montar({}, {});
    verificarSesionPortal.mockResolvedValue({ ok: false, status: 401, error: "Token de sesión requerido." });
    expect((await get("odi", "odi")).status).toBe(401);
  });

  it("entrega el ODI de la ficha del trabajador de la sesión (aunque el id de la URL diga otra cosa)", async () => {
    const ruta = "legal_docs/orgA/odi/trab1.pdf";
    const st = montar({ trabajadores: [FICHA({ odiUrl: urlFirebase(ruta) })] }, { [ruta]: { contenido: "%PDF odi", contentType: "application/pdf" } });
    const r = await get("de-otro-trabajador", "odi");
    expect(r.status).toBe(200);
    expect(r.headers.get("Content-Type")).toBe("application/pdf");
    expect(r.headers.get("Cache-Control")).toContain("no-store");
    expect(Buffer.from(await r.arrayBuffer()).toString()).toBe("%PDF odi");
    expect(st.leidos).toEqual([ruta]);
  });

  it("no sirve un archivo cuya URL apunta a otro bucket, a otro host o a la carpeta de otra empresa", async () => {
    const st = montar(
      { trabajadores: [FICHA({ odiUrl: "https://evil.example.com/legal_docs/orgA/x.pdf", eppUrl: urlFirebase("legal_docs/orgB/epp.pdf") })] },
      { "legal_docs/orgB/epp.pdf": { contenido: "ajeno", contentType: "application/pdf" } },
    );
    expect((await get("odi", "odi")).status).toBe(404);
    expect((await get("epp", "epp")).status).toBe(404);
    expect(st.leidos).toEqual([]);
  });

  it("404 si la ficha es de otra empresa, no tiene el documento o el tipo no existe", async () => {
    montar({ trabajadores: [FICHA({ odiUrl: urlFirebase("legal_docs/orgA/odi.pdf") }, "orgB")] }, { "legal_docs/orgA/odi.pdf": { contenido: "x", contentType: "application/pdf" } });
    expect((await get("odi", "odi")).status).toBe(404);
    montar({ trabajadores: [FICHA({})] }, {});
    expect((await get("epp", "epp")).status).toBe(404);
    expect((await get("x", "f30")).status).toBe(404);
    expect((await get("x", "")).status).toBe(404);
  });

  it("no entrega archivos que no sean PDF o imagen (nada de HTML ni SVG desde el dominio del portal)", async () => {
    const ruta = "legal_docs/orgA/odi/trab1.html";
    montar({ trabajadores: [FICHA({ odiUrl: urlFirebase(ruta) })] }, { [ruta]: { contenido: "<script>", contentType: "text/html" } });
    const r = await get("odi", "odi");
    expect(r.status).toBe(404);
    expect((await r.json()).error).toMatch(/no se puede abrir/);
  });

  it("deduce el tipo de la extensión si Storage no lo informa", async () => {
    const ruta = "legal_docs/orgA/epp/trab1.png";
    montar({ trabajadores: [FICHA({ eppUrl: urlFirebase(ruta) })] }, { [ruta]: { contenido: "PNG" } });
    const r = await get("epp", "epp");
    expect(r.status).toBe(200);
    expect(r.headers.get("Content-Type")).toBe("image/png");
  });

  it("entrega el comprobante de feriado SOLO si la solicitud es del trabajador, de su empresa y está aprobada", async () => {
    const ruta = "organizaciones/orgA/comprobantes_feriado/v1.pdf";
    const vac = (extra: Record<string, unknown>) => ({ organizationId: "orgA", trabajadorId: "trab1", estado: "Aprobado", comprobantePath: ruta, ...extra });
    const st = montar(
      {
        vacaciones: [
          { id: "v1", data: vac({}) },
          { id: "ajeno", data: vac({ trabajadorId: "otro" }) },
          { id: "otraEmpresa", data: vac({ organizationId: "orgB" }) },
          { id: "pendiente", data: vac({ estado: "Pendiente" }) },
        ],
      },
      { [ruta]: { contenido: "%PDF feriado", contentType: "application/pdf" } },
    );
    expect((await get("v1", "feriado")).status).toBe(200);
    for (const id of ["ajeno", "otraEmpresa", "pendiente", "noExiste"]) expect((await get(id, "feriado")).status).toBe(404);
    expect(st.leidos).toEqual([ruta]);
  });

  it("si el comprobante guardó una ruta de otra empresa, no la lee", async () => {
    const st = montar(
      { vacaciones: [{ id: "v1", data: { organizationId: "orgA", trabajadorId: "trab1", estado: "Aprobado", comprobantePath: "organizaciones/orgB/comprobantes_feriado/v1.pdf" } }] },
      { "organizaciones/orgB/comprobantes_feriado/v1.pdf": { contenido: "ajeno", contentType: "application/pdf" } },
    );
    expect((await get("v1", "feriado")).status).toBe(404);
    expect(st.leidos).toEqual([]);
  });

  it("responde 500 legible si falla la base", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    estado.db = { collection: () => ({ doc: () => ({ get: async () => { throw new Error("boom"); } }) }) };
    estado.storage = crearStorageFalso({}).storage;
    expect((await get("odi", "odi")).status).toBe(500);
  });
});
