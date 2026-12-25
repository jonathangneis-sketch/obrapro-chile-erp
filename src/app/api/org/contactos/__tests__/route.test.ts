import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

const m = vi.hoisted(() => ({
  token: vi.fn(),
  limite: vi.fn(),
  leer: vi.fn(),
  escribir: vi.fn(),
  auditoria: vi.fn(),
}));

vi.mock("@/lib/firebaseAdmin", () => ({
  adminDb: () => ({
    collection: (col: string) => ({
      doc: (id: string) => ({
        get: () => m.leer(`${col}/${id}`),
        set: (datos: unknown, opts?: unknown) => m.escribir(`${col}/${id}`, datos, opts),
      }),
    }),
  }),
}));
// Sesión REAL (apiSession) con el token decodificado simulado: así se prueban
// de verdad el 401 sin token, el rechazo de portal y el filtro por rol.
vi.mock("@/lib/auth/verificacionRevocada", () => ({ verificarTokenConRevocacion: m.token }));
vi.mock("@/lib/infrastructure/rateLimiter", () => ({
  checkRateLimit: m.limite,
  getClientIp: () => "1.2.3.4",
  RATE_LIMIT_CONFIGS: { AUTH: { maxRequests: 10, windowMs: 60_000 } },
}));
vi.mock("@/lib/services/auditLogService", () => ({ registrarAuditoria: m.auditoria }));

import { PUT } from "../route";

type Datos = Record<string, unknown>;
let docs: Map<string, Datos>;

const llamar = (cuerpo: unknown = { emailRrhh: "rrhh@empresa.cl" }, auth: string | null = "Bearer t") =>
  PUT(
    new NextRequest("http://localhost/api/org/contactos", {
      method: "PUT",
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
  expect(m.escribir).not.toHaveBeenCalled();
  expect(m.auditoria).not.toHaveBeenCalled();
};

beforeEach(() => {
  vi.clearAllMocks();
  vi.spyOn(console, "error").mockImplementation(() => {});
  vi.stubEnv("PORTAL_IMPERSONACION_DEV", "");
  docs = new Map<string, Datos>([
    [
      "organizaciones/org1",
      {
        emailRrhh: "viejo@empresa.cl",
        emailContacto: "contacto@empresa.cl",
        members: { u1: "editor", u2: "editor", u3: "lector", dueno: "owner" },
      },
    ],
  ]);
  m.leer.mockImplementation(async (ruta: string) => {
    const d = docs.get(ruta);
    return { exists: d !== undefined, data: () => d };
  });
  m.token.mockResolvedValue(tokenStaff());
  m.limite.mockResolvedValue({ allowed: true, resetInMs: 30_000 });
  m.escribir.mockResolvedValue(undefined);
  m.auditoria.mockResolvedValue(undefined);
});

afterEach(() => {
  vi.unstubAllEnvs();
});

describe("PUT /api/org/contactos", () => {
  it("límite de solicitudes: 429 antes de verificar la sesión", async () => {
    m.limite.mockResolvedValue({ allowed: false, resetInMs: 30_000 });
    const res = await llamar();
    expect(res.status).toBe(429);
    expect(m.token).not.toHaveBeenCalled();
    expect(m.limite.mock.calls[0][0]).toBe("org-contactos:1.2.3.4");
  });

  it("sin token: 401 y no escribe", async () => {
    const res = await llamar(undefined, null);
    expect(res.status).toBe(401);
    sinEscrituras();
  });

  it("token inválido o revocado: 401", async () => {
    m.token.mockRejectedValue(new Error("revocado"));
    expect((await llamar()).status).toBe(401);
    sinEscrituras();
  });

  it("token del portal: 403", async () => {
    m.token.mockResolvedValue({ uid: "p1", portal: true, portalOrgId: "org1", trabajadorId: "15000000-9" });
    expect((await llamar()).status).toBe(403);
    expect(m.leer).not.toHaveBeenCalled();
    sinEscrituras();
  });

  it.each(["JEFE_TERRENO", "BODEGUERO", "CONTADOR", "GERENTE_PROYECTO", "PRESUPUESTADOR", "ITO", "CLIENTE", "SUBCONTRATISTA", ""])(
    "rol de aplicación %s: 403 aunque sea tenencia editor (el denunciado no puede redirigir las denuncias)",
    async (rol) => {
      m.token.mockResolvedValue(tokenStaff({ rolAplicacion: rol || undefined }));
      const res = await llamar({ emailRrhh: "atacante@ejemplo.cl" });
      expect(res.status).toBe(403);
      expect(m.leer).not.toHaveBeenCalled();
      sinEscrituras();
    },
  );

  it.each([
    ["SUPER_ADMIN", "owner", "dueno"],
    ["ADMIN", "editor", "u1"],
    ["RRHH", "editor", "u2"],
  ])("rol %s puede cambiar los correos", async (rol, role, uid) => {
    m.token.mockResolvedValue(tokenStaff({ rolAplicacion: rol, role, uid }));
    const res = await llamar({ emailRrhh: "nuevo@empresa.cl" });
    expect(res.status).toBe(200);
    expect(m.escribir).toHaveBeenCalledTimes(1);
  });

  it("sin organización en el token: 403", async () => {
    m.token.mockResolvedValue(tokenStaff({ organizationId: undefined }));
    expect((await llamar()).status).toBe(403);
    sinEscrituras();
  });

  it("claim de rol ADMIN pero sin membresía real owner/editor en el documento: 403", async () => {
    m.token.mockResolvedValue(tokenStaff({ uid: "u3" })); // lector en members
    expect((await llamar()).status).toBe(403);
    m.token.mockResolvedValue(tokenStaff({ uid: "fantasma" })); // no está en members
    expect((await llamar()).status).toBe(403);
    sinEscrituras();
  });

  it("organización inexistente: 400", async () => {
    docs.delete("organizaciones/org1");
    expect((await llamar()).status).toBe(400);
    sinEscrituras();
  });

  it("validación del body: JSON inválido, arreglo, sin claves, no texto y correos mal formados → 400 sin escribir", async () => {
    for (const cuerpo of [
      "{no-json",
      "[]",
      "null",
      {},
      { otroCampo: "x@y.cl" },
      { emailRrhh: 123 },
      { emailRrhh: "sin-arroba" },
      { emailRrhh: "a@b" },
      { emailRrhh: "dos espacios@empresa.cl" },
      { emailRrhh: "a@empresa.cl, b@empresa.cl" },
      { emailAdmin: "x@empresa.cl;y@empresa.cl" },
      { emailContacto: `${"a".repeat(250)}@empresa.cl` },
    ]) {
      const res = await llamar(cuerpo);
      expect(res.status, JSON.stringify(cuerpo)).toBe(400);
    }
    sinEscrituras();
  });

  it("un correo inválido junto a uno válido rechaza todo (no hay guardado parcial)", async () => {
    const res = await llamar({ emailRrhh: "ok@empresa.cl", emailAdmin: "malo" });
    expect(res.status).toBe(400);
    sinEscrituras();
  });

  it("guarda solo las tres claves, recortadas, e ignora campos ajenos (members, plan, rut)", async () => {
    const res = await llamar({
      emailRrhh: "  rrhh@empresa.cl  ",
      emailAdmin: "admin@empresa.cl",
      members: { u1: "owner" },
      plan: "enterprise",
      rut: "1-9",
    });
    expect(res.status).toBe(200);
    expect(m.escribir).toHaveBeenCalledTimes(1);
    const [ruta, datos, opts] = m.escribir.mock.calls[0] as [string, Datos, Datos];
    expect(ruta).toBe("organizaciones/org1");
    expect(opts).toEqual({ merge: true });
    expect(Object.keys(datos).sort()).toEqual(["actualizadoEn", "emailAdmin", "emailRrhh"]);
    expect(datos.emailRrhh).toBe("rrhh@empresa.cl");
    expect(datos.emailAdmin).toBe("admin@empresa.cl");
    expect(await res.json()).toEqual({ ok: true, actualizados: ["emailRrhh", "emailAdmin"] });
  });

  it("la organización sale del token, no del body", async () => {
    docs.set("organizaciones/otra", { members: { u1: "owner" } });
    const res = await llamar({ emailRrhh: "x@empresa.cl", organizationId: "otra", orgId: "otra" });
    expect(res.status).toBe(200);
    expect(m.escribir.mock.calls[0][0]).toBe("organizaciones/org1");
  });

  it("registra auditoría con el valor anterior y el nuevo", async () => {
    await llamar({ emailRrhh: "nuevo@empresa.cl" });
    expect(m.auditoria).toHaveBeenCalledTimes(1);
    const e = m.auditoria.mock.calls[0][0] as Datos;
    expect(e).toMatchObject({
      organizationId: "org1",
      entidad: "organizacion",
      entidadId: "org1",
      accion: "contactos_modificados",
      realizadoPor: "u1",
      rolUsuario: "editor",
      valorAnterior: { emailRrhh: "viejo@empresa.cl" },
      valorNuevo: { emailRrhh: "nuevo@empresa.cl" },
      ipCliente: "1.2.3.4",
    });
  });

  it("vaciar un correo (\"\") lo borra; sin cambios reales no escribe ni audita", async () => {
    const res = await llamar({ emailRrhh: "" });
    expect(res.status).toBe(200);
    expect((m.escribir.mock.calls[0][1] as Datos).emailRrhh).toBe("");

    vi.clearAllMocks();
    m.limite.mockResolvedValue({ allowed: true, resetInMs: 30_000 });
    const igual = await llamar({ emailRrhh: "viejo@empresa.cl", emailAdmin: "" });
    expect(igual.status).toBe(200);
    expect(await igual.json()).toEqual({ ok: true, sinCambios: true });
    sinEscrituras();
  });

  it("si Firestore falla: 500 genérico sin filtrar detalles", async () => {
    m.escribir.mockRejectedValue(new Error("detalle interno secreto"));
    const res = await llamar();
    expect(res.status).toBe(500);
    expect(JSON.stringify(await res.json())).not.toContain("secreto");
    expect(m.auditoria).not.toHaveBeenCalled();
  });
});
