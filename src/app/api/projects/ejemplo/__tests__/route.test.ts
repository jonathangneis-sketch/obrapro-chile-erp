import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";
import { crearDbMemoria, type DbMemoria } from "@/lib/testing/dbMemoria";

const m = vi.hoisted(() => ({
  token: vi.fn(),
  limite: vi.fn(),
  auditoria: vi.fn(),
  db: null as unknown as { db: unknown },
}));

vi.mock("@/lib/firebaseAdmin", () => ({ adminDb: () => m.db.db }));
// Sesión REAL (apiSession) con el token decodificado simulado.
vi.mock("@/lib/auth/verificacionRevocada", () => ({ verificarTokenConRevocacion: m.token }));
vi.mock("@/lib/infrastructure/rateLimiter", () => ({
  checkRateLimit: m.limite,
  getClientIp: () => "1.2.3.4",
  RATE_LIMIT_CONFIGS: { AUTH: { maxRequests: 10, windowMs: 60_000 } },
}));
vi.mock("@/lib/services/auditLogService", () => ({ registrarAuditoria: m.auditoria }));

import { DELETE, GET, POST } from "../route";

const ID = "obra_ejemplo_org1";
let db: DbMemoria;

const pedir = (metodo: "GET" | "POST" | "DELETE", auth: string | null = "Bearer t") =>
  new NextRequest("http://localhost/api/projects/ejemplo", {
    method: metodo,
    headers: auth ? { Authorization: auth } : {},
  });

const tokenStaff = (extra: Record<string, unknown> = {}) => ({
  uid: "u1",
  organizationId: "org1",
  role: "editor",
  rolAplicacion: "ADMIN",
  email_verified: true,
  firebase: { sign_in_provider: "password" },
  ...extra,
});

const usarDb = (filas: Record<string, Record<string, unknown>> = {}) => {
  db = crearDbMemoria({
    "organizaciones/org1": { members: { u1: "editor", u2: "lector" } },
    ...filas,
  });
  m.db = db;
};

beforeEach(() => {
  vi.clearAllMocks();
  vi.spyOn(console, "error").mockImplementation(() => {});
  vi.stubEnv("PORTAL_IMPERSONACION_DEV", "");
  usarDb();
  m.token.mockResolvedValue(tokenStaff());
  m.limite.mockResolvedValue({ allowed: true, resetInMs: 30_000 });
  m.auditoria.mockResolvedValue(undefined);
});

afterEach(() => {
  vi.unstubAllEnvs();
});

describe("POST /api/projects/ejemplo", () => {
  it("crea la obra, sus partidas, el EDP N° 1 y el contador, todo de la organización del token", async () => {
    const res = await POST(pedir("POST"));
    expect(res.status).toBe(201);
    expect(await res.json()).toEqual({ id: ID, creada: true });

    const proyecto = db.docs.get(`proyectos/${ID}`);
    expect(proyecto).toMatchObject({ esEjemplo: true, organizationId: "org1", createdBy: "u1" });
    const partidas = [...db.docs.keys()].filter((k) => k.startsWith(`proyectos/${ID}/presupuesto_partidas/`));
    expect(partidas.length).toBe(12);
    expect(db.docs.get(`proyectos/${ID}/estados_de_pago/ejemplo-edp-1`)).toMatchObject({
      flujoEstado: "aprobado_mandante",
      organizationId: "org1",
      esEjemplo: true,
    });
    expect(db.docs.get(`proyectos/${ID}/contadores/edp`)).toEqual({ ultimo: 1 });
    // Nada fuera de la obra: ni cuentas por cobrar ni facturas.
    expect(db.escrituras.every((e) => e.ruta.startsWith(`proyectos/${ID}`))).toBe(true);
    expect(m.auditoria).toHaveBeenCalledWith(expect.objectContaining({ accion: "obra_ejemplo_creada", organizationId: "org1" }));
  });

  it("si ya existe, no la pisa ni duplica (200, creada: false)", async () => {
    usarDb({ [`proyectos/${ID}`]: { esEjemplo: true, organizationId: "org1", nombre: "Mi versión editada" } });
    const res = await POST(pedir("POST"));
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ id: ID, creada: false });
    expect(db.docs.get(`proyectos/${ID}`)?.nombre).toBe("Mi versión editada");
    expect(db.escrituras).toHaveLength(0);
    expect(m.auditoria).not.toHaveBeenCalled();
  });

  it("sin token: 401", async () => {
    expect((await POST(pedir("POST", null))).status).toBe(401);
    expect(db.escrituras).toHaveLength(0);
  });

  it("límite de solicitudes: 429 antes de verificar la sesión", async () => {
    m.limite.mockResolvedValue({ allowed: false, resetInMs: 30_000 });
    expect((await POST(pedir("POST"))).status).toBe(429);
    expect(m.token).not.toHaveBeenCalled();
  });

  it.each(["JEFE_TERRENO", "CONTADOR", "RRHH", "ITO", "CLIENTE", "BODEGUERO"])("rol %s: 403", async (rol) => {
    m.token.mockResolvedValue(tokenStaff({ rolAplicacion: rol }));
    expect((await POST(pedir("POST"))).status).toBe(403);
    expect(db.escrituras).toHaveLength(0);
  });

  it("tenencia lector en la organización: 403 aunque el rol sea ADMIN", async () => {
    m.token.mockResolvedValue(tokenStaff({ uid: "u2" }));
    expect((await POST(pedir("POST"))).status).toBe(403);
    expect(db.escrituras).toHaveLength(0);
  });

  it("token del portal: 403", async () => {
    m.token.mockResolvedValue({ uid: "p1", portal: true, portalOrgId: "org1", trabajadorId: "15000000-9" });
    expect((await POST(pedir("POST"))).status).toBe(403);
    expect(db.escrituras).toHaveLength(0);
  });
});

describe("DELETE /api/projects/ejemplo", () => {
  it("borra la obra de ejemplo con todas sus subcolecciones", async () => {
    await POST(pedir("POST"));
    db.docs.set("proyectos/real1", { organizationId: "org1", estado: "ACTIVO" });
    const res = await DELETE(pedir("DELETE"));
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ id: ID, borrada: true });
    expect([...db.docs.keys()].some((k) => k.startsWith(`proyectos/${ID}`))).toBe(false);
    expect(db.docs.has("proyectos/real1")).toBe(true);
    expect(m.auditoria).toHaveBeenCalledWith(expect.objectContaining({ accion: "obra_ejemplo_borrada" }));
  });

  it("si no hay obra de ejemplo responde borrada: false", async () => {
    const res = await DELETE(pedir("DELETE"));
    expect(await res.json()).toEqual({ id: ID, borrada: false });
  });

  it("no borra un documento con ese id que no sea una obra de ejemplo", async () => {
    usarDb({ [`proyectos/${ID}`]: { organizationId: "org1", nombre: "Sin marca" } });
    const res = await DELETE(pedir("DELETE"));
    expect(res.status).toBe(403);
    expect(db.docs.has(`proyectos/${ID}`)).toBe(true);
  });

  it("rol sin permiso: 403", async () => {
    m.token.mockResolvedValue(tokenStaff({ rolAplicacion: "JEFE_TERRENO" }));
    expect((await DELETE(pedir("DELETE"))).status).toBe(403);
  });
});

describe("GET /api/projects/ejemplo", () => {
  it("informa si existe, para cualquier rol del equipo", async () => {
    m.token.mockResolvedValue(tokenStaff({ rolAplicacion: "JEFE_TERRENO" }));
    expect(await (await GET(pedir("GET"))).json()).toEqual({ existe: false, id: ID });
    usarDb({ [`proyectos/${ID}`]: { esEjemplo: true, organizationId: "org1" } });
    expect(await (await GET(pedir("GET"))).json()).toEqual({ existe: true, id: ID });
  });

  it("sin token: 401", async () => {
    expect((await GET(pedir("GET", null))).status).toBe(401);
  });
});
