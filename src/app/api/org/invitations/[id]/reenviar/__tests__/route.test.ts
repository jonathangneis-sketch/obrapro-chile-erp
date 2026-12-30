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

import { POST } from "../route";

const SEMANA_MS = 7 * 24 * 60 * 60 * 1000;

function req(id: string, body: string, token: string | null = "tok-ok") {
  return new NextRequest(`http://localhost/api/org/invitations/${id}/reenviar`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body,
  });
}

function llamar(id: string, accion: unknown, token: string | null = "tok-ok") {
  return POST(req(id, JSON.stringify({ accion }), token), {
    params: Promise.resolve({ id }),
  });
}

const invBase = {
  organizationId: "org-1",
  organizacionNombre: "Constructora Sur",
  estado: "pendiente",
  email: "a@org1.cl",
  emailInvitado: "a@org1.cl",
  rol: "editor",
  rolAplicacion: "JEFE_TERRENO",
  token: "tok-secreto-123",
};

beforeEach(() => {
  vi.clearAllMocks();
  m.checkRateLimit.mockResolvedValue({ allowed: true, resetInMs: 60_000 });
  m.verificarCupo.mockResolvedValue({ ok: true });
  m.sendEmailInvitacion.mockResolvedValue({ ok: true });
  m.registrarAuditoria.mockResolvedValue(undefined);
  m.verificarSesion.mockResolvedValue({
    ok: true,
    sesion: { uid: "u-owner", organizationId: "org-1", role: "owner", rolAplicacion: "SUPER_ADMIN" },
  });
  m.db = crearDbMemoria({
    "organizaciones/org-1": {
      nombre: "Constructora Sur",
      members: { "u-owner": "owner", "u-admin": "editor", "u-lector": "lector" },
    },
    "invitaciones/inv-1": { ...invBase, expiresAt: "2099-01-01T00:00:00.000Z" },
    "invitaciones/inv-vencida": { ...invBase, expiresAt: "2020-01-01T00:00:00.000Z" },
    "invitaciones/inv-sin-correo": { ...invBase, email: "", emailInvitado: "", expiresAt: "2099-01-01T00:00:00.000Z" },
    "invitaciones/inv-aceptada": { ...invBase, estado: "aceptada", aceptadaEn: "2026-12-01T00:00:00.000Z" },
    "invitaciones/inv-cancelada": { ...invBase, estado: "cancelada", canceladaEn: "2026-12-01T00:00:00.000Z" },
    "invitaciones/inv-owner": { ...invBase, rol: "owner", rolAplicacion: "SUPER_ADMIN", expiresAt: "2099-01-01T00:00:00.000Z" },
    "invitaciones/inv-ajena": { ...invBase, organizationId: "org-otra", token: "tok-ajeno" },
  });
});

describe("POST /api/org/invitations/[id]/reenviar — autenticación y autorización", () => {
  it("401 sin header Bearer y no escribe nada", async () => {
    const res = await llamar("inv-1", "enlace", null);
    expect(res.status).toBe(401);
    expect(m.db!.escrituras).toHaveLength(0);
  });

  it("propaga el rechazo de la sesión (p. ej. correo no verificado → 403)", async () => {
    m.verificarSesion.mockResolvedValue({ ok: false, status: 403, error: "Verifica tu correo" });
    const res = await llamar("inv-1", "enlace");
    expect(res.status).toBe(403);
    expect(m.db!.escrituras).toHaveLength(0);
  });

  it("429 cuando se supera el límite de solicitudes", async () => {
    m.checkRateLimit.mockResolvedValue({ allowed: false, resetInMs: 30_000 });
    const res = await llamar("inv-1", "enlace");
    expect(res.status).toBe(429);
  });

  it("403 si quien llama no es miembro real de la organización", async () => {
    m.verificarSesion.mockResolvedValue({
      ok: true,
      sesion: { uid: "u-expulsado", organizationId: "org-1", rolAplicacion: "ADMIN" },
    });
    const res = await llamar("inv-1", "enlace");
    expect(res.status).toBe(403);
    expect(m.db!.escrituras).toHaveLength(0);
  });

  it("403 para un rol sin gestión de equipo (lector/ITO)", async () => {
    m.verificarSesion.mockResolvedValue({
      ok: true,
      sesion: { uid: "u-lector", organizationId: "org-1", rolAplicacion: "ITO" },
    });
    const res = await llamar("inv-1", "enlace");
    expect(res.status).toBe(403);
    expect(m.db!.escrituras).toHaveLength(0);
  });

  it("invitación de otra organización → 404, sin escribir ni devolver su enlace", async () => {
    const res = await llamar("inv-ajena", "enlace");
    expect(res.status).toBe(404);
    expect(await res.text()).not.toContain("tok-ajeno");
    expect(m.db!.escrituras).toHaveLength(0);
    expect(m.registrarAuditoria).not.toHaveBeenCalled();
  });

  it("invitación inexistente → 404", async () => {
    const res = await llamar("no-existe", "enlace");
    expect(res.status).toBe(404);
  });

  it("un administrador que no es owner no puede renovar una invitación de owner/SUPER_ADMIN", async () => {
    m.verificarSesion.mockResolvedValue({
      ok: true,
      sesion: { uid: "u-admin", organizationId: "org-1", rolAplicacion: "ADMIN" },
    });
    const res = await llamar("inv-owner", "enlace");
    expect(res.status).toBe(403);
    expect(m.db!.escrituras).toHaveLength(0);
  });
});

describe("POST /api/org/invitations/[id]/reenviar — validación", () => {
  it("400 con body no JSON", async () => {
    const res = await POST(req("inv-1", "{no-json"), { params: Promise.resolve({ id: "inv-1" }) });
    expect(res.status).toBe(400);
    expect(m.db!.escrituras).toHaveLength(0);
  });

  it("400 con acción desconocida", async () => {
    const res = await llamar("inv-1", "borrar");
    expect(res.status).toBe(400);
    expect(m.db!.escrituras).toHaveLength(0);
  });

  it("400 con id con caracteres no válidos", async () => {
    const res = await llamar("inv/../x", "enlace");
    expect(res.status).toBe(400);
  });

  it.each(["inv-aceptada", "inv-cancelada"])("409 si la invitación no está pendiente (%s)", async (id) => {
    const res = await llamar(id, "enlace");
    expect(res.status).toBe(409);
    expect(m.db!.escrituras).toHaveLength(0);
    expect(m.sendEmailInvitacion).not.toHaveBeenCalled();
  });

  it("reenviar una invitación sin correo → 400 con mensaje claro, sin renovar ni enviar", async () => {
    const res = await llamar("inv-sin-correo", "reenviar");
    expect(res.status).toBe(400);
    const data = (await res.json()) as { error: string };
    expect(data.error).toMatch(/no tiene correo/i);
    expect(m.sendEmailInvitacion).not.toHaveBeenCalled();
    expect(m.db!.escrituras).toHaveLength(0);
  });

  it("enlace de una invitación sin correo → 400 (ese enlace ya no se puede canjear)", async () => {
    const res = await llamar("inv-sin-correo", "enlace");
    expect(res.status).toBe(400);
    expect(await res.text()).not.toContain("tok-secreto-123");
    expect(m.db!.escrituras).toHaveLength(0);
  });
});

describe("POST /api/org/invitations/[id]/reenviar — acciones", () => {
  it("enlace: renueva la vigencia 7 días y devuelve el enlace armado con el token guardado", async () => {
    const antes = Date.now();
    const res = await llamar("inv-1", "enlace");
    expect(res.status).toBe(200);
    const data = (await res.json()) as { inviteUrl: string; expiresAt: string; renovada: boolean };
    expect(data.inviteUrl).toMatch(/\/unirse\?token=tok-secreto-123$/);
    expect(data.renovada).toBe(true);
    const ms = new Date(data.expiresAt).getTime();
    expect(ms).toBeGreaterThanOrEqual(antes + SEMANA_MS - 1000);
    expect(ms).toBeLessThanOrEqual(Date.now() + SEMANA_MS + 1000);

    const actualizada = m.db!.escrituras.find((e) => e.ruta === "invitaciones/inv-1");
    expect(actualizada?.op).toBe("update");
    expect(actualizada?.data?.expiresAt).toBe(data.expiresAt);
    expect(actualizada?.data?.renovadaPor).toBe("u-owner");
    // No cambia el estado, el token ni el destinatario.
    expect(actualizada?.data).not.toHaveProperty("token");
    expect(actualizada?.data).not.toHaveProperty("estado");
    expect(m.sendEmailInvitacion).not.toHaveBeenCalled();
    expect(m.registrarAuditoria).toHaveBeenCalledWith(
      expect.objectContaining({ entidad: "invitacion", entidadId: "inv-1", accion: "enlace_copiado", realizadoPor: "u-owner" }),
    );
  });

  it("enlace sobre una invitación vencida: la renueva y revisa el cupo del plan", async () => {
    const res = await llamar("inv-vencida", "enlace");
    expect(res.status).toBe(200);
    expect(m.verificarCupo).toHaveBeenCalledWith("org-1", expect.any(Object), "editor");
    const data = (await res.json()) as { expiresAt: string };
    expect(new Date(data.expiresAt).getTime()).toBeGreaterThan(Date.now());
  });

  it("vencida y sin cupo en el plan → 403 PLAN_LIMIT_REACHED, sin renovar", async () => {
    m.verificarCupo.mockResolvedValue({ ok: false, mensaje: "Límite alcanzado" });
    const res = await llamar("inv-vencida", "enlace");
    expect(res.status).toBe(403);
    expect(((await res.json()) as { code?: string }).code).toBe("PLAN_LIMIT_REACHED");
    expect(m.db!.escrituras).toHaveLength(0);
  });

  it("una invitación vigente no vuelve a contar el cupo", async () => {
    await llamar("inv-1", "enlace");
    expect(m.verificarCupo).not.toHaveBeenCalled();
  });

  it("reenviar: llama al correo de invitación con el enlace y la nueva vigencia, sin devolver el enlace", async () => {
    const res = await llamar("inv-1", "reenviar");
    expect(res.status).toBe(200);
    const data = (await res.json()) as Record<string, unknown>;
    expect(data.emailEnviado).toBe(true);
    expect(data).not.toHaveProperty("inviteUrl");
    expect(JSON.stringify(data)).not.toContain("tok-secreto-123");

    expect(m.sendEmailInvitacion).toHaveBeenCalledTimes(1);
    const arg = m.sendEmailInvitacion.mock.calls[0][0] as {
      destinatario: string;
      organizacionNombre: string;
      link: string;
      expiresAt: string;
    };
    expect(arg.destinatario).toBe("a@org1.cl");
    expect(arg.organizacionNombre).toBe("Constructora Sur");
    expect(arg.link).toMatch(/\/unirse\?token=tok-secreto-123$/);
    expect(arg.expiresAt).toBe(data.expiresAt);
    expect(m.registrarAuditoria).toHaveBeenCalledWith(
      expect.objectContaining({ entidadId: "inv-1", accion: "reenviada" }),
    );
  });

  it("reenviar con falla del proveedor de correo: 200 con emailEnviado=false (la pantalla ofrece copiar el enlace)", async () => {
    m.sendEmailInvitacion.mockResolvedValue({ ok: false, error: "detalle interno" });
    const res = await llamar("inv-1", "reenviar");
    expect(res.status).toBe(200);
    const texto = await res.text();
    expect(JSON.parse(texto).emailEnviado).toBe(false);
    expect(texto).not.toContain("detalle interno");
  });

  it("el owner sí puede renovar una invitación de owner", async () => {
    const res = await llamar("inv-owner", "enlace");
    expect(res.status).toBe(200);
  });

  it("500 ante fallo interno sin filtrar e.message crudo", async () => {
    m.registrarAuditoria.mockRejectedValue(new Error("SECRET_FIRESTORE_DETAIL_XYZ"));
    const res = await llamar("inv-1", "enlace");
    expect(res.status).toBe(500);
    expect(await res.text()).not.toContain("SECRET_FIRESTORE_DETAIL_XYZ");
  });
});
