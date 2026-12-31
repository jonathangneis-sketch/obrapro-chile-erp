/**
 * POST /api/integraciones/dt: XML de apoyo para la Dirección del Trabajo.
 *
 * Protege: sesión (401), rol de nómina (403), plan con RRHH (402), límite de
 * tasa (429), cuerpo y tipo válidos (400), que la organización salga siempre del
 * token (los repositorios se llaman con ella, nunca con la del body), que un id
 * de otra organización responda 404 y que una empresa sin RUT no genere un
 * documento legal con un RUT inventado (422).
 * Se simulan los bordes: Firebase Admin (token), plan, límite de tasa y los
 * repositorios de lectura. Sesión, guard de módulo y generación del XML corren de verdad.
 */
import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

const m = vi.hoisted(() => ({
  verificar: vi.fn(),
  plan: vi.fn(),
  limite: vi.fn(),
  getOrg: vi.fn(),
  getTrabajador: vi.fn(),
  getContrato: vi.fn(),
  getFiniquito: vi.fn(),
  listContratos: vi.fn(),
  listResumenes: vi.fn(),
}));

vi.mock("@/lib/firebaseAdmin", () => ({
  adminAuth: () => ({ verifyIdToken: m.verificar }),
  adminDb: () => ({}),
}));
vi.mock("@/lib/services/planService", () => ({ getActivePlan: m.plan }));
vi.mock("@/lib/security/rateLimit", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/security/rateLimit")>()),
  checkRateLimitAsync: m.limite,
}));
vi.mock("@/lib/repositories/LiquidacionAdminRepository", () => ({
  liquidacionAdminRepository: { getOrganizacionCompleta: m.getOrg, getTrabajador: m.getTrabajador },
}));
vi.mock("@/lib/repositories/DocumentosLaboralesAdminRepository", () => ({
  documentosLaboralesAdminRepository: {
    getContrato: m.getContrato,
    getFiniquito: m.getFiniquito,
    listContratosPorTrabajador: m.listContratos,
  },
}));
vi.mock("@/lib/repositories/AsistenciaAdminRepository", () => ({
  TOPE_LIBRO_ASISTENCIA: 20_000,
  asistenciaAdminRepository: { listResumenesPorMes: m.listResumenes },
}));

import { POST } from "../route";
import { limpiarCacheRevocacion } from "@/lib/auth/verificacionRevocada";

const claimsOk = {
  uid: "u1",
  organizationId: "orgA",
  role: "editor",
  rolAplicacion: "RRHH",
  email_verified: true,
  firebase: { sign_in_provider: "password" },
};

const ts = (iso: string) => ({ toDate: () => new Date(iso) });

const CONTRATO_A = {
  id: "c1",
  organizationId: "orgA",
  trabajadorRut: "12.345.678-5",
  trabajadorNombre: "Juan Perez",
  cargo: "Maestro",
  tipoContrato: "indefinido",
  fechaInicio: ts("2026-01-05T12:00:00Z"),
  sueldoBase: 800_000,
  jornadaTipo: "ordinaria",
  jornadaHorasSemanales: 44,
};
const FINIQUITO_A = {
  id: "f1",
  organizationId: "orgA",
  trabajadorId: "t1",
  trabajadorRut: "12.345.678-5",
  trabajadorNombre: "Juan Perez",
  causal: "necesidades_empresa",
  fechaTermino: ts("2026-10-31T12:00:00Z"),
  total: 1_500_000,
};

const llamar = (cuerpo: unknown, auth: string | null = "Bearer tok") => {
  const headers = new Headers({ "content-type": "application/json" });
  if (auth !== null) headers.set("authorization", auth);
  return POST(
    new NextRequest("http://localhost/api/integraciones/dt", {
      method: "POST",
      headers,
      body: typeof cuerpo === "string" ? cuerpo : JSON.stringify(cuerpo),
    }),
  );
};

beforeEach(() => {
  vi.clearAllMocks();
  limpiarCacheRevocacion();
  vi.spyOn(console, "error").mockImplementation(() => {});
  m.verificar.mockResolvedValue(claimsOk);
  m.plan.mockResolvedValue("pro");
  m.limite.mockResolvedValue({ allowed: true, remaining: 9, resetIn: 1000, limit: 10 });
  m.getOrg.mockResolvedValue({ rut: "76.123.456-7", razonSocial: "Constructora A SpA", nombre: "Constructora A" });
  // Los repositorios reales filtran por organización: se replica ese contrato.
  m.getContrato.mockImplementation(async (id: string, org: string) =>
    id === CONTRATO_A.id && org === CONTRATO_A.organizationId ? CONTRATO_A : null,
  );
  m.getFiniquito.mockImplementation(async (id: string, org: string) =>
    id === FINIQUITO_A.id && org === FINIQUITO_A.organizationId ? FINIQUITO_A : null,
  );
  m.getTrabajador.mockResolvedValue(null);
  m.listContratos.mockResolvedValue([CONTRATO_A]);
  m.listResumenes.mockResolvedValue([]);
});

describe("POST /api/integraciones/dt", () => {
  it("sin cabecera Authorization: 401 y no se lee nada", async () => {
    expect((await llamar({ tipo: "contrato", contratoId: "c1" }, null)).status).toBe(401);
    expect(m.getOrg).not.toHaveBeenCalled();
    expect(m.getContrato).not.toHaveBeenCalled();
  });

  it("token inválido: 401 sin filtrar el motivo interno", async () => {
    m.verificar.mockRejectedValue(new Error("auth/argument-error detalle-interno"));
    const res = await llamar({ tipo: "contrato", contratoId: "c1" });
    expect(res.status).toBe(401);
    expect(JSON.stringify(await res.json())).not.toContain("detalle-interno");
  });

  it.each(["JEFE_TERRENO", "CLIENTE", "ITO", "BODEGUERO", ""])("rol %s: 403 y no se lee nada", async (rol) => {
    m.verificar.mockResolvedValue({ ...claimsOk, rolAplicacion: rol });
    expect((await llamar({ tipo: "contrato", contratoId: "c1" })).status).toBe(403);
    expect(m.getOrg).not.toHaveBeenCalled();
    expect(m.getContrato).not.toHaveBeenCalled();
  });

  it("cuenta del portal del trabajador: 403", async () => {
    m.verificar.mockResolvedValue({ ...claimsOk, portal: true });
    expect((await llamar({ tipo: "contrato", contratoId: "c1" })).status).toBe(403);
  });

  it("plan sin módulo RRHH: 402", async () => {
    m.plan.mockResolvedValue("estudio");
    expect((await llamar({ tipo: "contrato", contratoId: "c1" })).status).toBe(402);
    expect(m.getOrg).not.toHaveBeenCalled();
  });

  it("límite de tasa excedido: 429 antes de leer datos", async () => {
    m.limite.mockResolvedValue({ allowed: false, remaining: 0, resetIn: 30_000, limit: 10 });
    const res = await llamar({ tipo: "contrato", contratoId: "c1" });
    expect(res.status).toBe(429);
    expect(m.getOrg).not.toHaveBeenCalled();
  });

  it("el límite de tasa se aplica por usuario (no compartido entre cuentas)", async () => {
    await llamar({ tipo: "contrato", contratoId: "c1" });
    expect(m.limite.mock.calls[0][0]).toContain("u1");
  });

  it("body que no es JSON: 400", async () => {
    expect((await llamar("{no-es-json")).status).toBe(400);
    expect(m.getOrg).not.toHaveBeenCalled();
  });

  it.each([{}, { tipo: "otro" }, { tipo: 5 }])("tipo inválido %j: 400", async (cuerpo) => {
    expect((await llamar(cuerpo)).status).toBe(400);
    expect(m.getOrg).not.toHaveBeenCalled();
  });

  it("empresa sin RUT: 422 y no se genera ningún documento", async () => {
    m.getOrg.mockResolvedValue({ razonSocial: "Sin Rut SpA", rut: "  " });
    const res = await llamar({ tipo: "contrato", contratoId: "c1" });
    expect(res.status).toBe(422);
    expect(m.getContrato).not.toHaveBeenCalled();
  });

  it("contrato: falta contratoId = 400; el contrato propio sale en XML con el RUT de la empresa", async () => {
    expect((await llamar({ tipo: "contrato" })).status).toBe(400);
    const res = await llamar({ tipo: "contrato", contratoId: "c1" });
    expect(res.status).toBe(200);
    expect(res.headers.get("Content-Type")).toContain("application/xml");
    expect(res.headers.get("Content-Disposition")).toContain("DT_Contrato_123456785.xml");
    expect(res.headers.get("Cache-Control")).toBe("no-store");
    const xml = await res.text();
    expect(xml).toContain("76.123.456-7");
    expect(xml).toContain("Juan Perez");
  });

  it("aislamiento: contratos, finiquitos y empresa se piden con la organización del token, aunque el body traiga otra", async () => {
    await llamar({ tipo: "contrato", contratoId: "c1", organizationId: "orgB", orgId: "orgB" });
    expect(m.getOrg).toHaveBeenCalledWith("orgA");
    expect(m.getContrato).toHaveBeenCalledWith("c1", "orgA");

    await llamar({ tipo: "finiquito", finiquitoId: "f1", organizationId: "orgB" });
    expect(m.getFiniquito).toHaveBeenCalledWith("f1", "orgA");
    expect(m.listContratos).toHaveBeenCalledWith("orgA", "t1");

    await llamar({ tipo: "libro_asistencia", mes: "2026-10", organizationId: "orgB" });
    expect(m.listResumenes).toHaveBeenCalledWith("orgA", "2026-10");
    for (const fn of [m.getOrg, m.getContrato, m.getFiniquito, m.listResumenes, m.listContratos]) {
      for (const llamada of fn.mock.calls) expect(llamada).not.toContain("orgB");
    }
  });

  it("contrato de OTRA organización: 404 (no se revela que existe)", async () => {
    m.verificar.mockResolvedValue({ ...claimsOk, organizationId: "orgB" });
    m.getOrg.mockResolvedValue({ rut: "99.999.999-9", razonSocial: "B SpA" });
    const res = await llamar({ tipo: "contrato", contratoId: "c1" });
    expect(res.status).toBe(404);
    expect(await res.text()).not.toContain("Juan Perez");
  });

  it("finiquito de OTRA organización: 404", async () => {
    m.verificar.mockResolvedValue({ ...claimsOk, organizationId: "orgB" });
    m.getOrg.mockResolvedValue({ rut: "99.999.999-9", razonSocial: "B SpA" });
    const res = await llamar({ tipo: "finiquito", finiquitoId: "f1" });
    expect(res.status).toBe(404);
    expect(m.listContratos).not.toHaveBeenCalled();
  });

  it("finiquito propio: XML con el snapshot del trabajador y la causal", async () => {
    expect((await llamar({ tipo: "finiquito" })).status).toBe(400);
    const res = await llamar({ tipo: "finiquito", finiquitoId: "f1" });
    expect(res.status).toBe(200);
    expect(res.headers.get("Content-Disposition")).toContain("DT_Finiquito_123456785.xml");
    expect(await res.text()).toContain("necesidades_empresa");
  });

  it.each(["2026-13", "2026-1", "26-10", "", undefined])("libro de asistencia con mes inválido %s: 400", async (mes) => {
    expect((await llamar({ tipo: "libro_asistencia", mes })).status).toBe(400);
    expect(m.listResumenes).not.toHaveBeenCalled();
  });

  it("libro de asistencia: XML con el RUT de la ficha, no solo el id interno", async () => {
    m.getTrabajador.mockResolvedValue({ rut: "12.345.678-5" });
    m.listResumenes.mockResolvedValue([
      {
        trabajadorId: "t1",
        trabajadorNombre: "Juan Perez",
        fecha: "2026-10-05",
        entrada: ts("2026-10-05T11:00:00Z"),
        salida: ts("2026-10-05T21:00:00Z"),
        horasOrdinarias: 8,
        horasExtra: 0,
        horasExtraAprobadas: 0,
        estadoJornada: "completa",
        anomalias: [],
      },
    ]);
    const res = await llamar({ tipo: "libro_asistencia", mes: "2026-10" });
    expect(res.status).toBe(200);
    expect(res.headers.get("X-Libro-Jornadas")).toBe("1");
    expect(await res.text()).toMatch(/<Rut>12\.?345\.?678-5<\/Rut>/);
    expect(res.headers.get("Content-Disposition")).toContain("DT_LibroAsistencia_2026-10.xml");
  });

  it("libro de asistencia en el tope de lectura: 413 (nunca un libro truncado)", async () => {
    m.listResumenes.mockResolvedValue(new Array(20_000).fill({ trabajadorId: "t", fecha: "2026-10-01" }));
    expect((await llamar({ tipo: "libro_asistencia", mes: "2026-10" })).status).toBe(413);
  });

  it("un fallo del repositorio responde 500 sin filtrar el detalle", async () => {
    m.getContrato.mockRejectedValue(new Error("firestore: secreto-interno"));
    const res = await llamar({ tipo: "contrato", contratoId: "c1" });
    expect(res.status).toBe(500);
    expect(await res.text()).not.toContain("secreto-interno");
  });
});
