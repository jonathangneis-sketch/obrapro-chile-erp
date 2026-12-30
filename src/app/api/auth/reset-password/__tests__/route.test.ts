/**
 * POST /api/auth/reset-password — límite por CORREO además del límite por IP.
 *
 * Sin la cubeta por correo, quien rota IPs puede llenarle el buzón a un tercero
 * con correos de recuperación (mail-bombing). La cubeta cuenta el correo
 * escrito, exista o no la cuenta, así que el 429 no se puede usar para saber qué
 * correos están registrados.
 */
import { beforeEach, describe, expect, it, vi } from "vitest";

const m = vi.hoisted(() => ({
  checkRateLimit: vi.fn(),
  generatePasswordResetLink: vi.fn(),
  send: vi.fn(),
}));

vi.mock("@/lib/infrastructure/rateLimiter", () => ({
  checkRateLimit: m.checkRateLimit,
  getClientIp: () => "1.2.3.4",
  RATE_LIMIT_CONFIGS: { AUTH: { maxRequests: 10, windowMs: 60_000 } },
}));
vi.mock("@/lib/firebaseAdmin", () => ({
  adminAuth: () => ({ generatePasswordResetLink: m.generatePasswordResetLink }),
}));
vi.mock("resend", () => ({
  Resend: class {
    emails = { send: m.send };
  },
}));

import { POST } from "../route";

const post = (body: unknown) =>
  POST(
    new Request("http://localhost/api/auth/reset-password", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(body),
    }),
  );

/** Resumen comparable de una respuesta: status + cuerpo. */
async function resumen(res: Response) {
  return { status: res.status, body: await res.json() };
}

const contadores = new Map<string, number>();

beforeEach(() => {
  vi.clearAllMocks();
  contadores.clear();
  process.env.RESEND_API_KEY = "re_clave_de_prueba";
  // Limitador con contadores reales por clave: respeta `maxRequests` de cada cubeta.
  m.checkRateLimit.mockImplementation(
    async (key: string, cfg: { maxRequests: number }) => {
      const n = (contadores.get(key) ?? 0) + 1;
      contadores.set(key, n);
      return {
        allowed: n <= cfg.maxRequests,
        remaining: Math.max(0, cfg.maxRequests - n),
        resetInMs: 1_000,
      };
    },
  );
  m.generatePasswordResetLink.mockResolvedValue("https://enlace/reset");
  m.send.mockResolvedValue({ data: { id: "e1" }, error: null });
});

describe("POST /api/auth/reset-password — límite por correo", () => {
  it("cuenta el correo normalizado (sin espacios ni mayúsculas) además de la IP", async () => {
    const res = await post({ email: "  Ana@Correo.CL " });
    expect(res.status).toBe(200);

    const claves = m.checkRateLimit.mock.calls.map((c) => c[0]);
    expect(claves).toContain("reset-password:1.2.3.4");
    expect(claves).toContain("reset-password-email:ana@correo.cl");
    const cfgCorreo = m.checkRateLimit.mock.calls.find(
      (c) => c[0] === "reset-password-email:ana@correo.cl",
    )?.[1];
    expect(cfgCorreo).toEqual({ maxRequests: 3, windowMs: 15 * 60_000 });
  });

  it("la 4ª solicitud al mismo correo responde 429 y no genera enlace ni envía correo", async () => {
    // Distintas formas de escribir el mismo correo comparten cubeta.
    for (const escrito of ["ana@correo.cl", "ANA@correo.cl", " ana@correo.cl "]) {
      expect((await post({ email: escrito })).status).toBe(200);
    }
    expect(m.generatePasswordResetLink).toHaveBeenCalledTimes(3);
    expect(m.send).toHaveBeenCalledTimes(3);

    const bloqueada = await post({ email: "Ana@Correo.cl" });
    expect(bloqueada.status).toBe(429);
    expect((await bloqueada.json()).error).toMatch(/Demasiados intentos/);
    // Nada más salió: ni enlace ni correo.
    expect(m.generatePasswordResetLink).toHaveBeenCalledTimes(3);
    expect(m.send).toHaveBeenCalledTimes(3);
  });

  it("el límite de un correo no bloquea a otro correo", async () => {
    for (let i = 0; i < 4; i++) await post({ email: "victima@correo.cl" });
    expect((await post({ email: "victima@correo.cl" })).status).toBe(429);

    const otro = await post({ email: "otra@correo.cl" });
    expect(otro.status).toBe(200);
    expect(m.send).toHaveBeenLastCalledWith(
      expect.objectContaining({ to: "otra@correo.cl" }),
    );
  });

  it("responde igual exista o no la cuenta: éxito y también el 429", async () => {
    m.generatePasswordResetLink.mockImplementation(async (correo: string) => {
      if (correo === "fantasma@correo.cl") {
        throw Object.assign(new Error("no existe"), { code: "auth/user-not-found" });
      }
      return "https://enlace/reset";
    });

    const existente: Array<Awaited<ReturnType<typeof resumen>>> = [];
    const inexistente: Array<Awaited<ReturnType<typeof resumen>>> = [];
    for (let i = 0; i < 4; i++) {
      existente.push(await resumen(await post({ email: "real@correo.cl" })));
      inexistente.push(await resumen(await post({ email: "fantasma@correo.cl" })));
    }

    // Mismas respuestas, intento por intento: 3 × 200 { success: true } y luego 429.
    expect(inexistente).toEqual(existente);
    expect(existente.map((r) => r.status)).toEqual([200, 200, 200, 429]);
    expect(existente[0].body).toEqual({ success: true });
    // El correo solo se envía a la cuenta que existe.
    expect(m.send).toHaveBeenCalledTimes(3);
  });

  it("si la IP ya está bloqueada responde 429 sin gastar cupo del correo", async () => {
    m.checkRateLimit.mockImplementation(async (key: string) => ({
      allowed: !key.startsWith("reset-password:"),
      remaining: 0,
      resetInMs: 1_000,
    }));
    const res = await post({ email: "ana@correo.cl" });
    expect(res.status).toBe(429);
    expect(
      m.checkRateLimit.mock.calls.some((c) => String(c[0]).startsWith("reset-password-email:")),
    ).toBe(false);
  });

  it("un correo con formato inválido responde 400 sin gastar cupo del correo", async () => {
    const res = await post({ email: "esto-no-es-un-correo" });
    expect(res.status).toBe(400);
    expect(
      m.checkRateLimit.mock.calls.some((c) => String(c[0]).startsWith("reset-password-email:")),
    ).toBe(false);
  });
});

describe("POST /api/auth/reset-password — remitente que no entrega a todos", () => {
  it("con el remitente de pruebas de Resend no genera enlace y pide que lo mande Firebase", async () => {
    process.env.RESEND_FROM_EMAIL = "onboarding@resend.dev";
    try {
      const r = await resumen(await post({ email: "alguien@empresa.cl" }));
      expect(r).toEqual({ status: 200, body: { success: true, usarFirebase: true } });
      expect(m.generatePasswordResetLink).not.toHaveBeenCalled();
      expect(m.send).not.toHaveBeenCalled();
    } finally {
      delete process.env.RESEND_FROM_EMAIL;
    }
  });

  it("sin clave de Resend tampoco devuelve 500: le toca a Firebase", async () => {
    delete process.env.RESEND_API_KEY;
    const r = await resumen(await post({ email: "alguien@empresa.cl" }));
    expect(r).toEqual({ status: 200, body: { success: true, usarFirebase: true } });
  });

  it("con un remitente propio manda el correo con el diseño nuevo y su versión en texto", async () => {
    const r = await resumen(await post({ email: "Alguien@Empresa.cl " }));
    expect(r).toEqual({ status: 200, body: { success: true } });
    const enviado = m.send.mock.calls[0][0] as { subject: string; html: string; text: string; to: string };
    expect(enviado.to).toBe("alguien@empresa.cl");
    expect(enviado.subject).toBe("Restablece tu contraseña de OBRA PRO");
    expect(enviado.html).toContain('href="https://enlace/reset"');
    expect(enviado.text).toContain("Elegir contraseña nueva: https://enlace/reset");
  });
});
