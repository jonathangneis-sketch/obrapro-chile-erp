/**
 * Tests unitarios para la verificación de email en POST /api/org/join.
 *
 * Cubre el defecto corregido 2026-10-21: antes cualquier usuario autenticado
 * podía canjear el token de invitación de otra persona. Ahora se compara
 * `inv.emailInvitado` con el email del idToken.
 */
import { describe, expect, it, vi, beforeEach } from "vitest";
import { NextRequest } from "next/server";

// ── Mocks ────────────────────────────────────────────────────────────────────

const mockVerifyIdToken = vi.fn();
const mockCollection = vi.fn();
const mockCheckRateLimit = vi.fn();
const mockSetCustomUserClaims = vi.fn();

vi.mock("@/lib/firebaseAdmin", () => ({
  adminAuth: () => ({
    verifyIdToken: mockVerifyIdToken,
    setCustomUserClaims: mockSetCustomUserClaims,
  }),
  adminDb: () => ({
    collection: mockCollection,
    batch: () => ({
      update: vi.fn(),
      set: vi.fn(),
      commit: vi.fn().mockResolvedValue(undefined),
    }),
  }),
}));

vi.mock("@/lib/infrastructure/rateLimiter", () => ({
  checkRateLimit: mockCheckRateLimit,
  getClientIp: () => "127.0.0.1",
  RATE_LIMIT_CONFIGS: { AUTH: {} },
}));

vi.mock("@/lib/services/auditLogService", () => ({
  registrarAuditoria: vi.fn().mockResolvedValue(undefined),
}));

vi.mock("@/lib/infrastructure/apiError", () => ({
  handleApiError: () =>
    new Response(JSON.stringify({ error: "internal" }), { status: 500 }),
  tooManyRequests: (s: number) =>
    new Response(JSON.stringify({ error: "too many" }), {
      status: 429,
      headers: { "Retry-After": String(s) },
    }),
}));

vi.mock("@/lib/services/planService", () => ({
  getActivePlan: vi.fn().mockResolvedValue("starter"),
}));

vi.mock("@/lib/auth/rolesOrg", () => ({
  normalizarRolesInvitacion: vi
    .fn()
    .mockReturnValue({ rolTenancy: "editor", rolAplicacion: "ITO" }),
}));

vi.mock("@/lib/repositories/RolesMiembrosAdminRepository", () => ({
  setRolAplicacionMiembro: vi.fn().mockResolvedValue(undefined),
}));

// ── Helpers ──────────────────────────────────────────────────────────────────

function makeInvQuery(overrides: Record<string, unknown> = {}) {
  const data = {
    estado: "pendiente",
    organizationId: "org-1",
    emailInvitado: "invitado@empresa.com",
    ...overrides,
  };
  return {
    docs: [
      {
        id: "inv-1",
        data: () => data,
        ref: { update: vi.fn().mockResolvedValue(undefined) },
      },
    ],
    empty: false,
  };
}

function setupMocks(invData?: Record<string, unknown>) {
  const invQuery = makeInvQuery(invData);
  const orgSnap = {
    exists: true,
    data: () => ({ members: {} }),
    ref: {
      update: vi.fn().mockResolvedValue(undefined),
      get: vi.fn(),
    },
  };

  mockCollection.mockImplementation((col: string) => {
    if (col === "invitaciones") {
      return {
        where: vi.fn().mockReturnThis(),
        limit: vi.fn().mockReturnThis(),
        get: vi.fn().mockResolvedValue(invQuery),
      };
    }
    if (col === "organizaciones") {
      return {
        doc: vi.fn().mockReturnValue({
          get: vi.fn().mockResolvedValue(orgSnap),
          update: vi.fn().mockResolvedValue(undefined),
        }),
      };
    }
    return {
      doc: vi.fn().mockReturnValue({
        set: vi.fn().mockResolvedValue(undefined),
        update: vi.fn().mockResolvedValue(undefined),
      }),
    };
  });
}

function makeRequest(body: Record<string, unknown>) {
  return new NextRequest("http://localhost/api/org/join", {
    method: "POST",
    body: JSON.stringify(body),
    headers: { "Content-Type": "application/json" },
  });
}

// ── Tests ─────────────────────────────────────────────────────────────────────

describe("POST /api/org/join — verificación de email (fix 2026-10-21)", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockCheckRateLimit.mockResolvedValue({ allowed: true, resetInMs: 0 });
    mockSetCustomUserClaims.mockResolvedValue(undefined);
    /**
     * Parte C (2026-10-21): /api/org/join ahora exige correo verificado en el
     * servidor. Estas pruebas son de la comparación de correo con la
     * invitación, no del correo verificado, así que el token se considera
     * verificado salvo que el caso lo diga explícitamente.
     */
    mockVerifyIdToken.mockImplementation(async () => ({
      email_verified: true,
    }));
  });

  it("rechaza 403 cuando el email del token NO coincide con emailInvitado", async () => {
    mockVerifyIdToken.mockResolvedValue({
      uid: "uid-2",
      email: "otro@empresa.com",
      portal: false,
      email_verified: true,
    });
    setupMocks();

    const { POST } = await import("../route");
    const res = await POST(makeRequest({ idToken: "tok", token: "inv-tok" }));
    expect(res.status).toBe(403);
    const json = await res.json();
    expect(json.error).toMatch(/invitación fue enviada a otra dirección/i);
  });

  it("rechaza 403 cuando el usuario no tiene email en el token", async () => {
    mockVerifyIdToken.mockResolvedValue({
      uid: "uid-3",
      email: undefined,
      portal: false,
      email_verified: true,
    });
    setupMocks();

    const { POST } = await import("../route");
    const res = await POST(makeRequest({ idToken: "tok", token: "inv-tok" }));
    expect(res.status).toBe(403);
  });

  it("acepta invitaciones legadas sin emailInvitado (compatibilidad hacia atrás)", async () => {
    mockVerifyIdToken.mockResolvedValue({
      uid: "uid-4",
      email: "cualquier@empresa.com",
      portal: false,
      email_verified: true,
    });
    // Sin emailInvitado — legado
    setupMocks({ emailInvitado: undefined });

    const { POST } = await import("../route");
    const res = await POST(makeRequest({ idToken: "tok", token: "inv-tok" }));
    // No debe rechazar por email (puede fallar por otro motivo del mock, pero no 403)
    expect(res.status).not.toBe(403);
  });

  it("compara email case-insensitive", async () => {
    mockVerifyIdToken.mockResolvedValue({
      uid: "uid-5",
      email: "INVITADO@EMPRESA.COM",
      portal: false,
      email_verified: true,
    });
    setupMocks({ emailInvitado: "invitado@empresa.com" });

    const { POST } = await import("../route");
    const res = await POST(makeRequest({ idToken: "tok", token: "inv-tok" }));
    expect(res.status).not.toBe(403);
  });
});
