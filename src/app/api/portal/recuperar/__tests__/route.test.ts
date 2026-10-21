import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

const { checkRateLimit, generatePasswordResetLink, buscarTrabajadorPorRut, enviarEnlace } =
  vi.hoisted(() => ({
    checkRateLimit: vi.fn(),
    generatePasswordResetLink: vi.fn(),
    buscarTrabajadorPorRut: vi.fn(),
    enviarEnlace: vi.fn(),
  }));

vi.mock("@/lib/infrastructure/rateLimiter", () => ({
  checkRateLimit,
  getClientIp: () => "1.2.3.4",
}));
vi.mock("@/lib/firebaseAdmin", () => ({
  adminAuth: () => ({ generatePasswordResetLink }),
}));
vi.mock("@/lib/repositories/LiquidacionAdminRepository", () => ({
  liquidacionAdminRepository: { buscarTrabajadorPorRut },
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

beforeEach(() => {
  vi.clearAllMocks();
  delete process.env.NEXT_PUBLIC_APP_URL;
  checkRateLimit.mockResolvedValue({ allowed: true });
  buscarTrabajadorPorRut.mockResolvedValue(FICHA);
  generatePasswordResetLink.mockResolvedValue("https://enlace/reset");
  enviarEnlace.mockResolvedValue({ ok: true });
});

describe("POST /api/portal/recuperar", () => {
  it("rechaza un RUT con dígito verificador incorrecto sin consultar nada", async () => {
    const r = await post({ rut: "12.345.678-0" });
    expect(r.status).toBe(400);
    expect(buscarTrabajadorPorRut).not.toHaveBeenCalled();
  });

  it("envía el enlace al correo REAL de la ficha para la cuenta sintética", async () => {
    const r = await post({ rut: "12.345.678-5" });
    expect(r.status).toBe(200);
    expect(generatePasswordResetLink.mock.calls[0][0]).toBe(
      "123456785@portal.obrapro.cl",
    );
    expect(enviarEnlace).toHaveBeenCalledWith("ana@correo.cl", "Ana", "https://enlace/reset");
  });

  it("usa el correo de la cuenta cuando se creó por invitación", async () => {
    buscarTrabajadorPorRut.mockResolvedValue({
      ...FICHA,
      portalUid: "u1",
      portalEmail: "ana.portal@correo.cl",
    });
    await post({ rut: "12345678-5" });
    expect(generatePasswordResetLink.mock.calls[0][0]).toBe("ana.portal@correo.cl");
  });

  it("responde igual si el RUT no existe y no envía nada", async () => {
    const ok = await (await post({ rut: "12345678-5" })).json();
    buscarTrabajadorPorRut.mockResolvedValue(null);
    const noExiste = await (await post({ rut: "12345678-5" })).json();
    expect(noExiste).toEqual(ok);
    expect(enviarEnlace).toHaveBeenCalledTimes(1);
  });

  it("responde igual y no envía si la ficha solo tiene correo sintético", async () => {
    buscarTrabajadorPorRut.mockResolvedValue({
      ...FICHA,
      emailPersonal: undefined,
      portalEmail: "123456785@portal.obrapro.cl",
    });
    const r = await post({ rut: "12345678-5" });
    expect(r.status).toBe(200);
    expect(generatePasswordResetLink).not.toHaveBeenCalled();
    expect(enviarEnlace).not.toHaveBeenCalled();
  });

  it("responde igual si la cuenta de Auth no existe", async () => {
    generatePasswordResetLink.mockRejectedValue(new Error("user-not-found"));
    const r = await post({ rut: "12345678-5" });
    expect(r.status).toBe(200);
    expect(enviarEnlace).not.toHaveBeenCalled();
  });

  it("devuelve 429 si se supera el límite por RUT", async () => {
    checkRateLimit.mockResolvedValueOnce({ allowed: true }).mockResolvedValueOnce({ allowed: false });
    const r = await post({ rut: "12345678-5" });
    expect(r.status).toBe(429);
    expect(buscarTrabajadorPorRut).not.toHaveBeenCalled();
  });
});
