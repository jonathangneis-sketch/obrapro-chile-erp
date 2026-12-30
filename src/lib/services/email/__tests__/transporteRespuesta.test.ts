/**
 * Transporte de correo: remitente con nombre de marca, dirección de respuesta
 * (Reply-To) y si nuestro correo puede llegarle a cualquier destinatario.
 *
 * `puedeEntregarATodos` decide si la recuperación de contraseña, la
 * verificación de correo y «No fui yo» mandan su propio correo o dejan que lo
 * mande Firebase. Si dijera «sí» con el remitente de pruebas de Resend, esos
 * correos no le llegarían a nadie más que al dueño de la cuenta de Resend.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const h = vi.hoisted(() => ({
  send: vi.fn(),
  abrir: vi.fn(async () => "reg-1" as string | null),
  cerrar: vi.fn(async () => undefined),
  configSmtp: vi.fn(),
  enviarSmtp: vi.fn(),
}));

vi.mock("resend", () => ({
  Resend: class {
    emails = { send: (...a: unknown[]) => h.send(...a) };
  },
}));
vi.mock("../bitacoraCorreos", () => ({
  abrirRegistroCorreo: h.abrir,
  cerrarRegistroCorreo: h.cerrar,
}));
vi.mock("../transporteSmtp", () => ({
  configSmtp: h.configSmtp,
  enviarUnaVezPorSmtp: h.enviarSmtp,
  remitenteSmtp: (from: string, direccion: string) => `${from.replace(/<[^>]+>/, "").trim()} <${direccion}>`,
  clasificarErrorSmtp: () => ({ motivo: "rechazado", transitorio: false }),
}));
vi.mock("@/lib/services/avisoFallos", () => ({ avisarFalla: vi.fn(async () => undefined) }));

import {
  direccionRespuesta,
  enviarPorResend,
  normalizarRemitente,
  puedeEntregarATodos,
  setEsperaParaTests,
  type ContextoCorreo,
} from "../transporteResend";

const CTX: ContextoCorreo = { etiqueta: "email:prueba", evento: "verificar_correo", destinatarioTipo: "usuario" };
const SMTP = {
  host: "smtp.gmail.com",
  port: 465,
  secure: true,
  user: "cuenta@gmail.com",
  pass: "clave-app",
  direccion: "cuenta@gmail.com",
};

beforeEach(() => {
  vi.clearAllMocks();
  setEsperaParaTests(async () => undefined);
  vi.stubEnv("RESEND_API_KEY", "re_clave");
  vi.stubEnv("RESEND_FROM_EMAIL", "");
  vi.stubEnv("CORREO_RESPONDER_A", "");
  delete process.env.RESEND_FROM_EMAIL;
  delete process.env.CORREO_RESPONDER_A;
  h.configSmtp.mockReturnValue(null);
  h.send.mockResolvedValue({ data: { id: "msg_1" }, error: null });
  vi.spyOn(console, "warn").mockImplementation(() => {});
  vi.spyOn(console, "error").mockImplementation(() => {});
});
afterEach(() => {
  setEsperaParaTests(null);
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

describe("normalizarRemitente", () => {
  it("a una dirección suelta le antepone «OBRA PRO»", () => {
    expect(normalizarRemitente("no-reply@obrapro.cl")).toBe("OBRA PRO <no-reply@obrapro.cl>");
  });

  it("quita espacios alrededor antes de armar el remitente", () => {
    expect(normalizarRemitente("  no-reply@obrapro.cl  ")).toBe("OBRA PRO <no-reply@obrapro.cl>");
  });

  it("si ya trae nombre, no lo toca", () => {
    expect(normalizarRemitente("ObraPro RRHH <rrhh@obrapro.cl>")).toBe("ObraPro RRHH <rrhh@obrapro.cl>");
  });

  it("lo que no tiene forma de correo se deja igual", () => {
    expect(normalizarRemitente("sin-arroba")).toBe("sin-arroba");
  });
});

describe("direccionRespuesta", () => {
  it("usa la dirección del mensaje si la trae", () => {
    vi.stubEnv("CORREO_RESPONDER_A", "soporte@obrapro.cl");
    expect(direccionRespuesta("rrhh@empresa.cl")).toBe("rrhh@empresa.cl");
  });

  it("sin dirección en el mensaje, usa CORREO_RESPONDER_A", () => {
    vi.stubEnv("CORREO_RESPONDER_A", "  soporte@obrapro.cl ");
    expect(direccionRespuesta()).toBe("soporte@obrapro.cl");
    expect(direccionRespuesta(null)).toBe("soporte@obrapro.cl");
  });

  it("una dirección de respuesta inválida se ignora y se usa la configurada", () => {
    vi.stubEnv("CORREO_RESPONDER_A", "soporte@obrapro.cl");
    expect(direccionRespuesta("no-es-correo")).toBe("soporte@obrapro.cl");
    expect(direccionRespuesta("undefined")).toBe("soporte@obrapro.cl");
  });

  it("sin ninguna dirección válida → null", () => {
    expect(direccionRespuesta()).toBeNull();
    expect(direccionRespuesta("roto")).toBeNull();
    vi.stubEnv("CORREO_RESPONDER_A", "PENDIENTE");
    expect(direccionRespuesta()).toBeNull();
  });
});

describe("enviarPorResend — Reply-To", () => {
  it("pasa replyTo a Resend cuando el mensaje lo trae", async () => {
    const r = await enviarPorResend(
      { from: "no-reply@obrapro.cl", to: "ana@correo.cl", subject: "Hola", html: "<p>x</p>", replyTo: "rrhh@empresa.cl" },
      CTX,
    );
    expect(r.ok).toBe(true);
    expect(h.send).toHaveBeenCalledWith(
      expect.objectContaining({ replyTo: "rrhh@empresa.cl", from: "OBRA PRO <no-reply@obrapro.cl>" }),
    );
  });

  it("usa CORREO_RESPONDER_A cuando el mensaje no trae replyTo", async () => {
    vi.stubEnv("CORREO_RESPONDER_A", "soporte@obrapro.cl");
    await enviarPorResend({ from: "OBRA PRO <no-reply@obrapro.cl>", to: "ana@correo.cl", subject: "Hola" }, CTX);
    expect(h.send).toHaveBeenCalledWith(expect.objectContaining({ replyTo: "soporte@obrapro.cl" }));
  });

  it("sin dirección de respuesta válida, no manda replyTo", async () => {
    await enviarPorResend(
      { from: "OBRA PRO <no-reply@obrapro.cl>", to: "ana@correo.cl", subject: "Hola", replyTo: "roto" },
      CTX,
    );
    const payload = h.send.mock.calls[0][0] as Record<string, unknown>;
    expect(payload).not.toHaveProperty("replyTo");
  });
});

describe("puedeEntregarATodos", () => {
  it("falso con el remitente de pruebas de Resend", () => {
    vi.stubEnv("RESEND_FROM_EMAIL", "onboarding@resend.dev");
    expect(puedeEntregarATodos()).toBe(false);
  });

  it("falso con el remitente de pruebas aunque tenga nombre", () => {
    vi.stubEnv("RESEND_FROM_EMAIL", "ObraPro <onboarding@resend.dev>");
    expect(puedeEntregarATodos()).toBe(false);
  });

  it("falso sin clave de Resend", () => {
    vi.stubEnv("RESEND_API_KEY", "");
    delete process.env.RESEND_API_KEY;
    vi.stubEnv("RESEND_FROM_EMAIL", "no-reply@obrapro.cl");
    expect(puedeEntregarATodos()).toBe(false);
  });

  it("falso con la clave de relleno «PENDIENTE»", () => {
    vi.stubEnv("RESEND_API_KEY", "PENDIENTE");
    vi.stubEnv("RESEND_FROM_EMAIL", "no-reply@obrapro.cl");
    expect(puedeEntregarATodos()).toBe(false);
  });

  it("verdadero con clave y dominio propio", () => {
    vi.stubEnv("RESEND_FROM_EMAIL", "OBRA PRO <no-reply@obrapro.cl>");
    expect(puedeEntregarATodos()).toBe(true);
  });

  it("verdadero con clave y sin RESEND_FROM_EMAIL (usa el remitente por defecto de obrapro.cl)", () => {
    expect(puedeEntregarATodos()).toBe(true);
  });

  it("verdadero con SMTP configurado, aunque no haya clave de Resend", () => {
    vi.stubEnv("RESEND_API_KEY", "");
    delete process.env.RESEND_API_KEY;
    vi.stubEnv("RESEND_FROM_EMAIL", "onboarding@resend.dev");
    h.configSmtp.mockReturnValue(SMTP);
    expect(puedeEntregarATodos()).toBe(true);
  });
});
