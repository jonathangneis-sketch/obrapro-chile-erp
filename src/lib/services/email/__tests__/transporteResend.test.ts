import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

/**
 * Transporte único de correo: reintentos solo ante fallas transitorias,
 * bitácora de cada envío y aviso cuando un correo no sale.
 */
const h = vi.hoisted(() => ({
  send: vi.fn(),
  construido: vi.fn(),
  abrir: vi.fn(async () => "reg-1" as string | null),
  cerrar: vi.fn(async () => undefined),
  aviso: vi.fn(async () => ({ alertaNueva: true, correoEnviado: true })),
}));

vi.mock("resend", () => ({
  Resend: class {
    emails = { send: (...a: unknown[]) => h.send(...a) };
    constructor(clave: string) {
      h.construido(clave);
    }
  },
}));
vi.mock("../bitacoraCorreos", () => ({
  abrirRegistroCorreo: h.abrir,
  cerrarRegistroCorreo: h.cerrar,
}));
vi.mock("@/lib/services/avisoFallos", () => ({ avisarFalla: h.aviso }));

import {
  direccionPlausible,
  dominioDelRemitente,
  enviarPorResend,
  EVENTO_AVISO_SISTEMA,
  remitente,
  remitenteEsDePrueba,
  setEsperaParaTests,
  type ContextoCorreo,
  type MensajeCorreo,
} from "../transporteResend";

const MENSAJE: MensajeCorreo = {
  from: "ObraPro <rrhh@obrapro.cl>",
  to: "ana@correo.cl",
  subject: "Tu liquidación",
  html: "<p>hola</p>",
};
const CTX: ContextoCorreo = {
  etiqueta: "email:prueba",
  evento: "liquidacion_emitida",
  destinatarioTipo: "trabajador",
  organizationId: "org-1",
};
const esperas: number[] = [];

beforeEach(() => {
  vi.clearAllMocks();
  esperas.length = 0;
  setEsperaParaTests(async (ms) => {
    esperas.push(ms);
  });
  vi.stubEnv("RESEND_API_KEY", "re_clave");
  vi.stubEnv("RESEND_FROM_EMAIL", "");
  delete process.env.RESEND_FROM_EMAIL;
  h.send.mockResolvedValue({ data: { id: "msg_1" }, error: null });
  vi.spyOn(console, "warn").mockImplementation(() => {});
  vi.spyOn(console, "error").mockImplementation(() => {});
});
afterEach(() => {
  setEsperaParaTests(null);
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

describe("enviarPorResend — camino feliz", () => {
  it("envía una vez, devuelve el id y deja la bitácora abierta y cerrada como enviado", async () => {
    const r = await enviarPorResend(MENSAJE, CTX);
    expect(r).toEqual({ ok: true, messageId: "msg_1", intentos: 1 });
    expect(h.send).toHaveBeenCalledTimes(1);
    expect(h.send.mock.calls[0]).toHaveLength(1); // sin opciones extra si no hay clave de idempotencia
    expect(h.abrir).toHaveBeenCalledWith(
      expect.objectContaining({
        evento: "liquidacion_emitida",
        destinatario: "ana@correo.cl",
        organizationId: "org-1",
        conAdjunto: false,
      }),
    );
    expect(h.cerrar).toHaveBeenCalledWith("reg-1", expect.objectContaining({ estado: "enviado", proveedorId: "msg_1", intentos: 1 }));
    expect(h.aviso).not.toHaveBeenCalled();
  });

  it("la bitácora no guarda el cuerpo del correo (dato personal)", async () => {
    await enviarPorResend({ ...MENSAJE, html: "<p>RUT 12.345.678-9, sueldo $900.000</p>" }, CTX);
    const datos = JSON.stringify((h.abrir.mock.calls[0] as unknown[])[0]);
    expect(datos).not.toContain("12.345.678-9");
    expect(datos).not.toContain("900.000");
  });

  it("con clave de idempotencia la pasa a Resend como opción", async () => {
    await enviarPorResend(MENSAJE, { ...CTX, claveIdempotencia: "liq:1:ana" });
    expect(h.send.mock.calls[0][1]).toEqual({ idempotencyKey: "liq:1:ana" });
  });

  it("varios destinatarios van en un solo envío y quedan juntos en la bitácora", async () => {
    await enviarPorResend({ ...MENSAJE, to: ["a@x.cl", "b@x.cl"] }, CTX);
    expect(h.send.mock.calls[0][0].to).toEqual(["a@x.cl", "b@x.cl"]);
    expect(h.abrir).toHaveBeenCalledWith(expect.objectContaining({ destinatario: "a@x.cl, b@x.cl" }));
  });

  it("aceptado sin identificador cuenta como enviado (reintentar podría duplicarlo)", async () => {
    h.send.mockResolvedValue({ data: null, error: null });
    const r = await enviarPorResend(MENSAJE, CTX);
    expect(r).toEqual({ ok: true, messageId: undefined, intentos: 1 });
    expect(h.cerrar).toHaveBeenCalledWith("reg-1", expect.objectContaining({ estado: "enviado", proveedorId: null }));
  });
});

describe("enviarPorResend — sin poder enviar (no llama al proveedor)", () => {
  it.each([["sin clave", ""], ["clave PENDIENTE", "PENDIENTE"]])("%s: ok:false, registrado y avisado", async (_n, clave) => {
    vi.stubEnv("RESEND_API_KEY", clave);
    const r = await enviarPorResend(MENSAJE, CTX);
    expect(r).toMatchObject({ ok: false, motivo: "sin_clave", intentos: 0, permanente: true });
    expect(h.construido).not.toHaveBeenCalled();
    expect(h.cerrar).toHaveBeenCalledWith("reg-1", expect.objectContaining({ estado: "fallido", motivo: "sin_clave" }));
    expect(h.aviso).toHaveBeenCalledTimes(1);
  });

  it.each(["", "undefined", "sin-arroba", "@correo.cl", "ana@"])("destinatario «%s»: no se gasta una llamada", async (to) => {
    const r = await enviarPorResend({ ...MENSAJE, to }, CTX);
    expect(r).toMatchObject({ ok: false, motivo: "destinatario_invalido" });
    expect(h.send).not.toHaveBeenCalled();
  });

  it("una lista vacía de destinatarios tampoco se envía", async () => {
    const r = await enviarPorResend({ ...MENSAJE, to: [] }, CTX);
    expect(r).toMatchObject({ ok: false, motivo: "destinatario_invalido" });
    expect(h.send).not.toHaveBeenCalled();
  });
});

describe("enviarPorResend — reintentos solo ante fallas transitorias", () => {
  it("límite de tasa y luego éxito: reintenta con espera creciente", async () => {
    h.send
      .mockResolvedValueOnce({ data: null, error: { name: "rate_limit_exceeded", message: "Too many requests" } })
      .mockResolvedValueOnce({ data: { id: "msg_2" }, error: null });
    const r = await enviarPorResend(MENSAJE, CTX);
    expect(r).toEqual({ ok: true, messageId: "msg_2", intentos: 2 });
    expect(esperas).toEqual([400]);
    expect(h.aviso).not.toHaveBeenCalled();
  });

  it("red cortada tres veces: se rinde, lo registra como error del proveedor y avisa", async () => {
    h.send.mockRejectedValue(new Error("socket hang up"));
    const r = await enviarPorResend(MENSAJE, CTX);
    expect(r).toMatchObject({ ok: false, motivo: "error_proveedor", intentos: 3, permanente: false });
    expect(h.send).toHaveBeenCalledTimes(3);
    expect(esperas).toEqual([400, 1200]);
    expect(h.cerrar).toHaveBeenCalledWith("reg-1", expect.objectContaining({ estado: "fallido", intentos: 3 }));
    expect(h.aviso).toHaveBeenCalledTimes(1);
  });

  it("un rechazo permanente no se reintenta", async () => {
    h.send.mockResolvedValue({ data: null, error: { name: "validation_error", message: "Invalid `to` field" } });
    const r = await enviarPorResend(MENSAJE, CTX);
    expect(r).toMatchObject({ ok: false, motivo: "rechazado", intentos: 1, error: "Invalid `to` field" });
    expect(h.send).toHaveBeenCalledTimes(1);
    expect(esperas).toEqual([]);
  });

  it("una excepción que no es de red tampoco se reintenta", async () => {
    h.send.mockRejectedValue(new Error("Unexpected token < in JSON"));
    const r = await enviarPorResend(MENSAJE, CTX);
    expect(r).toMatchObject({ ok: false, motivo: "rechazado", intentos: 1 });
    expect(h.send).toHaveBeenCalledTimes(1);
  });
});

describe("enviarPorResend — remitente de pruebas de Resend", () => {
  it("el 403 de «solo a tu propio correo» se nombra y el aviso dice cómo arreglarlo", async () => {
    h.send.mockResolvedValue({
      data: null,
      error: {
        name: "validation_error",
        statusCode: 403,
        message:
          "You can only send testing emails to your own email address (dueno@gmail.com). To send emails to other recipients, please verify a domain at resend.com/domains",
      },
    });
    const r = await enviarPorResend({ ...MENSAJE, from: "ObraPro <onboarding@resend.dev>" }, CTX);
    expect(r).toMatchObject({ ok: false, motivo: "remitente_de_prueba", intentos: 1, permanente: true });
    const falla = (h.aviso.mock.calls[0] as unknown[])[0] as { origen: string; detalle: string[] };
    expect(falla.origen).toBe("correo");
    expect(falla.detalle.join(" ")).toMatch(/RESEND_FROM_EMAIL/);
    expect(falla.detalle.join(" ")).toMatch(/resend\.com\/domains/);
  });

  it("el propio correo de aviso que falla no se avisa a sí mismo", async () => {
    h.send.mockResolvedValue({ data: null, error: { name: "validation_error", message: "Invalid" } });
    const r = await enviarPorResend(MENSAJE, { ...CTX, evento: EVENTO_AVISO_SISTEMA });
    expect(r.ok).toBe(false);
    expect(h.aviso).not.toHaveBeenCalled();
  });

  it("si el aviso mismo revienta, el resultado igual vuelve (nunca lanza)", async () => {
    h.aviso.mockRejectedValueOnce(new Error("Firestore caído"));
    h.send.mockResolvedValue({ data: null, error: { name: "validation_error", message: "Invalid" } });
    await expect(enviarPorResend(MENSAJE, CTX)).resolves.toMatchObject({ ok: false });
  });
});

describe("remitente y utilidades", () => {
  it("remitente: la preferida, luego RESEND_FROM_EMAIL y al final el valor por defecto", () => {
    expect(remitente()).toBe("ObraPro <no-reply@obrapro.cl>");
    expect(remitente(undefined, "X <x@obrapro.cl>")).toBe("X <x@obrapro.cl>");
    vi.stubEnv("RESEND_FROM_EMAIL", "General <g@obrapro.cl>");
    expect(remitente()).toBe("General <g@obrapro.cl>");
    expect(remitente("Sueldos <s@obrapro.cl>")).toBe("Sueldos <s@obrapro.cl>");
    expect(remitente("")).toBe("General <g@obrapro.cl>");
    vi.stubEnv("RESEND_FROM_EMAIL", "PENDIENTE");
    expect(remitente()).toBe("ObraPro <no-reply@obrapro.cl>");
  });

  it("detecta el remitente de pruebas", () => {
    expect(remitenteEsDePrueba("ObraPro <onboarding@resend.dev>")).toBe(true);
    expect(remitenteEsDePrueba("ObraPro <rrhh@obrapro.cl>")).toBe(false);
  });

  it("dominio del remitente, con o sin nombre visible", () => {
    expect(dominioDelRemitente("ObraPro <RRHH@ObraPro.cl>")).toBe("obrapro.cl");
    expect(dominioDelRemitente("avisos@mail.empresa.cl")).toBe("mail.empresa.cl");
    expect(dominioDelRemitente("sin dominio")).toBeNull();
  });

  it("direccionPlausible es laxa a propósito: solo frena lo que con certeza no es correo", () => {
    expect(direccionPlausible("ana@correo.cl")).toBe(true);
    expect(direccionPlausible('x"><img src=x>@correo.cl')).toBe(true);
    expect(direccionPlausible(null)).toBe(false);
    expect(direccionPlausible("null")).toBe(false);
  });
});
