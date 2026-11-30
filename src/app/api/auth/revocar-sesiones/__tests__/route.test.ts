import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

// Solo bordes: Firebase Admin (Auth y Firestore) y el limitador. La bitácora
// (`registrarAuditoria` + repositorio) corre de verdad contra el Firestore falso.
const m = vi.hoisted(() => ({
  verificar: vi.fn(),
  revocar: vi.fn(),
  agregar: vi.fn(),
  limite: vi.fn(),
}));

vi.mock("@/lib/firebaseAdmin", () => ({
  adminAuth: () => ({ verifyIdToken: m.verificar, revokeRefreshTokens: m.revocar }),
  adminDb: () => ({
    collection: (ruta: string) => ({ add: (datos: unknown) => m.agregar(ruta, datos) }),
  }),
}));
vi.mock("@/lib/infrastructure/rateLimiter", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/infrastructure/rateLimiter")>()),
  checkRateLimit: m.limite,
}));

import { POST } from "../route";

const llamar = (opts: { auth?: string | null; body?: string; ip?: string } = {}) => {
  const headers = new Headers({ "x-forwarded-for": opts.ip ?? "9.9.9.9" });
  const auth = opts.auth === undefined ? "Bearer tok" : opts.auth;
  if (auth !== null) headers.set("authorization", auth);
  return POST(
    new NextRequest("http://localhost/api/auth/revocar-sesiones", {
      method: "POST",
      headers,
      body: opts.body,
    }),
  );
};

beforeEach(() => {
  vi.clearAllMocks();
  vi.spyOn(console, "error").mockImplementation(() => {});
  m.limite.mockResolvedValue({ allowed: true, resetInMs: 0 });
  m.verificar.mockResolvedValue({ uid: "u1", organizationId: "org1" });
  m.revocar.mockResolvedValue(undefined);
  m.agregar.mockResolvedValue(undefined);
});

describe("POST /api/auth/revocar-sesiones", () => {
  it("límite de tasa excedido: 429 y no se mira el token", async () => {
    m.limite.mockResolvedValue({ allowed: false, resetInMs: 1000 });
    const res = await llamar();
    expect(res.status).toBe(429);
    expect(m.verificar).not.toHaveBeenCalled();
    expect(m.revocar).not.toHaveBeenCalled();
  });

  it("el límite de tasa se aplica por IP del cliente", async () => {
    await llamar({ ip: "203.0.113.7" });
    expect(m.limite.mock.calls[0][0]).toBe("revocar-sesiones:203.0.113.7");
  });

  it("sin cabecera Authorization: 401 y no se revoca nada", async () => {
    const res = await llamar({ auth: null });
    expect(res.status).toBe(401);
    expect(m.verificar).not.toHaveBeenCalled();
    expect(m.revocar).not.toHaveBeenCalled();
  });

  it("cabecera que no es Bearer: 401", async () => {
    const res = await llamar({ auth: "Basic abc" });
    expect(res.status).toBe(401);
    expect(m.revocar).not.toHaveBeenCalled();
  });

  it("el token se verifica con checkRevoked = true", async () => {
    await llamar({ auth: "Bearer   mi-token  " });
    expect(m.verificar).toHaveBeenCalledWith("mi-token", true);
  });

  it("token inválido, vencido o ya revocado: 401 (no 500), sin revocar ni filtrar el motivo", async () => {
    m.verificar.mockRejectedValue(new Error("auth/id-token-revoked detalle-interno"));
    const res = await llamar();
    expect(res.status).toBe(401);
    expect(JSON.stringify(await res.json())).not.toContain("detalle-interno");
    expect(m.revocar).not.toHaveBeenCalled();
    expect(m.agregar).not.toHaveBeenCalled();
  });

  it("el uid a revocar sale del token verificado, nunca del cuerpo ni de la URL", async () => {
    const res = await llamar({ body: JSON.stringify({ uid: "victima", organizationId: "org2" }) });
    expect(res.status).toBe(200);
    expect(m.revocar).toHaveBeenCalledTimes(1);
    expect(m.revocar).toHaveBeenCalledWith("u1");
  });

  it("no exige cuerpo: sin body (o body que no es JSON) revoca igual, porque no lo lee", async () => {
    expect((await llamar()).status).toBe(200);
    expect((await llamar({ body: "{no-es-json" })).status).toBe(200);
    expect(m.revocar).toHaveBeenCalledTimes(2);
  });

  it("éxito: ok + fecha ISO de revocación", async () => {
    const res = await llamar();
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.ok).toBe(true);
    expect(new Date(body.revocadasDesde).toISOString()).toBe(body.revocadasDesde);
  });

  it("deja constancia en la bitácora de LA organización del token, no de la del cuerpo", async () => {
    await llamar({ body: JSON.stringify({ organizationId: "org2" }) });
    expect(m.agregar).toHaveBeenCalledTimes(1);
    const [ruta, datos] = m.agregar.mock.calls[0];
    expect(ruta).toBe("organizaciones/org1/audit_log");
    expect(datos).toMatchObject({
      entidad: "sesion",
      entidadId: "u1",
      accion: "sesiones_revocadas",
      realizadoPor: "u1",
      ipCliente: "9.9.9.9",
    });
  });

  it("la revocación ocurre ANTES que la bitácora", async () => {
    const orden: string[] = [];
    m.revocar.mockImplementation(async () => {
      orden.push("revocar");
    });
    m.agregar.mockImplementation(async () => {
      orden.push("auditar");
    });
    await llamar();
    expect(orden).toEqual(["revocar", "auditar"]);
  });

  it("token sin organización (cuenta nueva): revoca igual y no escribe bitácora", async () => {
    m.verificar.mockResolvedValue({ uid: "u1" });
    const res = await llamar();
    expect(res.status).toBe(200);
    expect(m.revocar).toHaveBeenCalledWith("u1");
    expect(m.agregar).not.toHaveBeenCalled();
  });

  it("si falla la bitácora, la revocación ya hecha NO se convierte en error", async () => {
    m.agregar.mockRejectedValue(new Error("firestore caído"));
    const res = await llamar();
    expect(res.status).toBe(200);
    expect(m.revocar).toHaveBeenCalledWith("u1");
  });

  it("si Firebase no puede revocar: 500 genérico, sin e.message crudo y sin bitácora de éxito", async () => {
    m.revocar.mockRejectedValue(new Error("secreto-interno: cuota"));
    const res = await llamar();
    expect(res.status).toBe(500);
    const body = await res.json();
    expect(JSON.stringify(body)).not.toContain("secreto-interno");
    expect(body.error).toMatch(/No se pudieron cerrar las sesiones/);
    expect(m.agregar).not.toHaveBeenCalled();
  });
});
