import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";
import { crearDbMemoria } from "@/lib/testing/dbMemoria";

const m = vi.hoisted(() => ({
  verificarSesion: vi.fn(),
  checkRateLimit: vi.fn(),
  verificarCupo: vi.fn(),
  sendEmailInvitacion: vi.fn(),
  registrarAuditoria: vi.fn(),
  db: null as ReturnType<typeof crearDbMemoria> | null,
}));

vi.mock("@/lib/auth/apiSession", () => ({
  verificarSesionStaffPorIdToken: m.verificarSesion,
}));
vi.mock("@/lib/firebaseAdmin", () => ({
  adminDb: () => m.db!.db,
  adminAuth: () => ({}),
}));
vi.mock("@/lib/infrastructure/rateLimiter", () => ({
  checkRateLimit: m.checkRateLimit,
  getClientIp: () => "127.0.0.1",
  RATE_LIMIT_CONFIGS: { DEFAULT: {}, AUTH: {} },
}));
vi.mock("@/lib/services/cupoUsuariosService", () => ({
  verificarCupoUsuarios: m.verificarCupo,
}));
vi.mock("@/lib/services/auditLogService", () => ({
  registrarAuditoria: m.registrarAuditoria,
}));
vi.mock("@/lib/services/email/invitacion", () => ({
  sendEmailInvitacion: m.sendEmailInvitacion,
}));

import { GET, POST } from "../route";

function reqGet(token?: string) {
  return new NextRequest("http://localhost/api/org/invitations", {
    method: "GET",
    headers: token ? { Authorization: `Bearer ${token}` } : {},
  });
}

function reqPost(body: string, token?: string) {
  return new NextRequest("http://localhost/api/org/invitations", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body,
  });
}

beforeEach(() => {
  vi.clearAllMocks();
  m.checkRateLimit.mockResolvedValue({ allowed: true, resetInMs: 60_000 });
  m.verificarCupo.mockResolvedValue({ ok: true });
  m.sendEmailInvitacion.mockResolvedValue({ ok: true });
  m.registrarAuditoria.mockResolvedValue(undefined);
  m.verificarSesion.mockResolvedValue({
    ok: true,
    sesion: {
      uid: "u-owner",
      organizationId: "org-1",
      role: "owner",
      rolAplicacion: "SUPER_ADMIN",
    },
  });
  m.db = crearDbMemoria({
    "organizaciones/org-1": {
      nombre: "Constructora Sur",
      members: { "u-owner": "owner", "u-lector": "lector" },
    },
    "invitaciones/inv-1": {
      organizationId: "org-1",
      estado: "pendiente",
      email: "a@org1.cl",
      rol: "editor",
      rolAplicacion: "JEFE_TERRENO",
      token: "secreto-no-exponer",
      expiresAt: "2027-01-01T00:00:00.000Z",
    },
    "invitaciones/inv-ajena": {
      organizationId: "org-otra",
      estado: "pendiente",
      email: "b@otra.cl",
      rol: "editor",
      rolAplicacion: "ADMIN",
      token: "secreto-ajeno",
    },
  });
});

describe("GET /api/org/invitations", () => {
  it("401 sin header Bearer", async () => {
    const res = await GET(reqGet());
    expect(res.status).toBe(401);
  });

  it("401 si verificarSesionStaffPorIdToken rechaza el token", async () => {
    m.verificarSesion.mockResolvedValue({ ok: false, status: 401, error: "Token inválido" });
    const res = await GET(reqGet("tok-malo"));
    expect(res.status).toBe(401);
  });

  it("403 si el usuario no es miembro real en Firestore", async () => {
    m.verificarSesion.mockResolvedValue({
      ok: true,
      sesion: { uid: "u-expulsado", organizationId: "org-1", rolAplicacion: "ADMIN" },
    });
    const res = await GET(reqGet("tok-ok"));
    expect(res.status).toBe(403);
  });

  it("lista solo invitaciones pendientes de la propia org y nunca expone el token", async () => {
    const res = await GET(reqGet("tok-ok"));
    expect(res.status).toBe(200);
    const data = (await res.json()) as { invitaciones: Array<Record<string, unknown>> };
    expect(data.invitaciones).toHaveLength(1);
    expect(data.invitaciones[0].id).toBe("inv-1");
    expect(data.invitaciones[0]).not.toHaveProperty("token");
    expect(data.invitaciones[0].vencida).toBe(false);
  });

  it("marca como vencida la invitación cuya fecha ya pasó", async () => {
    m.db = crearDbMemoria({
      "organizaciones/org-1": { nombre: "Constructora Sur", members: { "u-owner": "owner" } },
      "invitaciones/inv-vieja": {
        organizationId: "org-1",
        estado: "pendiente",
        email: "a@org1.cl",
        rol: "editor",
        rolAplicacion: "JEFE_TERRENO",
        token: "t",
        expiresAt: "2020-01-01T00:00:00.000Z",
      },
    });
    const res = await GET(reqGet("tok-ok"));
    const data = (await res.json()) as { invitaciones: Array<Record<string, unknown>> };
    expect(data.invitaciones[0].vencida).toBe(true);
  });
});

describe("POST /api/org/invitations", () => {
  it("401 sin sesión", async () => {
    const res = await POST(reqPost(JSON.stringify({ rol: "ITO" })));
    expect(res.status).toBe(401);
  });

  it("403 para rol lector sin permiso de gestión de equipo", async () => {
    m.verificarSesion.mockResolvedValue({
      ok: true,
      sesion: { uid: "u-lector", organizationId: "org-1", rolAplicacion: "ITO" },
    });
    const res = await POST(reqPost(JSON.stringify({ rol: "ITO" }), "tok-ok"));
    expect(res.status).toBe(403);
    expect(m.db!.escrituras).toHaveLength(0);
  });

  it("400 con body no JSON", async () => {
    const res = await POST(reqPost("{no-json", "tok-ok"));
    expect(res.status).toBe(400);
    expect(m.db!.escrituras).toHaveLength(0);
  });

  it("400 con rol inválido o email malformado", async () => {
    const r1 = await POST(reqPost(JSON.stringify({ rol: "INVENTADO" }), "tok-ok"));
    expect(r1.status).toBe(400);
    const r2 = await POST(reqPost(JSON.stringify({ rol: "ITO", email: "no-es-correo" }), "tok-ok"));
    expect(r2.status).toBe(400);
  });

  it("400 sin correo: la invitación debe ir atada a un correo (SEC-02) y no se escribe nada", async () => {
    const res = await POST(reqPost(JSON.stringify({ rol: "ITO" }), "tok-ok"));
    expect(res.status).toBe(400);
    expect((await res.json() as { error: string }).error).toMatch(/correo/i);
    expect(m.db!.escrituras).toHaveLength(0);
  });

  it("403 si se alcanzó el cupo de usuarios del plan", async () => {
    m.verificarCupo.mockResolvedValue({ ok: false, mensaje: "Límite alcanzado" });
    const res = await POST(reqPost(JSON.stringify({ rol: "ITO", email: "x@y.cl" }), "tok-ok"));
    expect(res.status).toBe(403);
    const data = (await res.json()) as { code?: string };
    expect(data.code).toBe("PLAN_LIMIT_REACHED");
  });

  it("200 camino feliz: usa organizationId del token (ignora org ajena en el body) y envía correo", async () => {
    const res = await POST(
      reqPost(
        JSON.stringify({
          organizationId: "org-ajena",
          rol: "JEFE_TERRENO",
          email: "  Nuevo@Empresa.CL ",
        }),
        "tok-ok",
      ),
    );
    expect(res.status).toBe(200);
    const data = (await res.json()) as { id: string; rolAplicacion: string; emailSent: boolean };
    expect(data.rolAplicacion).toBe("JEFE_TERRENO");
    expect(data.emailSent).toBe(true);
    const creada = m.db!.escrituras.find((e) => e.ruta.startsWith("invitaciones/"));
    expect(creada?.data?.organizationId).toBe("org-1");
    // SEC-02: se guardan los dos campos, normalizados.
    expect(creada?.data?.email).toBe("nuevo@empresa.cl");
    expect(creada?.data?.emailInvitado).toBe("nuevo@empresa.cl");
    expect(m.registrarAuditoria).toHaveBeenCalledTimes(1);
  });

  it("500 ante fallo interno sin filtrar e.message crudo", async () => {
    m.verificarCupo.mockRejectedValue(new Error("SECRET_FIRESTORE_DETAIL_XYZ"));
    const res = await POST(reqPost(JSON.stringify({ rol: "ITO", email: "x@y.cl" }), "tok-ok"));
    expect(res.status).toBe(500);
    const texto = await res.text();
    expect(texto).not.toContain("SECRET_FIRESTORE_DETAIL_XYZ");
  });
});
