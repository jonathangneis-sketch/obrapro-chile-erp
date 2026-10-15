/** GET /api/portal/empresa/documentos: solo RIOHS y póliza de la mutual de la empresa de la sesión. */
import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";
import { crearDbFalsa, type DocFalso } from "@/lib/portal/documentos/__tests__/fakes";

const { verificarSesionPortal, estado } = vi.hoisted(() => ({
  verificarSesionPortal: vi.fn(),
  estado: { db: null as unknown },
}));

vi.mock("@/lib/auth/apiSession", () => ({ verificarSesionPortal }));
vi.mock("@/lib/firebaseAdmin", () => ({ adminDb: () => estado.db }));

import { GET } from "../route";

const SESION = { ok: true, sesion: { uid: "u1", organizationId: "orgA", trabajadorId: "trab1" } };
const get = () => GET(new NextRequest("http://localhost/api/portal/empresa/documentos?organizationId=orgB", { headers: { Authorization: "Bearer t" } }));
const URL_STORAGE = "https://firebasestorage.googleapis.com/v0/b/b/o/documentos_empresa%2ForgA%2Friohs.pdf?alt=media&token=SECRETO";

const docEmpresa = (tipo: string, extra: Record<string, unknown> = {}, org = "orgA"): DocFalso => ({
  id: `${org}_${tipo}`,
  data: { organizationId: org, tipo, documentoUrl: URL_STORAGE, documentoNombre: `${tipo}.pdf`, ...extra },
});

function montar(docs: DocFalso[]) {
  const fake = crearDbFalsa({ documentos_empresa: docs });
  estado.db = fake.db;
  return fake;
}

beforeEach(() => {
  vi.clearAllMocks();
  verificarSesionPortal.mockResolvedValue(SESION);
  montar([]);
});

describe("GET /api/portal/empresa/documentos", () => {
  it("exige sesión del portal", async () => {
    verificarSesionPortal.mockResolvedValue({ ok: false, status: 401, error: "Token de sesión requerido." });
    expect((await get()).status).toBe(401);
  });

  it("lee solo los documentos de la empresa de la sesión (nunca la de la URL), sin caché", async () => {
    const fake = montar([docEmpresa("riohs")]);
    const r = await get();
    expect(r.headers.get("Cache-Control")).toContain("no-store");
    expect([...fake.lecturas].sort()).toEqual(["documentos_empresa/orgA_mutual", "documentos_empresa/orgA_riohs"]);
  });

  it("entrega el reglamento y la póliza con fechas ISO y la ruta de la API, sin la dirección de Storage", async () => {
    montar([
      docEmpresa("riohs", { vencimiento: "2027-03-01", subidoEn: { _seconds: Date.parse("2026-08-01T15:00:00Z") / 1000 } }),
      docEmpresa("mutual", { vencimiento: "basura" }),
    ]);
    const cuerpo = await (await get()).json();
    expect(cuerpo.documentos.map((d: { tipo: string }) => d.tipo)).toEqual(["riohs", "mutual"]);
    expect(cuerpo.documentos[0]).toMatchObject({
      titulo: "Reglamento interno (RIOHS)",
      vencimiento: "2027-03-01",
      actualizadoEn: "2026-08-01T15:00:00.000Z",
      rutaArchivo: "/api/portal/empresa/documentos/riohs/archivo",
    });
    expect(cuerpo.documentos[1]).toMatchObject({ titulo: "Póliza de la mutual", vencimiento: null, actualizadoEn: null });
    const texto = JSON.stringify(cuerpo);
    expect(texto).not.toContain("SECRETO");
    expect(texto).not.toContain("firebasestorage");
  });

  it("no publica el F30 (es para mandantes y fiscalizadores) ni lo que la empresa aún no subió", async () => {
    montar([docEmpresa("f30"), docEmpresa("f30_general"), docEmpresa("riohs", { documentoUrl: "" })]);
    expect((await (await get()).json()).documentos).toEqual([]);
  });

  it("ignora un documento cuyo organizationId no coincide con la sesión", async () => {
    montar([{ id: "orgA_riohs", data: { organizationId: "orgB", tipo: "riohs", documentoUrl: URL_STORAGE } }]);
    expect((await (await get()).json()).documentos).toEqual([]);
  });

  it("responde 500 legible si falla la base", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    estado.db = { collection: () => ({ doc: () => ({ get: async () => { throw new Error("boom"); } }) }) };
    expect((await get()).status).toBe(500);
  });
});
