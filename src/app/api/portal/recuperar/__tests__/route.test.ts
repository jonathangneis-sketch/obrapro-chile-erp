import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

const { checkRateLimit, generatePasswordResetLink, resolverCuenta, enviarEnlace } =
  vi.hoisted(() => ({
    checkRateLimit: vi.fn(),
    generatePasswordResetLink: vi.fn(),
    resolverCuenta: vi.fn(),
    enviarEnlace: vi.fn(),
  }));

vi.mock("@/lib/infrastructure/rateLimiter", () => ({
  checkRateLimit,
  getClientIp: () => "1.2.3.4",
}));
vi.mock("@/lib/firebaseAdmin", () => ({
  adminAuth: () => ({ generatePasswordResetLink }),
}));
vi.mock("@/lib/services/portalCuentaRutService", () => ({
  resolverCuentaPortalPorRut: resolverCuenta,
}));
vi.mock("@/lib/services/email/portalSeguridad", () => ({
  enviarEnlaceRecuperacionPortal: enviarEnlace,
}));

import { POST } from "../route";

const post = (body: unknown) =>
  POST(
    new NextRequest("http://localhost/api/portal/recuperar", {
      method: "POST",
      headers: { "content-type": "application/json", host: "localhost" },
      body: JSON.stringify(body),
    }),
  );

const FICHA = {
  id: "t1",
  nombres: "Ana",
  emailPersonal: "ana@correo.cl",
  organizationId: "o1",
};
const SINTETICA = "123456785@portal.obrapro.cl";
const cuenta = (emailCuenta: string, ficha: Record<string, unknown> = FICHA) => ({
  estado: "ok" as const,
  ficha,
  uid: "u1",
  emailCuenta,
});

beforeEach(() => {
  vi.clearAllMocks();
  delete process.env.NEXT_PUBLIC_APP_URL;
  checkRateLimit.mockResolvedValue({ allowed: true });
  resolverCuenta.mockResolvedValue(cuenta(SINTETICA));
  generatePasswordResetLink.mockResolvedValue("https://enlace/reset");
  enviarEnlace.mockResolvedValue({ ok: true });
});

describe("POST /api/portal/recuperar", () => {
  it("rechaza un RUT con dígito verificador incorrecto sin consultar nada", async () => {
    const r = await post({ rut: "12.345.678-0" });
    expect(r.status).toBe(400);
    expect(resolverCuenta).not.toHaveBeenCalled();
  });

  it("cuenta sintética: el enlace es de la cuenta de Auth y va al correo personal de la ficha ya validada", async () => {
    const r = await post({ rut: "12.345.678-5" });
    expect(r.status).toBe(200);
    expect(resolverCuenta).toHaveBeenCalledWith("12345678-5");
    expect(generatePasswordResetLink.mock.calls[0][0]).toBe(SINTETICA);
    expect(enviarEnlace).toHaveBeenCalledWith("ana@correo.cl", "Ana", "https://enlace/reset");
  });

  it("SEC-01: cuenta con correo real, el enlace va al correo de ESA cuenta y no al de la ficha", async () => {
    resolverCuenta.mockResolvedValue(
      cuenta("ana.portal@correo.cl", { ...FICHA, emailPersonal: "atacante@malo.cl" }),
    );
    await post({ rut: "12345678-5" });
    expect(generatePasswordResetLink.mock.calls[0][0]).toBe("ana.portal@correo.cl");
    expect(enviarEnlace).toHaveBeenCalledWith("ana.portal@correo.cl", "Ana", "https://enlace/reset");
  });

  it("SEC-01: ambigüedad (más de una cuenta válida) no genera ni envía nada y responde igual", async () => {
    const ok = await (await post({ rut: "12345678-5" })).json();
    generatePasswordResetLink.mockClear();
    enviarEnlace.mockClear();
    resolverCuenta.mockResolvedValue({ estado: "ambiguo", cantidad: 2 });
    const r = await post({ rut: "12345678-5" });
    expect(r.status).toBe(200);
    expect(await r.json()).toEqual(ok);
    expect(generatePasswordResetLink).not.toHaveBeenCalled();
    expect(enviarEnlace).not.toHaveBeenCalled();
  });

  it("responde igual si el RUT no tiene cuenta y no envía nada", async () => {
    const ok = await (await post({ rut: "12345678-5" })).json();
    resolverCuenta.mockResolvedValue({ estado: "sin_cuenta" });
    const noExiste = await (await post({ rut: "12345678-5" })).json();
    expect(noExiste).toEqual(ok);
    expect(enviarEnlace).toHaveBeenCalledTimes(1);
  });

  it("responde igual y no envía si la cuenta es sintética y la ficha no tiene correo real", async () => {
    resolverCuenta.mockResolvedValue(
      cuenta(SINTETICA, { ...FICHA, emailPersonal: undefined, portalEmail: SINTETICA }),
    );
    const r = await post({ rut: "12345678-5" });
    expect(r.status).toBe(200);
    expect(generatePasswordResetLink).not.toHaveBeenCalled();
    expect(enviarEnlace).not.toHaveBeenCalled();
  });

  it("responde igual si Auth no puede generar el enlace", async () => {
    generatePasswordResetLink.mockRejectedValue(new Error("user-not-found"));
    const r = await post({ rut: "12345678-5" });
    expect(r.status).toBe(200);
    expect(enviarEnlace).not.toHaveBeenCalled();
  });

  it("devuelve 429 si se supera el límite por RUT", async () => {
    checkRateLimit.mockResolvedValueOnce({ allowed: true }).mockResolvedValueOnce({ allowed: false });
    const r = await post({ rut: "12345678-5" });
    expect(r.status).toBe(429);
    expect(resolverCuenta).not.toHaveBeenCalled();
  });
});
