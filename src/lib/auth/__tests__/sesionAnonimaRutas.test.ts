/**
 * Una sesión anónima de Firebase (la que abre cualquiera con la clave pública)
 * no es personal de empresa: las rutas de personal la rechazan.
 */
import { beforeEach, describe, expect, it, vi } from "vitest";
import { MENSAJE_SESION_ANONIMA } from "@/lib/auth/emailVerificado";

const h = vi.hoisted(() => ({
  verifyIdToken: vi.fn(),
  verificarTokenEdge: vi.fn(),
  setCustomUserClaims: vi.fn(),
  dbUsada: vi.fn(),
}));

const ANONIMO = { uid: "anon-1", sub: "anon-1", firebase: { sign_in_provider: "anonymous" } };

vi.mock("@/lib/firebaseAdmin", () => ({
  adminAuth: () => ({
    verifyIdToken: h.verifyIdToken,
    setCustomUserClaims: h.setCustomUserClaims,
  }),
  adminDb: () => {
    h.dbUsada();
    throw new Error("una sesión anónima no debe llegar a la base de datos");
  },
}));

vi.mock("@/lib/auth/apiAuth", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/auth/apiAuth")>()),
  withAuth: (handler: (req: Request, auth: object) => unknown) => (req: Request) =>
    handler(req, { uid: "anon-1", organizationId: "org_anon-1", payload: ANONIMO }),
  // Peor caso: un anónimo que ya había conseguido claims de dueño.
  verifyRequestAuth: async () => ({
    uid: "anon-1",
    organizationId: "org_anon-1",
    role: "owner",
    rolAplicacion: "SUPER_ADMIN",
    payload: ANONIMO,
    error: null,
  }),
}));

vi.mock("@/lib/auth/verifySession", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/auth/verifySession")>()),
  verificarTokenEdge: h.verificarTokenEdge,
}));

vi.mock("@/lib/infrastructure/rateLimiter", () => ({
  checkRateLimit: async () => ({ allowed: true, resetInMs: 0 }),
  getClientIp: () => "198.51.100.7",
  rateLimiter: { checkLimit: async () => ({ allowed: true, resetInMs: 0 }) },
  RATE_LIMIT_CONFIGS: { AI: {}, AUTH: {}, DEFAULT: {}, BASES_IA: {} },
}));

beforeEach(() => {
  vi.clearAllMocks();
  h.verifyIdToken.mockResolvedValue(ANONIMO);
  h.verificarTokenEdge.mockResolvedValue(ANONIMO);
});

const json = (url: string, cuerpo: unknown, method = "POST") =>
  new Request(`http://localhost${url}`, {
    method,
    headers: { "content-type": "application/json", authorization: "Bearer t" },
    body: method === "GET" ? undefined : JSON.stringify(cuerpo),
  });

type Manejador = (req: never, ctx: never) => Promise<Response>;
const ctx = { params: Promise.resolve({ id: "x" }) };

async function esperarRechazo(res: Response) {
  expect(res.status).toBe(403);
  expect((await res.json()).error).toBe(MENSAJE_SESION_ANONIMA);
  expect(h.dbUsada).not.toHaveBeenCalled();
  expect(h.setCustomUserClaims).not.toHaveBeenCalled();
}

describe("rutas con verifyRequestAuth: 403 a la sesión anónima", () => {
  const RUTAS: Array<[string, () => Promise<unknown>, string[]]> = [
    ["ai", () => import("@/app/api/ai/route"), ["POST"]],
    ["ai/audit", () => import("@/app/api/ai/audit/route"), ["POST"]],
    ["gemini/chat", () => import("@/app/api/gemini/chat/route"), ["POST"]],
    ["ia/copilot", () => import("@/app/api/ia/copilot/route"), ["POST"]],
    ["copiloto", () => import("@/app/api/copiloto/route"), ["POST"]],
    ["apus", () => import("@/app/api/apus/route"), ["GET", "POST"]],
    ["apus/[id]", () => import("@/app/api/apus/[id]/route"), ["GET", "PUT", "DELETE"]],
    ["resources", () => import("@/app/api/resources/route"), ["GET", "POST"]],
    ["resources/[id]", () => import("@/app/api/resources/[id]/route"), ["PUT"]],
    ["webhooks/n8n", () => import("@/app/api/webhooks/n8n/route"), ["POST"]],
    ["analizar-bases", () => import("@/app/api/licitaciones/analizar-bases/route"), ["POST"]],
    ["academia/upload", () => import("@/app/api/academia/upload/route"), ["POST"]],
    ["radar-precios", () => import("@/app/api/abastecimiento/radar-precios/route"), ["GET"]],
    ["mercadopublico", () => import("@/app/api/mercadopublico/route"), ["GET"]],
    ["openweather", () => import("@/app/api/integraciones/openweather/route"), ["GET"]],
    ["test-connection", () => import("@/app/api/integraciones/test-connection/route"), ["POST"]],
    ["geocode", () => import("@/app/api/geocode/route"), ["GET"]],
    ["memoria", () => import("@/app/api/memoria/route"), ["GET", "POST"]],
    ["asistentes/cuota", () => import("@/app/api/asistentes/cuota/route"), ["GET"]],
  ];

  it.each(RUTAS)("%s", async (nombre, cargar, metodos) => {
    const modulo = (await cargar()) as Record<string, Manejador>;
    for (const metodo of metodos) {
      const res = await modulo[metodo](json(`/api/${nombre}`, {}, metodo) as never, ctx as never);
      await esperarRechazo(res);
    }
  });
});

describe("rutas con token propio: 403 a la sesión anónima", () => {
  it("auth/claims no crea org_{uid} ni entrega claims", async () => {
    const { POST } = await import("@/app/api/auth/claims/route");
    await esperarRechazo(
      await POST(json("/api/auth/claims", { idToken: "t", organizationId: "org_anon-1" }) as never),
    );
  });

  it("auth/session no entrega la cookie del panel", async () => {
    const { POST } = await import("@/app/api/auth/session/route");
    const res = await POST(json("/api/auth/session", { idToken: "t" }) as never);
    expect(res.headers.get("set-cookie")).toBeNull();
    await esperarRechazo(res);
  });

  it.each([
    ["org/crear", () => import("@/app/api/org/crear/route")],
    ["billing/status", () => import("@/app/api/billing/status/route")],
    ["memorias/gas", () => import("@/app/api/memorias/gas/route")],
    ["memorias/termico", () => import("@/app/api/memorias/termico/route")],
    ["memorias/sanitario", () => import("@/app/api/memorias/sanitario/route")],
    ["projects", () => import("@/app/api/projects/route")],
  ] as Array<[string, () => Promise<unknown>]>)("%s", async (nombre, cargar) => {
    const modulo = (await cargar()) as Record<string, Manejador>;
    const metodo = nombre === "billing/status" ? "GET" : "POST";
    const req = json(`/api/${nombre}`, { idToken: "t", nombre: "X" }, metodo);
    await esperarRechazo(await modulo[metodo](req as never, ctx as never));
  });

  it.each([
    ["org/invite", () => import("@/app/api/org/invite/route"), { idToken: "t", email: "a@b.cl" }],
    ["org/invitations", () => import("@/app/api/org/invitations/route"), { rol: "ADMIN" }],
    ["org/invitations/revoke", () => import("@/app/api/org/invitations/revoke/route"), { idToken: "token-de-prueba-largo", invId: "invitacion-de-prueba" }],
  ] as Array<[string, () => Promise<unknown>, unknown]>)("%s", async (nombre, cargar, cuerpo) => {
    const modulo = (await cargar()) as Record<string, Manejador>;
    await esperarRechazo(await modulo.POST(json(`/api/${nombre}`, cuerpo) as never, ctx as never));
  });
});
