import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";
import { crearDbMemoria } from "@/lib/testing/dbMemoria";

const m = vi.hoisted(() => ({
  verificarSesion: vi.fn(),
  checkRateLimitAsync: vi.fn(),
  revokeRefreshTokens: vi.fn(),
  setCustomUserClaims: vi.fn(),
  getUser: vi.fn(),
  deleteRolMiembro: vi.fn(),
  registrarAuditoria: vi.fn(),
  db: null as ReturnType<typeof crearDbMemoria> | null,
}));

vi.mock("@/lib/auth/apiSession", () => ({
  verificarSesionStaffPorIdToken: m.verificarSesion,
}));
vi.mock("@/lib/firebaseAdmin", () => ({
  adminDb: () => m.db!.db,
  adminAuth: () => ({
    revokeRefreshTokens: m.revokeRefreshTokens,
    setCustomUserClaims: m.setCustomUserClaims,
    getUser: m.getUser,
  }),
}));
vi.mock("@/lib/security/rateLimit", () => ({
  checkRateLimitAsync: m.checkRateLimitAsync,
  rateLimitHeaders: () => ({}),
  API_RATE_LIMIT: {},
}));
vi.mock("@/lib/repositories/RolesMiembrosAdminRepository", () => ({
  deleteRolAplicacionMiembro: m.deleteRolMiembro,
}));
vi.mock("@/lib/services/auditLogService", () => ({
  registrarAuditoria: m.registrarAuditoria,
}));

import { POST } from "../route";

function llamar(rawBody: string, token = "tok-ok") {
  return POST(
    new NextRequest("http://localhost/api/org/remove", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: rawBody,
    }),
  );
}

beforeEach(() => {
  vi.clearAllMocks();
  m.checkRateLimitAsync.mockResolvedValue({ allowed: true, resetInMs: 60_000 });
  m.revokeRefreshTokens.mockResolvedValue(undefined);
  m.setCustomUserClaims.mockResolvedValue(undefined);
  m.getUser.mockResolvedValue({ customClaims: { organizationId: "org-1" } });
  m.deleteRolMiembro.mockResolvedValue(undefined);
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
      members: { "u-owner": "owner", "u-admin": "editor", "u-miembro": "editor" },
    },
    "organizaciones/org-otra": {
      members: { "u-ajeno": "editor" },
    },
    "usuarios/u-miembro": { organizationId: "org-1", rolAplicacion: "JEFE_TERRENO" },
    "users/u-miembro": { organizationId: "org-1", rolAplicacion: "JEFE_TERRENO" },
  });
});

describe("POST /api/org/remove", () => {
  it("401 si la sesión no es válida", async () => {
    m.verificarSesion.mockResolvedValue({ ok: false, status: 401, error: "No autorizado" });
    expect((await llamar(JSON.stringify({ targetUid: "u-miembro" }), "")).status).toBe(401);
  });

  it("403 si el rol no puede remover miembros (lector o editor no admin)", async () => {
    m.verificarSesion.mockResolvedValue({
      ok: true,
      sesion: { uid: "u-miembro", organizationId: "org-1", role: "editor", rolAplicacion: "ITO" },
    });
    const res = await llamar(JSON.stringify({ targetUid: "u-admin" }));
    expect(res.status).toBe(403);
    expect(m.db!.escrituras).toHaveLength(0);
  });

  it("403 si el actor ya fue expulsado en Firestore aunque conserve un token vigente", async () => {
    m.verificarSesion.mockResolvedValue({
      ok: true,
      sesion: { uid: "u-fantasma", organizationId: "org-1", role: "owner", rolAplicacion: "SUPER_ADMIN" },
    });
    const res = await llamar(JSON.stringify({ targetUid: "u-miembro" }));
    expect(res.status).toBe(403);
    expect(m.revokeRefreshTokens).not.toHaveBeenCalled();
  });

  it("403 si un ADMIN (editor) intenta expulsar a un owner", async () => {
    m.verificarSesion.mockResolvedValue({
      ok: true,
      sesion: { uid: "u-admin", organizationId: "org-1", role: "editor", rolAplicacion: "ADMIN" },
    });
    const res = await llamar(JSON.stringify({ targetUid: "u-owner" }));
    expect(res.status).toBe(403);
    expect(m.revokeRefreshTokens).not.toHaveBeenCalled();
  });

  it("400 con body no JSON, auto-remoción o usuario de otra organización", async () => {
    m.getUser.mockResolvedValue({ customClaims: { organizationId: "org-otra" } });
    expect((await llamar("{mal")).status).toBe(400);
    expect((await llamar(JSON.stringify({ targetUid: "u-owner" }))).status).toBe(400);
    expect((await llamar(JSON.stringify({ targetUid: "u-ajeno" }))).status).toBe(400);
    expect(m.db!.docs.get("organizaciones/org-otra")?.members).toEqual({ "u-ajeno": "editor" });
  });

  it("200 camino feliz: remueve de members, limpia usuarios y users, borra rol y revoca tokens", async () => {
    const res = await llamar(JSON.stringify({ targetUid: "u-miembro" }));
    expect(res.status).toBe(200);
    const members = m.db!.docs.get("organizaciones/org-1")?.members as Record<string, string>;
    expect(members["u-miembro"]).toBeUndefined();
    expect(m.db!.docs.get("usuarios/u-miembro")?.organizationId).toBeUndefined();
    expect(m.db!.docs.get("users/u-miembro")?.organizationId).toBeUndefined();
    expect(m.deleteRolMiembro).toHaveBeenCalledWith("org-1", "u-miembro");
    expect(m.revokeRefreshTokens).toHaveBeenCalledWith("u-miembro");
    expect(m.setCustomUserClaims).toHaveBeenCalledWith("u-miembro", null);
    expect(m.registrarAuditoria).toHaveBeenCalledTimes(1);
  });

  it("si está trabajando en otra empresa: sale de esta y conserva la otra", async () => {
    m.db!.docs.set("usuarios/u-miembro", { organizationId: "org-otra", rolAplicacion: "ITO" });
    m.getUser.mockResolvedValue({ customClaims: { organizationId: "org-otra" } });
    const res = await llamar(JSON.stringify({ targetUid: "u-miembro" }));
    expect(res.status).toBe(200);
    const members = m.db!.docs.get("organizaciones/org-1")?.members as Record<string, string>;
    expect(members["u-miembro"]).toBeUndefined();
    expect(m.db!.docs.get("usuarios/u-miembro")).toMatchObject({ organizationId: "org-otra", rolAplicacion: "ITO" });
    expect(m.setCustomUserClaims).not.toHaveBeenCalled();
    expect(m.deleteRolMiembro).toHaveBeenCalledWith("org-1", "u-miembro");
    expect(m.revokeRefreshTokens).toHaveBeenCalledWith("u-miembro");
  });

  it("si el token aún es de esta empresa o no se puede comprobar: cierre completo", async () => {
    m.db!.docs.set("usuarios/u-miembro", { organizationId: "org-otra" });
    await llamar(JSON.stringify({ targetUid: "u-miembro" }));
    expect(m.setCustomUserClaims).toHaveBeenCalledWith("u-miembro", null);

    m.setCustomUserClaims.mockClear();
    m.db!.docs.set("organizaciones/org-1", { members: { "u-owner": "owner", "u-miembro": "editor" } });
    m.getUser.mockRejectedValue(new Error("auth caído"));
    await llamar(JSON.stringify({ targetUid: "u-miembro" }));
    expect(m.setCustomUserClaims).toHaveBeenCalledWith("u-miembro", null);
  });

  // ene-2027 (auditoría P0): el borrado de claims ya no se descarta en silencio.
  it("si no se pueden borrar los claims: reintenta una vez y responde 500", async () => {
    m.setCustomUserClaims.mockRejectedValue(new Error("auth caído"));
    const res = await llamar(JSON.stringify({ targetUid: "u-miembro" }));
    expect(res.status).toBe(500);
    expect(m.setCustomUserClaims).toHaveBeenCalledTimes(2);
  });

  it("al reintentar una expulsión a medias, termina de cerrar el acceso", async () => {
    m.db!.docs.set("organizaciones/org-1", { members: { "u-owner": "owner" } });
    m.getUser.mockResolvedValue({ customClaims: { organizationId: "org-1" } });
    const res = await llamar(JSON.stringify({ targetUid: "u-miembro" }));
    expect(res.status).toBe(200);
    expect(m.revokeRefreshTokens).toHaveBeenCalledWith("u-miembro");
    expect(m.setCustomUserClaims).toHaveBeenCalledWith("u-miembro", null);
  });
});
