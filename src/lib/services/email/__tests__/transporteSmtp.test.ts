import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

/**
 * Envío por SMTP (Gmail con contraseña de aplicación): se activa solo con la
 * configuración completa, conserva el nombre visible del remitente y clasifica
 * los errores para reintentar solo lo transitorio.
 */
const h = vi.hoisted(() => ({
  sendMail: vi.fn(),
  createTransport: vi.fn(),
  resendSend: vi.fn(),
  abrir: vi.fn(async () => "reg-1" as string | null),
  cerrar: vi.fn(async () => undefined),
  aviso: vi.fn(async () => ({ alertaNueva: true, correoEnviado: true })),
}));

vi.mock("nodemailer", () => ({
  createTransport: (opciones: unknown) => {
    h.createTransport(opciones);
    return { sendMail: h.sendMail };
  },
}));
vi.mock("resend", () => ({
  Resend: class {
    emails = { send: (...a: unknown[]) => h.resendSend(...a) };
  },
}));
vi.mock("../bitacoraCorreos", () => ({
  abrirRegistroCorreo: h.abrir,
  cerrarRegistroCorreo: h.cerrar,
}));
vi.mock("@/lib/services/avisoFallos", () => ({ avisarFalla: h.aviso }));

import { clasificarErrorSmtp, configSmtp, remitenteSmtp } from "../transporteSmtp";
import { enviarPorResend, setEsperaParaTests } from "../transporteResend";

const MENSAJE = {
  from: "ObraPro RRHH <rrhh@obrapro.cl>",
  to: "ana@correo.cl",
  subject: "Tu liquidación",
  html: "<p>hola</p>",
};
const CTX = { etiqueta: "email:prueba", evento: "liquidacion_emitida" };

beforeEach(() => {
  vi.clearAllMocks();
  setEsperaParaTests(async () => {});
  vi.stubEnv("SMTP_HOST", "smtp.gmail.com");
  vi.stubEnv("SMTP_USER", "empresa@gmail.com");
  vi.stubEnv("SMTP_PASS", "clave-app");
  vi.stubEnv("SMTP_PORT", "");
  vi.stubEnv("SMTP_FROM", "");
  vi.stubEnv("RESEND_API_KEY", "re_clave");
  h.sendMail.mockResolvedValue({ messageId: "<abc@gmail.com>" });
  vi.spyOn(console, "error").mockImplementation(() => {});
  vi.spyOn(console, "warn").mockImplementation(() => {});
});
afterEach(() => {
  setEsperaParaTests(null);
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

describe("configSmtp", () => {
  it("necesita host, usuario y contraseña; puerto 465 por defecto con TLS", () => {
    expect(configSmtp()).toEqual({
      host: "smtp.gmail.com",
      port: 465,
      secure: true,
      user: "empresa@gmail.com",
      pass: "clave-app",
      direccion: "empresa@gmail.com",
    });
    vi.stubEnv("SMTP_PORT", "587");
    expect(configSmtp()).toMatchObject({ port: 587, secure: false });
    vi.stubEnv("SMTP_PASS", "");
    expect(configSmtp()).toBeNull();
    vi.stubEnv("SMTP_PASS", "PENDIENTE");
    expect(configSmtp()).toBeNull();
  });

  it("SMTP_FROM reemplaza la dirección del remitente", () => {
    vi.stubEnv("SMTP_FROM", "avisos@gmail.com");
    expect(configSmtp()?.direccion).toBe("avisos@gmail.com");
  });
});

describe("remitenteSmtp", () => {
  it("conserva el nombre visible y usa la dirección de la cuenta", () => {
    expect(remitenteSmtp("ObraPro RRHH <rrhh@obrapro.cl>", "e@gmail.com")).toBe("ObraPro RRHH <e@gmail.com>");
    expect(remitenteSmtp('"Constructora Sur" <x@y.cl>', "e@gmail.com")).toBe("Constructora Sur <e@gmail.com>");
    expect(remitenteSmtp("solo@direccion.cl", "e@gmail.com")).toBe("ObraPro <e@gmail.com>");
  });
});

describe("clasificarErrorSmtp", () => {
  it("credenciales: permanente con su propio motivo", () => {
    expect(clasificarErrorSmtp({ code: "EAUTH", responseCode: 535 })).toEqual({ motivo: "credencial_invalida", transitorio: false });
  });
  it("conexión y 4xx: transitorio", () => {
    expect(clasificarErrorSmtp({ code: "ETIMEDOUT" }).transitorio).toBe(true);
    expect(clasificarErrorSmtp({ responseCode: 421 }).transitorio).toBe(true);
  });
  it("5xx: rechazo permanente", () => {
    expect(clasificarErrorSmtp({ responseCode: 550 })).toEqual({ motivo: "rechazado", transitorio: false });
    expect(clasificarErrorSmtp(null)).toEqual({ motivo: "rechazado", transitorio: false });
  });
});

describe("enviarPorResend con SMTP configurado", () => {
  it("sale por SMTP (no por Resend), con el remitente de la cuenta y la bitácora cerrada como enviado", async () => {
    const r = await enviarPorResend(MENSAJE, CTX);
    expect(r).toEqual({ ok: true, messageId: "<abc@gmail.com>", intentos: 1 });
    expect(h.resendSend).not.toHaveBeenCalled();
    expect(h.createTransport).toHaveBeenCalledWith(
      expect.objectContaining({ host: "smtp.gmail.com", port: 465, secure: true, auth: { user: "empresa@gmail.com", pass: "clave-app" } }),
    );
    expect(h.sendMail).toHaveBeenCalledWith(
      expect.objectContaining({ from: "ObraPro RRHH <empresa@gmail.com>", to: "ana@correo.cl", subject: "Tu liquidación" }),
    );
    expect(h.abrir).toHaveBeenCalledWith(expect.objectContaining({ remitente: "ObraPro RRHH <empresa@gmail.com>" }));
    expect(h.cerrar).toHaveBeenCalledWith("reg-1", expect.objectContaining({ estado: "enviado", proveedorId: "<abc@gmail.com>" }));
  });

  it("funciona aunque no haya clave de Resend", async () => {
    vi.stubEnv("RESEND_API_KEY", "");
    const r = await enviarPorResend(MENSAJE, CTX);
    expect(r.ok).toBe(true);
  });

  it("reintenta un corte de conexión y luego envía", async () => {
    h.sendMail.mockRejectedValueOnce(Object.assign(new Error("timeout"), { code: "ETIMEDOUT" }));
    const r = await enviarPorResend(MENSAJE, CTX);
    expect(r).toMatchObject({ ok: true, intentos: 2 });
  });

  it("contraseña rechazada: no reintenta, falla con su motivo y el aviso dice qué revisar", async () => {
    h.sendMail.mockRejectedValue(Object.assign(new Error("Invalid login"), { code: "EAUTH", responseCode: 535 }));
    const r = await enviarPorResend(MENSAJE, CTX);
    expect(r).toMatchObject({ ok: false, motivo: "credencial_invalida", intentos: 1, permanente: true });
    expect(h.sendMail).toHaveBeenCalledTimes(1);
    const falla = (h.aviso.mock.calls[0] as unknown[])[0] as { detalle: string[] };
    expect(falla.detalle.join(" ")).toMatch(/SMTP_PASS/);
  });

  it("los adjuntos (PDF de la liquidación) viajan por SMTP", async () => {
    await enviarPorResend(
      { ...MENSAJE, attachments: [{ filename: "liq.pdf", content: Buffer.from("%PDF") }] },
      CTX,
    );
    expect(h.sendMail.mock.calls[0][0].attachments).toHaveLength(1);
  });
});
