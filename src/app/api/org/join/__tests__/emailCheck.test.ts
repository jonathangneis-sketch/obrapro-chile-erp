/**
 * POST /api/org/join — la invitación queda atada al correo (SEC-02).
 *
 * Historia: el 21-oct-2026 se agregó la comparación con `emailInvitado`, pero
 * `/api/org/invite` guardaba el correo en `email`, así que el control nunca se
 * ejecutaba. Ahora se lee `emailInvitado ?? email`, se exige correo verificado,
 * se rechazan las sesiones anónimas y las invitaciones sin correo, y el canje
 * es una transacción (un token no se puede usar dos veces).
 */
import { describe, expect, it, vi, beforeEach } from "vitest";
import { NextRequest } from "next/server";
import { crearDbMemoria } from "@/lib/testing/dbMemoria";

const m = vi.hoisted(() => ({
  verifyIdToken: vi.fn(),
  setCustomUserClaims: vi.fn(),
  checkRateLimit: vi.fn(),
  registrarSiFalta: vi.fn(),
  getUser: vi.fn(),
  db: null as ReturnType<typeof crearDbMemoria> | null,
}));

vi.mock("@/lib/firebaseAdmin", () => ({
  adminAuth: () => ({
    verifyIdToken: m.verifyIdToken,
    setCustomUserClaims: m.setCustomUserClaims,
    getUser: m.getUser,
  }),
  adminDb: () => m.db!.db,
}));
vi.mock("@/lib/infrastructure/rateLimiter", () => ({
  checkRateLimit: m.checkRateLimit,
  getClientIp: () => "127.0.0.1",
  RATE_LIMIT_CONFIGS: { AUTH: {} },
}));
vi.mock("@/lib/services/auditLogService", () => ({
  registrarAuditoria: vi.fn().mockResolvedValue(undefined),
}));
vi.mock("@/lib/infrastructure/apiError", () => ({
  handleApiError: () =>
    new Response(JSON.stringify({ error: "internal" }), { status: 500 }),
  tooManyRequests: () => new Response("{}", { status: 429 }),
}));
vi.mock("@/lib/services/planService", () => ({
  getActivePlan: vi.fn().mockResolvedValue("pro"),
}));
vi.mock("@/lib/auth/rolesOrg", async (original) => ({
  ...(await original<typeof import("@/lib/auth/rolesOrg")>()),
  normalizarRolesInvitacion: vi
    .fn()
    .mockReturnValue({ rolTenancy: "editor", rolAplicacion: "ITO" }),
}));
vi.mock("@/lib/repositories/RolesMiembrosAdminRepository", () => ({
  setRolAplicacionMiembro: vi.fn().mockResolvedValue(undefined),
  registrarRolAplicacionSiFalta: m.registrarSiFalta,
}));

import { getActivePlan } from "@/lib/services/planService";
import { POST } from "../route";

const FUTURO = new Date(Date.now() + 86_400_000).toISOString();
const PASADO = new Date(Date.now() - 86_400_000).toISOString();

function montar(inv: Record<string, unknown> = {}) {
  m.db = crearDbMemoria({
    "organizaciones/org-1": { nombre: "Constructora", members: { "owner-1": "owner" } },
    "invitaciones/inv-1": {
      estado: "pendiente",
      organizationId: "org-1",
      token: "inv-tok",
      email: "invitado@empresa.com",
      emailInvitado: "invitado@empresa.com",
      expiresAt: FUTURO,
      ...inv,
    },
  });
}

const token = (over: Record<string, unknown> = {}) => ({
  uid: "uid-2",
  email: "invitado@empresa.com",
  email_verified: true,
  firebase: { sign_in_provider: "password" },
  ...over,
});

const post = () =>
  POST(
    new NextRequest("http://localhost/api/org/join", {
      method: "POST",
      body: JSON.stringify({ idToken: "tok", token: "inv-tok" }),
      headers: { "Content-Type": "application/json" },
    }),
  );

const estadoInv = async () =>
  (await m.db!.db.doc("invitaciones/inv-1").get()).data()?.estado;

beforeEach(() => {
  vi.clearAllMocks();
  m.checkRateLimit.mockResolvedValue({ allowed: true, resetInMs: 0 });
  m.setCustomUserClaims.mockResolvedValue(undefined);
  m.getUser.mockResolvedValue({});
  m.verifyIdToken.mockResolvedValue(token());
  montar();
});

describe("POST /api/org/join — invitación atada al correo (SEC-02)", () => {
  it("el correo coincide: se une, la invitación queda aceptada y se asignan los claims", async () => {
    const res = await post();
    expect(res.status).toBe(200);
    expect(await estadoInv()).toBe("aceptada");
    const org = (await m.db!.db.doc("organizaciones/org-1").get()).data();
    expect((org?.members as Record<string, string>)["uid-2"]).toBe("editor");
    expect(m.setCustomUserClaims).toHaveBeenCalledTimes(1);
  });

  it("si la empresa bajó de plan y ya no tiene cupo, no entra y la invitación sigue pendiente", async () => {
    vi.mocked(getActivePlan).mockResolvedValueOnce("free");
    const res = await post();
    expect(res.status).toBe(403);
    expect((await res.json()).error).toContain("usuarios de su plan");
    expect(await estadoInv()).toBe("pendiente");
  });

  it("compara sin importar mayúsculas ni espacios", async () => {
    m.verifyIdToken.mockResolvedValue(token({ email: "INVITADO@Empresa.com " }));
    montar({ emailInvitado: " Invitado@empresa.com", email: " Invitado@empresa.com" });
    expect((await post()).status).toBe(200);
  });

  it("quien invitó ya no está en la empresa: 403 y la invitación queda cancelada", async () => {
    montar({ creadoPor: "admin-expulsado" });
    const res = await post();
    expect(res.status).toBe(403);
    expect((await res.json()).error).toMatch(/ya no administra/i);
    expect(await estadoInv()).toBe("cancelada");
    const org = (await m.db!.db.doc("organizaciones/org-1").get()).data();
    expect((org?.members as Record<string, string>)["uid-2"]).toBeUndefined();
    expect(m.setCustomUserClaims).not.toHaveBeenCalled();
  });

  it("quien invitó sigue como dueño: se une", async () => {
    montar({ creadoPor: "owner-1" });
    expect((await post()).status).toBe(200);
    expect(await estadoInv()).toBe("aceptada");
  });

  it("el correo NO coincide: 403 y la invitación sigue pendiente", async () => {
    m.verifyIdToken.mockResolvedValue(token({ email: "otro@empresa.com" }));
    const res = await post();
    expect(res.status).toBe(403);
    expect((await res.json()).error).toMatch(/enviada a otra dirección/i);
    expect(await estadoInv()).toBe("pendiente");
    expect(m.setCustomUserClaims).not.toHaveBeenCalled();
  });

  it("el correo coincide pero NO está verificado: 403", async () => {
    m.verifyIdToken.mockResolvedValue(
      token({ email_verified: false, firebase: { sign_in_provider: "google.com" } }),
    );
    expect((await post()).status).toBe(403);
    expect(await estadoInv()).toBe("pendiente");
  });

  it("el token no trae correo: 403", async () => {
    m.verifyIdToken.mockResolvedValue(token({ email: undefined }));
    expect((await post()).status).toBe(403);
  });

  it("invitación vieja que solo tiene `email` (sin `emailInvitado`) también se valida", async () => {
    montar({ emailInvitado: undefined });
    m.verifyIdToken.mockResolvedValue(token({ email: "otro@empresa.com" }));
    expect((await post()).status).toBe(403);
    m.verifyIdToken.mockResolvedValue(token());
    expect((await post()).status).toBe(200);
  });

  it("invitación SIN correo (antigua o de enlace genérico): se rechaza con mensaje claro", async () => {
    montar({ email: "", emailInvitado: undefined });
    const res = await post();
    expect(res.status).toBe(403);
    expect((await res.json()).error).toMatch(/no está asociada a un correo/i);
    expect(await estadoInv()).toBe("pendiente");
    expect(m.setCustomUserClaims).not.toHaveBeenCalled();
  });

  it("sesión ANÓNIMA: 403 aunque tenga el enlace", async () => {
    m.verifyIdToken.mockResolvedValue({
      uid: "anon-1",
      firebase: { sign_in_provider: "anonymous" },
    });
    const res = await post();
    expect(res.status).toBe(403);
    expect(await estadoInv()).toBe("pendiente");
    expect(m.setCustomUserClaims).not.toHaveBeenCalled();
  });

  it("invitación expirada: 410 y queda marcada como expirada", async () => {
    montar({ expiresAt: PASADO });
    expect((await post()).status).toBe(410);
    expect(await estadoInv()).toBe("expirada");
  });

  it("invitación ya usada: 409", async () => {
    montar({ estado: "aceptada" });
    expect((await post()).status).toBe(409);
    expect(m.setCustomUserClaims).not.toHaveBeenCalled();
  });

  it("carrera: si otro canje la consume entre la lectura y la escritura, la transacción rechaza con 409", async () => {
    // Simula la segunda solicitud: la invitación pasa a "aceptada" justo antes
    // de la transacción (después de la lectura inicial de la ruta).
    const db = m.db!.db;
    const original = db.runTransaction.bind(db);
    db.runTransaction = (async (fn: (tx: unknown) => Promise<unknown>) => {
      await db.doc("invitaciones/inv-1").update({ estado: "aceptada" });
      return original(fn);
    }) as typeof db.runTransaction;
    const res = await post();
    expect(res.status).toBe(409);
    expect(m.setCustomUserClaims).not.toHaveBeenCalled();
    const org = (await db.doc("organizaciones/org-1").get()).data();
    expect((org?.members as Record<string, string>)["uid-2"]).toBeUndefined();
  });

  it("cuenta del portal: 403", async () => {
    m.verifyIdToken.mockResolvedValue(token({ portal: true }));
    expect((await post()).status).toBe(403);
  });
});

describe("POST /api/org/join con otra empresa previa", () => {
  it("registra el rol que tenía en la empresa actual antes de pasar a la nueva", async () => {
    m.db!.docs.set("organizaciones/org-previa", { members: { "uid-2": "editor" } });
    m.getUser.mockResolvedValue({ customClaims: { organizationId: "org-previa", rolAplicacion: "CONTADOR" } });
    const res = await post();
    expect(res.status).toBe(200);
    expect(m.registrarSiFalta).toHaveBeenCalledWith("org-previa", "uid-2", "CONTADOR");
  });
});
