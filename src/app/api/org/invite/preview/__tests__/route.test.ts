import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";
import { crearDbMemoria } from "@/lib/testing/dbMemoria";

const m = vi.hoisted(() => ({
  checkRateLimit: vi.fn(),
  db: null as ReturnType<typeof crearDbMemoria> | null,
}));

vi.mock("@/lib/firebaseAdmin", () => ({
  adminDb: () => m.db!.db,
}));
vi.mock("@/lib/infrastructure/rateLimiter", () => ({
  checkRateLimit: m.checkRateLimit,
  getClientIp: () => "127.0.0.1",
  RATE_LIMIT_CONFIGS: { DEFAULT: {} },
}));

import { GET } from "../route";

const TOKEN_VALIDO = "a".repeat(48);
const TOKEN_USADO = "b".repeat(48);
const TOKEN_EXPIRADO = "c".repeat(48);
const TOKEN_INEXISTENTE = "d".repeat(48);

function llamar(token?: string) {
  const qs = token !== undefined ? `?token=${encodeURIComponent(token)}` : "";
  return GET(new NextRequest(`http://localhost/api/org/invite/preview${qs}`));
}

beforeEach(() => {
  vi.clearAllMocks();
  m.checkRateLimit.mockResolvedValue({ allowed: true, resetInMs: 60_000 });
  m.db = crearDbMemoria({
    "invitaciones/inv-ok": {
      token: TOKEN_VALIDO,
      organizationId: "org-secreta",
      organizacionNombre: "Constructora Austral",
      creadoPor: "u-admin-oculto",
      rol: "editor",
      rolAplicacion: "JEFE_TERRENO",
      email: "jefe@austral.cl",
      estado: "pendiente",
      expiresAt: "2099-01-01T00:00:00.000Z",
    },
    "invitaciones/inv-usada": {
      token: TOKEN_USADO,
      organizationId: "org-1",
      estado: "aceptada",
    },
    "invitaciones/inv-expirada": {
      token: TOKEN_EXPIRADO,
      organizationId: "org-1",
      estado: "pendiente",
      expiresAt: "2020-01-01T00:00:00.000Z",
    },
  });
});

describe("GET /api/org/invite/preview", () => {
  it("429 cuando se excede el límite de tasa", async () => {
    m.checkRateLimit.mockResolvedValue({ allowed: false, resetInMs: 15_000 });
    expect((await llamar(TOKEN_VALIDO)).status).toBe(429);
  });

  it("400 sin token o con formato inválido (sin consultar Firestore)", async () => {
    expect((await llamar()).status).toBe(400);
    expect((await llamar("no-es-token")).status).toBe(400);
    expect(m.db!.consultas).toHaveLength(0);
  });

  it("404 si el token no existe", async () => {
    expect((await llamar(TOKEN_INEXISTENTE)).status).toBe(404);
  });

  it("409 si la invitación ya fue aceptada o cancelada", async () => {
    expect((await llamar(TOKEN_USADO)).status).toBe(409);
  });

  it("410 si expiró y la marca como expirada", async () => {
    const res = await llamar(TOKEN_EXPIRADO);
    expect(res.status).toBe(410);
    expect(m.db!.docs.get("invitaciones/inv-expirada")?.estado).toBe("expirada");
  });

  it("200 devuelve solo campos públicos y nunca filtra token, organizationId ni creadoPor", async () => {
    const res = await llamar(TOKEN_VALIDO);
    expect(res.status).toBe(200);
    const data = (await res.json()) as Record<string, unknown>;
    expect(data).toEqual({
      organizacionNombre: "Constructora Austral",
      rol: "JEFE_TERRENO",
      rolTenancy: "editor",
      email: "jefe@austral.cl",
    });
    expect(data).not.toHaveProperty("token");
    expect(data).not.toHaveProperty("organizationId");
    expect(data).not.toHaveProperty("creadoPor");
  });
});
