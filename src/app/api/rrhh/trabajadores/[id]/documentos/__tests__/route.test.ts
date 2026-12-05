import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

type Fila = Record<string, unknown>;

vi.mock("@/lib/auth/moduloGuard", () => ({
  verificarModuloDelPlan: vi.fn(async () => ({ ok: true as const })),
}));
const m = vi.hoisted(() => ({
  sesion: vi.fn(),
  datos: {} as Record<string, Array<{ id: string; data: Record<string, unknown> }>>,
  filtros: [] as Array<{ coleccion: string; campo: string; valor: unknown }>,
  lecturasDoc: [] as Array<{ coleccion: string; id: string }>,
  falla: null as Error | null,
}));

vi.mock("@/lib/auth/apiSession", async () => {
  const real = await vi.importActual<typeof import("@/lib/auth/apiSession")>("@/lib/auth/apiSession");
  return { ...real, verificarSesionStaff: m.sesion };
});
vi.mock("@/lib/firebaseAdmin", () => {
  const crearConsulta = (coleccion: string, filtros: Array<[string, unknown]>, tope: number | null) => ({
    where: (campo: string, _op: string, valor: unknown) => {
      m.filtros.push({ coleccion, campo, valor });
      return crearConsulta(coleccion, [...filtros, [campo, valor]], tope);
    },
    orderBy: () => crearConsulta(coleccion, filtros, tope),
    limit: (n: number) => crearConsulta(coleccion, filtros, n),
    get: async () => {
      if (m.falla) throw m.falla;
      let docs = (m.datos[coleccion] ?? []).filter((d) =>
        filtros.every(([campo, valor]) => d.data[campo] === valor),
      );
      if (tope !== null) docs = docs.slice(0, tope);
      return {
        size: docs.length,
        docs: docs.map((d) => ({ id: d.id, data: () => d.data })),
      };
    },
  });
  return {
    adminDb: () => ({
      collection: (coleccion: string) => ({
        ...crearConsulta(coleccion, [], null),
        doc: (id: string) => ({
          get: async () => {
            if (m.falla) throw m.falla;
            m.lecturasDoc.push({ coleccion, id });
            const d = (m.datos[coleccion] ?? []).find((x) => x.id === id);
            return { exists: Boolean(d), id, data: () => d?.data };
          },
        }),
      }),
    }),
    adminAuth: () => ({}),
  };
});

import { GET } from "../route";

const llamar = (id = "t1") =>
  GET(
    new NextRequest(`http://localhost/api/rrhh/trabajadores/${id}/documentos`, {
      headers: { Authorization: "Bearer t" },
    }),
    { params: Promise.resolve({ id }) },
  );

const sembrar = (): void => {
  m.datos.trabajadores = [
    {
      id: "t1",
      data: {
        organizationId: "org1",
        nombres: "Ana",
        apellidos: "Pérez",
        rut: "12345678-5",
        cargoId: "Carpintero",
        estado: "activo",
        sueldoBase: 650000,
        datosBancarios: { cuenta: "99999" },
        documentos: { eppUrl: "https://x/epp.pdf", eppFecha: "2026-01-01", odiUrl: "https://x/odi.pdf" },
      },
    },
    { id: "tAjeno", data: { organizationId: "org2", nombres: "Zoe", apellidos: "Ajena", rut: "9-9" } },
  ];
  m.datos.contratos_trabajo = [
    {
      id: "c1",
      data: {
        organizationId: "org1",
        trabajadorId: "t1",
        tipoContrato: "indefinido",
        firmado: true,
        pdfStoragePath: "p",
        fechaInicio: "2025-01-01",
      },
    },
    { id: "cAjeno", data: { organizationId: "org2", trabajadorId: "t1", tipoContrato: "plazo_fijo" } },
  ];
  m.datos.liquidaciones_sueldo = [
    { id: "l1", data: { organizationId: "org1", trabajadorId: "t1", periodo: "2026-01", firmadaEn: "x", alcanceLiquido: 500000 } },
    { id: "l2", data: { organizationId: "org1", trabajadorId: "t1", periodo: "2026-02" } },
    { id: "lAjena", data: { organizationId: "org2", trabajadorId: "t1", periodo: "2026-03" } },
  ];
  m.datos.finiquitos = [
    { id: "f1", data: { organizationId: "org1", trabajadorId: "t1", causal: "Art. 161", totalPagar: 1000 } },
    { id: "fAjeno", data: { organizationId: "org2", trabajadorId: "t1" } },
  ];
  m.datos.vacaciones = [
    { id: "v1", data: { organizationId: "org1", trabajadorId: "t1", estado: "Aprobado", fechaInicio: "2026-02-01", fechaFin: "2026-02-10", dias: 7 } },
    { id: "vAjeno", data: { organizationId: "org2", trabajadorId: "t1", estado: "Aprobado" } },
  ];
};

beforeEach(() => {
  vi.clearAllMocks();
  vi.spyOn(console, "error").mockImplementation(() => undefined);
  m.datos = {};
  m.filtros = [];
  m.lecturasDoc = [];
  m.falla = null;
  sembrar();
  m.sesion.mockResolvedValue({
    ok: true,
    sesion: { uid: "u1", organizationId: "org1", role: "editor", rolAplicacion: "RRHH" },
  });
});

describe("GET /api/rrhh/trabajadores/[id]/documentos", () => {
  it("exige roles de nómina y no de bodega ni terreno", async () => {
    await llamar();
    const roles = m.sesion.mock.calls[0][1] as string[];
    expect(roles).toEqual(expect.arrayContaining(["SUPER_ADMIN", "ADMIN", "RRHH"]));
    expect(roles).not.toContain("BODEGUERO");
    expect(roles).not.toContain("JEFE_TERRENO");
  });

  it("sin permiso: responde con el estado de la sesión y no consulta nada", async () => {
    m.sesion.mockResolvedValue({ ok: false, status: 403, error: "Sin permiso." });
    const res = await llamar();
    expect(res.status).toBe(403);
    expect(m.filtros).toHaveLength(0);
    expect(m.lecturasDoc).toHaveLength(0);
  });

  it("consolida contratos, liquidaciones, finiquitos, permisos y adjuntos del trabajador", async () => {
    const res = await llamar();
    const body = await res.json();
    expect(res.status).toBe(200);
    expect(body.ok).toBe(true);
    const tipos = body.documentos.map((d: Fila) => `${d.tipo}:${d.id}`);
    expect(tipos).toEqual(
      expect.arrayContaining([
        "contrato:c1",
        "liquidacion:l1",
        "liquidacion:l2",
        "finiquito:f1",
        "permiso:v1",
        "adjunto:epp_t1",
        "adjunto:odi_t1",
      ]),
    );
    expect(body.documentos).toHaveLength(7);
    expect(body.stats).toEqual({
      total: 7,
      firmados: 5,
      pendientes: 2,
      contratos: 1,
      liquidaciones: 2,
      finiquitos: 1,
      permisos: 1,
    });
  });

  it("solo expone los datos básicos del trabajador, no sueldo ni datos bancarios", async () => {
    const res = await llamar();
    const body = await res.json();
    expect(body.trabajador).toEqual({
      id: "t1",
      nombre: "Ana Pérez",
      rut: "12345678-5",
      cargoId: "Carpintero",
      estado: "activo",
    });
    const texto = JSON.stringify(body);
    expect(texto).not.toContain("99999");
    expect(texto).not.toContain("650000");
  });

  it("todas las consultas filtran por la organización del token y el trabajador", async () => {
    await llamar();
    const colecciones = ["contratos_trabajo", "liquidaciones_sueldo", "finiquitos", "vacaciones"];
    for (const c of colecciones) {
      expect(m.filtros).toContainEqual({ coleccion: c, campo: "organizationId", valor: "org1" });
      expect(m.filtros).toContainEqual({ coleccion: c, campo: "trabajadorId", valor: "t1" });
    }
  });

  it("no incluye documentos de otra organización aunque apunten al mismo trabajador", async () => {
    const res = await llamar();
    const ids = (await res.json()).documentos.map((d: Fila) => d.id);
    expect(ids).not.toContain("cAjeno");
    expect(ids).not.toContain("lAjena");
    expect(ids).not.toContain("fAjeno");
    expect(ids).not.toContain("vAjeno");
  });

  it("trabajador de otra organización: 404 sin filtrar sus datos", async () => {
    const res = await llamar("tAjeno");
    const body = await res.json();
    expect(res.status).toBe(404);
    expect(JSON.stringify(body)).not.toContain("Zoe");
    expect(body.documentos).toBeUndefined();
  });

  it("trabajador inexistente: 404", async () => {
    const res = await llamar("noExiste");
    expect(res.status).toBe(404);
  });

  it("arma los enlaces de PDF solo cuando existe el respaldo", async () => {
    const res = await llamar();
    const docs = (await res.json()).documentos as Fila[];
    expect(docs.find((d) => d.id === "c1")?.pdfUrl).toBe("/api/rrhh/contratos/generar/c1");
    expect(docs.find((d) => d.id === "l1")?.pdfUrl).toBeNull();
    expect(docs.find((d) => d.id === "f1")?.pdfUrl).toBe("/api/rrhh/finiquitos/f1/pdf");
  });

  it("falla interna: 500 genérico, sin filtrar el error", async () => {
    m.falla = new Error("secreto-interno");
    const res = await llamar();
    expect(res.status).toBe(500);
    expect(JSON.stringify(await res.json())).not.toContain("secreto-interno");
  });
});
