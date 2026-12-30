import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

const m = vi.hoisted(() => ({
  verificar: vi.fn(),
  limite: vi.fn(),
  leer: vi.fn(),
  escribir: vi.fn(),
  cupo: vi.fn(),
  correo: vi.fn(),
  auditoria: vi.fn(),
}));

vi.mock("@/lib/firebaseAdmin", () => ({
  adminAuth: () => ({ verifyIdToken: m.verificar }),
  adminDb: () => ({
    collection: (col: string) => ({
      doc: (id = "inv1") => ({
        id,
        get: () => m.leer(`${col}/${id}`),
        set: (datos: unknown) => m.escribir(`${col}/${id}`, datos),
      }),
    }),
  }),
}));
vi.mock("@/lib/infrastructure/rateLimiter", () => ({
  checkRateLimit: m.limite,
  getClientIp: () => "1.2.3.4",
  RATE_LIMIT_CONFIGS: { AUTH: { maxRequests: 10, windowMs: 60_000 } },
}));
vi.mock("@/lib/services/cupoUsuariosService", () => ({ verificarCupoUsuarios: m.cupo }));
vi.mock("@/lib/services/email/invitacion", () => ({ sendEmailInvitacion: m.correo }));
vi.mock("@/lib/services/auditLogService", () => ({ registrarAuditoria: m.auditoria }));

import { POST } from "../route";

type Datos = Record<string, unknown>;
let docs: Map<string, Datos>;

const cuerpoBase = { idToken: "tok", email: "Nueva@Empresa.CL", rol: "editor", rolAplicacion: "CONTADOR" };

const llamar = (cuerpo: unknown = cuerpoBase) =>
  POST(
    new NextRequest("http://localhost/api/org/invite", {
      method: "POST",
      headers: { "Content-Type": "application/json", host: "app.ejemplo.cl" },
      body: typeof cuerpo === "string" ? cuerpo : JSON.stringify(cuerpo),
    }),
  );

const token = (extra: Datos = {}) => ({
  uid: "u1",
  organizationId: "org1",
  rolAplicacion: "ADMIN",
  email_verified: true,
  firebase: { sign_in_provider: "password" },
  ...extra,
});

const sinInvitacion = () => {
  expect(m.escribir).not.toHaveBeenCalled();
  expect(m.correo).not.toHaveBeenCalled();
  expect(m.auditoria).not.toHaveBeenCalled();
};

beforeEach(() => {
  vi.clearAllMocks();
  vi.spyOn(console, "error").mockImplementation(() => {});
  vi.stubEnv("NEXT_PUBLIC_APP_URL", "https://app.obrapro.test");
  docs = new Map<string, Datos>([
    ["organizaciones/org1", { nombre: "Constructora Uno", members: { u1: "editor", dueno: "owner", lec: "lector" } }],
  ]);
  m.leer.mockImplementation(async (ruta: string) => {
    const d = docs.get(ruta);
    return { exists: d !== undefined, data: () => d };
  });
  m.verificar.mockResolvedValue(token());
  m.limite.mockResolvedValue({ allowed: true, resetInMs: 10_000 });
  m.escribir.mockResolvedValue(undefined);
  m.cupo.mockResolvedValue({ ok: true });
  m.correo.mockResolvedValue({ ok: true });
  m.auditoria.mockResolvedValue(undefined);
});

afterEach(() => {
  vi.unstubAllEnvs();
});

describe("POST /api/org/invite", () => {
  it("límite de solicitudes: 429 antes de leer el body o el token", async () => {
    m.limite.mockResolvedValue({ allowed: false, resetInMs: 10_000 });
    const res = await llamar();
    expect(res.status).toBe(429);
    expect(m.limite.mock.calls[0][0]).toBe("invite:create:1.2.3.4");
    expect(m.verificar).not.toHaveBeenCalled();
  });

  it("validación Zod: sin idToken, email inválido o rol desconocido → 400", async () => {
    expect((await llamar({ email: "a@b.cl" })).status).toBe(400);
    expect((await llamar({ idToken: "tok", email: "no-es-email" })).status).toBe(400);
    expect((await llamar({ idToken: "tok", email: "a@b.cl", rol: "superuser" })).status).toBe(400);
    expect((await llamar({ idToken: "tok", email: "a@b.cl", rolAplicacion: "DIOS" })).status).toBe(400);
    // Comportamiento actual: `.email()` valida ANTES del `.transform(trim)`, así que
    // un correo con espacios alrededor se rechaza (el trim del schema no alcanza a actuar).
    expect((await llamar({ idToken: "tok", email: " a@b.cl " })).status).toBe(400);
    expect(m.verificar).not.toHaveBeenCalled();
    sinInvitacion();
  });

  it("token inválido: 401, verificando con checkRevoked", async () => {
    m.verificar.mockRejectedValue(new Error("auth/id-token-revoked"));
    const res = await llamar();
    expect(res.status).toBe(401);
    expect(m.verificar).toHaveBeenCalledWith("tok", true);
    expect(JSON.stringify(await res.json())).not.toContain("revoked");
    sinInvitacion();
  });

  it("token del portal: 403", async () => {
    m.verificar.mockResolvedValue({ uid: "p1", portal: true, portalOrgId: "org1", trabajadorId: "15000000-9" });
    expect((await llamar()).status).toBe(403);
    expect(m.leer).not.toHaveBeenCalled();
    sinInvitacion();
  });

  it("correo sin verificar (cuenta con contraseña): 403", async () => {
    m.verificar.mockResolvedValue(token({ email_verified: false }));
    expect((await llamar()).status).toBe(403);
    sinInvitacion();
  });

  it("token sin organización activa: 403", async () => {
    m.verificar.mockResolvedValue(token({ organizationId: undefined }));
    expect((await llamar()).status).toBe(403);
    sinInvitacion();
  });

  it("la organización sale del claim: un organizationId en el body se ignora", async () => {
    docs.set("organizaciones/org2", { members: { u1: "owner" } });
    const res = await llamar({ ...cuerpoBase, organizationId: "org2" });
    expect(res.status).toBe(200);
    expect(m.leer).toHaveBeenCalledWith("organizaciones/org1");
    expect(m.leer).not.toHaveBeenCalledWith("organizaciones/org2");
    expect(m.escribir).toHaveBeenCalledWith("invitaciones/inv1", expect.objectContaining({ organizationId: "org1" }));
  });

  it("organización del claim inexistente: 404", async () => {
    docs.delete("organizaciones/org1");
    expect((await llamar()).status).toBe(404);
    sinInvitacion();
  });

  it("no miembro, lector o editor sin rol de administración: 403", async () => {
    m.verificar.mockResolvedValue(token({ uid: "fuera" }));
    expect((await llamar()).status).toBe(403);
    m.verificar.mockResolvedValue(token({ uid: "lec" }));
    expect((await llamar()).status).toBe(403);
    m.verificar.mockResolvedValue(token({ rolAplicacion: "JEFE_TERRENO" }));
    expect((await llamar()).status).toBe(403);
    sinInvitacion();
  });

  it("techo de privilegio: un editor ADMIN no invita SUPER_ADMIN ni owners", async () => {
    expect((await llamar({ ...cuerpoBase, rol: "owner", rolAplicacion: "SUPER_ADMIN" })).status).toBe(403);
    expect((await llamar({ ...cuerpoBase, rol: "owner", rolAplicacion: "ADMIN" })).status).toBe(403);
    expect((await llamar({ ...cuerpoBase, rol: "owner" })).status).toBe(403);
    sinInvitacion();
  });

  it("par rol/rolAplicacion incoherente: 400", async () => {
    expect((await llamar({ ...cuerpoBase, rol: "lector", rolAplicacion: "ADMIN" })).status).toBe(400);
    expect((await llamar({ ...cuerpoBase, rol: "editor", rolAplicacion: "SUPER_ADMIN" })).status).toBe(400);
    sinInvitacion();
  });

  it("Cliente y Subcontratista no se pueden invitar: 400 con mensaje claro", async () => {
    for (const rolAplicacion of ["CLIENTE", "SUBCONTRATISTA"]) {
      const res = await llamar({ ...cuerpoBase, rol: "lector", rolAplicacion });
      expect(res.status).toBe(400);
      expect((await res.json()).error).toMatch(/no tienen portal/);
    }
    // Lector sin rol explícito caía en CLIENTE: ahora también se rechaza.
    expect((await llamar({ ...cuerpoBase, rol: "lector", rolAplicacion: undefined })).status).toBe(400);
    sinInvitacion();
  });

  it("cupo del plan agotado: 403 con código PLAN_LIMIT_REACHED", async () => {
    m.cupo.mockResolvedValue({ ok: false, plan: "free", maxUsuarios: 3, mensaje: "Tu plan permite 3 usuarios." });
    const res = await llamar();
    expect(res.status).toBe(403);
    expect((await res.json()).code).toBe("PLAN_LIMIT_REACHED");
    expect(m.cupo).toHaveBeenCalledWith("org1", { u1: "editor", dueno: "owner", lec: "lector" }, "editor");
    sinInvitacion();
  });

  it("camino feliz: invitación pendiente, link, correo y auditoría", async () => {
    const antes = Date.now();
    const res = await llamar();
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body).toMatchObject({ ok: true, invId: "inv1", emailEnviado: true });
    expect(body.token).toMatch(/^[0-9a-f-]{36}$/);
    expect(body.link).toBe(`https://app.obrapro.test/unirse?token=${body.token}`);
    const dias = (Date.parse(body.expiresAt) - antes) / 86_400_000;
    expect(dias).toBeGreaterThan(6.99);
    expect(dias).toBeLessThan(7.01);

    expect(m.escribir).toHaveBeenCalledWith(
      "invitaciones/inv1",
      expect.objectContaining({
        id: "inv1",
        organizationId: "org1",
        organizacionNombre: "Constructora Uno",
        email: "nueva@empresa.cl",
        // SEC-02: `/api/org/join` valida este campo; debe escribirse igual que `email`.
        emailInvitado: "nueva@empresa.cl",
        rol: "editor",
        rolAplicacion: "CONTADOR",
        token: body.token,
        estado: "pendiente",
        creadoPor: "u1",
      }),
    );
    expect(m.correo).toHaveBeenCalledWith(
      expect.objectContaining({ destinatario: "nueva@empresa.cl", link: body.link }),
    );
    expect(m.auditoria).toHaveBeenCalledWith(
      expect.objectContaining({
        organizationId: "org1",
        entidad: "invitacion",
        entidadId: "inv1",
        accion: "creada",
        realizadoPor: "u1",
        rolUsuario: "editor",
        ipCliente: "1.2.3.4",
      }),
    );
  });

  it("rol por defecto: editor con rolAplicacion ADMIN", async () => {
    await llamar({ idToken: "tok", email: "x@y.cl" });
    expect(m.escribir).toHaveBeenCalledWith(
      "invitaciones/inv1",
      expect.objectContaining({ rol: "editor", rolAplicacion: "ADMIN" }),
    );
  });

  it("un owner sí puede invitar a otro owner SUPER_ADMIN", async () => {
    m.verificar.mockResolvedValue(token({ uid: "dueno", rolAplicacion: "SUPER_ADMIN" }));
    const res = await llamar({ ...cuerpoBase, rol: "owner", rolAplicacion: "SUPER_ADMIN" });
    expect(res.status).toBe(200);
  });

  it("si el correo falla la invitación igual queda creada (emailEnviado: false)", async () => {
    m.correo.mockResolvedValue({ ok: false, error: "smtp" });
    const res = await llamar();
    expect(res.status).toBe(200);
    expect((await res.json()).emailEnviado).toBe(false);
    expect(m.auditoria).toHaveBeenCalled();
  });

  it("falla interna: 500 genérico sin filtrar el error", async () => {
    m.escribir.mockRejectedValue(new Error("secreto-interno"));
    const res = await llamar();
    expect(res.status).toBe(500);
    expect(JSON.stringify(await res.json())).not.toContain("secreto-interno");
    expect(m.auditoria).not.toHaveBeenCalled();
  });
});
