import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";
import { crearDbMemoria } from "@/lib/testing/dbMemoria";

const m = vi.hoisted(() => ({
  verifyIdToken: vi.fn(),
  checkRateLimit: vi.fn(),
  registrarAuditoria: vi.fn(),
  db: null as ReturnType<typeof crearDbMemoria> | null,
}));

vi.mock("@/lib/firebaseAdmin", () => ({
  adminAuth: () => ({ verifyIdToken: m.verifyIdToken }),
  adminDb: () => m.db!.db,
}));
vi.mock("@/lib/infrastructure/rateLimiter", () => ({
  checkRateLimit: m.checkRateLimit,
  getClientIp: () => "127.0.0.1",
  RATE_LIMIT_CONFIGS: { AUTH: {} },
}));
vi.mock("@/lib/services/auditLogService", () => ({
  registrarAuditoria: m.registrarAuditoria,
}));

import { POST } from "../route";

const ID_TOKEN = "token-valido-1234567890";
const INV_ID = "invitacion-valida-123";
const INV_AJENA = "invitacion-ajena-456";

function llamar(rawBody: string) {
  return POST(
    new NextRequest("http://localhost/api/org/invitations/revoke", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: rawBody,
    }),
  );
}

beforeEach(() => {
  vi.clearAllMocks();
  m.checkRateLimit.mockResolvedValue({ allowed: true, resetInMs: 60_000 });
  m.registrarAuditoria.mockResolvedValue(undefined);
  m.verifyIdToken.mockResolvedValue({
    uid: "u-owner",
    organizationId: "org-1",
    rolAplicacion: "SUPER_ADMIN",
    email_verified: true,
  });
  m.db = crearDbMemoria({
    "organizaciones/org-1": {
      members: { "u-owner": "owner", "u-lector": "lector" },
    },
    [`invitaciones/${INV_ID}`]: {
      organizationId: "org-1",
      estado: "pendiente",
    },
    [`invitaciones/${INV_AJENA}`]: {
      organizationId: "org-otra",
      estado: "pendiente",
    },
    "invitaciones/invitacion-aceptada-789": {
      organizationId: "org-1",
      estado: "aceptada",
    },
  });
});

describe("POST /api/org/invitations/revoke", () => {
  it("400 con body no JSON o faltan parámetros", async () => {
    expect((await llamar("{mal")).status).toBe(400);
    expect((await llamar(JSON.stringify({ invId: INV_ID }))).status).toBe(400);
    expect((await llamar(JSON.stringify({ idToken: ID_TOKEN }))).status).toBe(400);
  });

  it("401 si verifyIdToken falla", async () => {
    m.verifyIdToken.mockRejectedValue(new Error("auth/id-token-expired"));
    const res = await llamar(JSON.stringify({ idToken: ID_TOKEN, invId: INV_ID }));
    expect(res.status).toBe(401);
  });

  it("403 para cuenta de portal o rol lector sin permiso", async () => {
    m.verifyIdToken.mockResolvedValueOnce({
      uid: "u-portal",
      portal: true,
      organizationId: "org-1",
    });
    expect((await llamar(JSON.stringify({ idToken: ID_TOKEN, invId: INV_ID }))).status).toBe(403);

    m.verifyIdToken.mockResolvedValueOnce({
      uid: "u-lector",
      organizationId: "org-1",
      rolAplicacion: "ITO",
      email_verified: true,
    });
    expect((await llamar(JSON.stringify({ idToken: ID_TOKEN, invId: INV_ID }))).status).toBe(403);
    expect(m.db!.escrituras).toHaveLength(0);
  });

  it("403 IDOR: no revoca una invitación de otra organización ni toca Firestore", async () => {
    const res = await llamar(JSON.stringify({ idToken: ID_TOKEN, invId: INV_AJENA }));
    expect(res.status).toBe(403);
    expect(m.db!.escrituras).toHaveLength(0);
    expect(m.db!.docs.get(`invitaciones/${INV_AJENA}`)?.estado).toBe("pendiente");
  });

  it("409 si la invitación ya fue aceptada", async () => {
    const res = await llamar(
      JSON.stringify({ idToken: ID_TOKEN, invId: "invitacion-aceptada-789" }),
    );
    expect(res.status).toBe(409);
    expect(m.db!.escrituras).toHaveLength(0);
  });

  it("200 camino feliz: marca como cancelada y registra auditoría", async () => {
    const res = await llamar(JSON.stringify({ idToken: ID_TOKEN, invId: INV_ID }));
    expect(res.status).toBe(200);
    expect(m.db!.docs.get(`invitaciones/${INV_ID}`)?.estado).toBe("cancelada");
    expect(m.registrarAuditoria).toHaveBeenCalledTimes(1);
  });
});
