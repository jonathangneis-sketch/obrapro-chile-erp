import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

const m = vi.hoisted(() => ({
  token: vi.fn(),
  limite: vi.fn(),
  leer: vi.fn(),
  actualizar: vi.fn(),
  escribir: vi.fn(),
  setClaims: vi.fn(),
  revocar: vi.fn(),
  usuarioAuth: vi.fn(),
  getRol: vi.fn(),
  setRol: vi.fn(),
  registrarSiFalta: vi.fn(),
  plan: vi.fn(),
  auditoria: vi.fn(),
  cupo: vi.fn(),
}));

vi.mock("@/lib/firebaseAdmin", () => ({
  adminAuth: () => ({ setCustomUserClaims: m.setClaims, revokeRefreshTokens: m.revocar, getUser: m.usuarioAuth }),
  adminDb: () => ({
    collection: (col: string) => ({
      doc: (id: string) => ({
        get: () => m.leer(`${col}/${id}`),
        update: (datos: unknown) => m.actualizar(`${col}/${id}`, datos),
        set: (datos: unknown, opts?: unknown) => m.escribir(`${col}/${id}`, datos, opts),
      }),
    }),
  }),
}));
// Sesión REAL (apiSession) con el token decodificado simulado: así se prueban
// de verdad el 401 sin token y el rechazo de tokens de portal.
vi.mock("@/lib/auth/verificacionRevocada", () => ({ verificarTokenConRevocacion: m.token }));
vi.mock("@/lib/infrastructure/rateLimiter", () => ({
  checkRateLimit: m.limite,
  getClientIp: () => "1.2.3.4",
  RATE_LIMIT_CONFIGS: { AUTH: { maxRequests: 10, windowMs: 60_000 } },
}));
vi.mock("@/lib/repositories/RolesMiembrosAdminRepository", () => ({
  getRolAplicacionMiembro: m.getRol,
  setRolAplicacionMiembro: m.setRol,
  registrarRolAplicacionSiFalta: m.registrarSiFalta,
}));
vi.mock("@/lib/services/planService", () => ({ getActivePlan: m.plan }));
vi.mock("@/lib/services/auditLogService", () => ({ registrarAuditoria: m.auditoria }));
vi.mock("@/lib/services/cupoUsuariosService", () => ({ verificarCupoUsuarios: m.cupo }));

import { POST } from "../route";

type Datos = Record<string, unknown>;
let docs: Map<string, Datos>;

const llamar = (cuerpo: unknown = { targetUid: "u2", rolAplicacion: "CONTADOR" }, auth: string | null = "Bearer t") =>
  POST(
    new NextRequest("http://localhost/api/org/members/role", {
      method: "POST",
      headers: { "Content-Type": "application/json", ...(auth ? { Authorization: auth } : {}) },
      body: typeof cuerpo === "string" ? cuerpo : JSON.stringify(cuerpo),
    }),
  );

const tokenStaff = (extra: Datos = {}) => ({
  uid: "u1",
  organizationId: "org1",
  role: "editor",
  rolAplicacion: "ADMIN",
  email_verified: true,
  firebase: { sign_in_provider: "password" },
  ...extra,
});

const sinEscrituras = () => {
  expect(m.actualizar).not.toHaveBeenCalled();
  expect(m.setRol).not.toHaveBeenCalled();
  expect(m.escribir).not.toHaveBeenCalled();
  expect(m.setClaims).not.toHaveBeenCalled();
  expect(m.revocar).not.toHaveBeenCalled();
  expect(m.auditoria).not.toHaveBeenCalled();
};

beforeEach(() => {
  vi.clearAllMocks();
  vi.spyOn(console, "error").mockImplementation(() => {});
  vi.stubEnv("PORTAL_IMPERSONACION_DEV", "");
  docs = new Map<string, Datos>([
    [
      "organizaciones/org1",
      { members: { u1: "editor", u2: "editor", u3: "lector", dueno: "owner", dueno2: "owner" } },
    ],
  ]);
  m.leer.mockImplementation(async (ruta: string) => {
    const d = docs.get(ruta);
    return { exists: d !== undefined, data: () => d };
  });
  m.token.mockResolvedValue(tokenStaff());
  m.limite.mockResolvedValue({ allowed: true, resetInMs: 30_000 });
  m.cupo.mockResolvedValue({ ok: true });
  m.actualizar.mockResolvedValue(undefined);
  m.escribir.mockResolvedValue(undefined);
  m.setClaims.mockResolvedValue(undefined);
  m.revocar.mockResolvedValue(undefined);
  m.usuarioAuth.mockResolvedValue({ customClaims: { organizationId: "org1" } });
  m.getRol.mockResolvedValue("JEFE_TERRENO");
  m.setRol.mockResolvedValue(undefined);
  m.plan.mockResolvedValue("pro");
  m.auditoria.mockResolvedValue(undefined);
});

afterEach(() => {
  vi.unstubAllEnvs();
});

describe("POST /api/org/members/role", () => {
  it("límite de solicitudes: 429 antes de verificar la sesión", async () => {
    m.limite.mockResolvedValue({ allowed: false, resetInMs: 30_000 });
    const res = await llamar();
    expect(res.status).toBe(429);
    expect(res.headers.get("Retry-After")).toBe("30");
    expect(m.token).not.toHaveBeenCalled();
    expect(m.limite.mock.calls[0][0]).toBe("org-role:1.2.3.4");
  });

  it("sin token: 401", async () => {
    const res = await llamar(undefined, null);
    expect(res.status).toBe(401);
    sinEscrituras();
  });

  it("token inválido: 401", async () => {
    m.token.mockRejectedValue(new Error("expirado"));
    const res = await llamar();
    expect(res.status).toBe(401);
    sinEscrituras();
  });

  it("token del portal: 403", async () => {
    m.token.mockResolvedValue({ uid: "p1", portal: true, portalOrgId: "org1", trabajadorId: "15000000-9" });
    const res = await llamar();
    expect(res.status).toBe(403);
    expect(m.leer).not.toHaveBeenCalled();
    sinEscrituras();
  });

  it("validación del body: JSON inválido, targetUid vacío o largo, rol inexistente → 400", async () => {
    expect((await llamar("{no-json")).status).toBe(400);
    expect((await llamar({ rolAplicacion: "ADMIN" })).status).toBe(400);
    expect((await llamar({ targetUid: "x".repeat(129), rolAplicacion: "ADMIN" })).status).toBe(400);
    expect((await llamar({ targetUid: "u2", rolAplicacion: "DIOS" })).status).toBe(400);
    expect((await llamar({ targetUid: "u2", rolAplicacion: "owner" })).status).toBe(400);
    sinEscrituras();
  });

  it("nadie cambia su propio rol (ni un editor a SUPER_ADMIN ni un owner)", async () => {
    expect((await llamar({ targetUid: "u1", rolAplicacion: "SUPER_ADMIN" })).status).toBe(400);
    m.token.mockResolvedValue(tokenStaff({ uid: "dueno", role: "owner", rolAplicacion: "SUPER_ADMIN" }));
    expect((await llamar({ targetUid: "dueno", rolAplicacion: "BODEGUERO" })).status).toBe(400);
    sinEscrituras();
  });

  it("editor sin rol de administración (JEFE_TERRENO): 403", async () => {
    m.token.mockResolvedValue(tokenStaff({ rolAplicacion: "JEFE_TERRENO" }));
    const res = await llamar();
    expect(res.status).toBe(403);
    sinEscrituras();
  });

  it("la autorización usa la membresía REAL, no el claim: claim ADMIN pero members dice lector → 403", async () => {
    docs.set("organizaciones/org1", { members: { u1: "lector", u2: "editor" } });
    const res = await llamar();
    expect(res.status).toBe(403);
    sinEscrituras();
  });

  it("actor ya removido de la organización (token aún con el claim): 403", async () => {
    docs.set("organizaciones/org1", { members: { u2: "editor" } });
    const res = await llamar();
    expect(res.status).toBe(403);
    sinEscrituras();
  });

  it("un editor ADMIN no puede otorgar SUPER_ADMIN (dejar a alguien como owner)", async () => {
    const res = await llamar({ targetUid: "u2", rolAplicacion: "SUPER_ADMIN" });
    expect(res.status).toBe(403);
    sinEscrituras();
  });

  it("un editor ADMIN no puede degradar ni tocar al owner", async () => {
    const res = await llamar({ targetUid: "dueno", rolAplicacion: "CLIENTE" });
    expect(res.status).toBe(403);
    sinEscrituras();
  });

  it("miembro de otra organización (no está en members de la propia): 400 sin escribir", async () => {
    docs.set("organizaciones/org2", { members: { ajeno: "editor" } });
    const res = await llamar({ targetUid: "ajeno", rolAplicacion: "CONTADOR", organizationId: "org2" });
    expect(res.status).toBe(400);
    expect(m.leer).not.toHaveBeenCalledWith("organizaciones/org2");
    sinEscrituras();
  });

  it("la organización sale del token: ignora organizationId del body", async () => {
    const res = await llamar({ targetUid: "u2", rolAplicacion: "CONTADOR", organizationId: "org2" });
    expect(res.status).toBe(200);
    expect(m.leer).toHaveBeenCalledWith("organizaciones/org1");
    expect(m.actualizar).toHaveBeenCalledWith("organizaciones/org1", { "members.u2": "editor" });
    expect(m.setRol).toHaveBeenCalledWith("org1", "u2", "CONTADOR", "u1");
    expect(m.setClaims).toHaveBeenCalledWith("u2", expect.objectContaining({ organizationId: "org1" }));
  });

  it("editor ADMIN cambia a otro editor: membresía, registro, perfil, claims, revocación y auditoría", async () => {
    const res = await llamar({ targetUid: "u2", rolAplicacion: "CONTADOR" });
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ ok: true, rolAplicacion: "CONTADOR", rolTenancy: "editor" });
    expect(m.escribir).toHaveBeenCalledWith(
      "usuarios/u2",
      expect.objectContaining({ organizationId: "org1", rolAplicacion: "CONTADOR" }),
      { merge: true },
    );
    expect(m.setClaims).toHaveBeenCalledWith("u2", {
      organizationId: "org1",
      role: "editor",
      rolAplicacion: "CONTADOR",
      plan: "pro",
    });
    expect(m.revocar).toHaveBeenCalledWith("u2");
    expect(m.auditoria).toHaveBeenCalledWith(
      expect.objectContaining({
        organizationId: "org1",
        entidad: "membresia",
        entidadId: "u2",
        accion: "rol_modificado",
        realizadoPor: "u1",
        rolUsuario: "editor",
        valorAnterior: { rolTenancy: "editor", rolAplicacion: "JEFE_TERRENO" },
        valorNuevo: { rolTenancy: "editor", rolAplicacion: "CONTADOR" },
        ipCliente: "1.2.3.4",
      }),
    );
  });

  it("si la persona trabaja en otra empresa: cambia el rol aquí sin moverla de allá", async () => {
    docs.set("usuarios/u2", { organizationId: "org2", rolAplicacion: "ADMIN" });
    m.usuarioAuth.mockResolvedValue({ customClaims: { organizationId: "org2" } });
    const res = await llamar({ targetUid: "u2", rolAplicacion: "CONTADOR" });
    expect(res.status).toBe(200);
    expect(m.actualizar).toHaveBeenCalledWith("organizaciones/org1", { "members.u2": "editor" });
    expect(m.setRol).toHaveBeenCalledWith("org1", "u2", "CONTADOR", "u1");
    expect(m.escribir).not.toHaveBeenCalled();
    expect(m.setClaims).not.toHaveBeenCalled();
    expect(m.revocar).toHaveBeenCalledWith("u2");
  });

  it("el rol que tiene en otra empresa no cuenta como rol actual en esta", async () => {
    m.getRol.mockResolvedValue(undefined);
    docs.set("usuarios/u2", { organizationId: "org2", rolAplicacion: "CONTADOR" });
    const res = await llamar({ targetUid: "u2", rolAplicacion: "CONTADOR" });
    expect((await res.json()).sinCambios).toBeUndefined();
    expect(m.setRol).toHaveBeenCalledWith("org1", "u2", "CONTADOR", "u1");
  });

  it("promover a un invitado de solo lectura a un rol que escribe respeta el cupo del plan", async () => {
    m.cupo.mockResolvedValue({ ok: false, plan: "estudio", maxUsuarios: 3, mensaje: "Tu plan permite 3" });
    const res = await llamar({ targetUid: "u3", rolAplicacion: "CONTADOR" });
    expect(res.status).toBe(403);
    expect((await res.json()).code).toBe("PLAN_LIMIT_REACHED");
    expect(m.cupo).toHaveBeenCalledWith("org1", expect.objectContaining({ u3: "lector" }), "editor");
    sinEscrituras();
  });

  it("cambiar un rol entre internos no consulta el cupo", async () => {
    await llamar({ targetUid: "u2", rolAplicacion: "CONTADOR" });
    expect(m.cupo).not.toHaveBeenCalled();
  });

  it("el tenancy se deriva del rol de aplicación (rol de solo lectura → lector)", async () => {
    const res = await llamar({ targetUid: "u2", rolAplicacion: "ITO" });
    expect((await res.json()).rolTenancy).toBe("lector");
    expect(m.actualizar).toHaveBeenCalledWith("organizaciones/org1", { "members.u2": "lector" });
  });

  it("un owner sí puede otorgar SUPER_ADMIN (queda owner) y modificar a otro owner", async () => {
    m.token.mockResolvedValue(tokenStaff({ uid: "dueno", role: "owner", rolAplicacion: "SUPER_ADMIN" }));
    const res = await llamar({ targetUid: "u2", rolAplicacion: "SUPER_ADMIN" });
    expect(res.status).toBe(200);
    expect(m.actualizar).toHaveBeenCalledWith("organizaciones/org1", { "members.u2": "owner" });
    m.getRol.mockResolvedValue("SUPER_ADMIN");
    const res2 = await llamar({ targetUid: "dueno2", rolAplicacion: "ADMIN" });
    expect(res2.status).toBe(200);
    expect(m.actualizar).toHaveBeenCalledWith("organizaciones/org1", { "members.dueno2": "editor" });
  });

  it("sin cambios efectivos: responde sinCambios y solo deja el rol registrado", async () => {
    m.getRol.mockResolvedValue("CONTADOR");
    const res = await llamar({ targetUid: "u2", rolAplicacion: "CONTADOR" });
    expect(res.status).toBe(200);
    expect((await res.json()).sinCambios).toBe(true);
    expect(m.registrarSiFalta).toHaveBeenCalledWith("org1", "u2", "CONTADOR");
    sinEscrituras();
  });

  it("organización del token inexistente: 400", async () => {
    docs.delete("organizaciones/org1");
    expect((await llamar()).status).toBe(400);
    sinEscrituras();
  });

  it("falla interna: 500 genérico con requestId, sin filtrar el error", async () => {
    m.actualizar.mockRejectedValue(new Error("secreto-interno"));
    const res = await llamar();
    expect(res.status).toBe(500);
    const body = await res.json();
    expect(JSON.stringify(body)).not.toContain("secreto-interno");
    expect(body.requestId).toEqual(expect.any(String));
    expect(m.auditoria).not.toHaveBeenCalled();
  });
});
