import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const { send } = vi.hoisted(() => ({ send: vi.fn() }));
vi.mock("resend", () => ({
  Resend: class {
    emails = { send };
  },
}));

import type { CorreoReporte } from "@/lib/domain/asistentes/reporteSemanal";
import { construirHtmlReporte, construirTextoReporte, correoReporteSemanal } from "@/lib/services/email/reporteSemanal";

const BASE: CorreoReporte = {
  destinatarios: ["jefe@obra.cl", "gerente@obra.cl"],
  asunto: "Reporte semanal — Edificio Los Alerces — Semana 42/2026",
  organizacionNombre: "Constructora Demo SpA",
  obraNombre: "Edificio Los Alerces",
  semanaEtiqueta: "Semana 42/2026 · 12-10 al 18-10",
  texto: "El avance real acumulado es 38 % frente a 45 % programado.",
  puntosAtencion: ["El avance real está por debajo del programado."],
  cifras: [
    { etiqueta: "Avance real acumulado", valor: "38 %" },
    { etiqueta: "SPI acumulado", valor: "0,84" },
  ],
  enlace: "https://app.test/dashboard/proyectos/obra-1/asistentes/reporte-semanal?semana=2026-W42",
  borradorSinRevisar: false,
  conIA: false,
};

const ENV = { ...process.env };
beforeEach(() => {
  send.mockReset();
  send.mockResolvedValue({ data: { id: "1" }, error: null });
  process.env.RESEND_API_KEY = "re_test";
  vi.spyOn(console, "error").mockImplementation(() => {});
  vi.spyOn(console, "warn").mockImplementation(() => {});
});
afterEach(() => {
  process.env = { ...ENV };
  vi.restoreAllMocks();
});

describe("contenido del correo", () => {
  it("lleva obra, semana, resumen, puntos, cifras y el enlace al reporte", () => {
    const html = construirHtmlReporte(BASE);
    for (const t of ["Edificio Los Alerces", "Semana 42/2026", "38 % frente a 45 %", "Puntos de atención", "SPI acumulado", "0,84", "Abrir el reporte", BASE.enlace]) {
      expect(html).toContain(t);
    }
    expect(html).not.toContain("borrador generado");
    const txt = construirTextoReporte(BASE);
    expect(txt).toContain("SPI acumulado: 0,84");
    expect(txt).toContain(`Abrir el reporte: ${BASE.enlace}`);
  });

  it("escapa HTML en todo lo que viene de datos (obra, resumen editado, puntos)", () => {
    const html = construirHtmlReporte({
      ...BASE,
      obraNombre: '<img src=x onerror="alert(1)">',
      texto: "<script>alert(1)</script> & más",
      puntosAtencion: ["<b>negrita</b>"],
      enlace: 'https://x.cl/"><script>1</script>',
    });
    expect(html).not.toContain("<script>");
    expect(html).not.toContain("<img src=x");
    expect(html).not.toContain("<b>negrita</b>");
    expect(html).toContain("&lt;script&gt;");
    expect(html).toContain("&amp; más");
  });

  it("avisa cuando es un borrador sin revisar y cuando el texto lo redactó el asistente", () => {
    const html = construirHtmlReporte({ ...BASE, borradorSinRevisar: true, conIA: true });
    expect(html).toContain("Borrador generado automáticamente");
    expect(html).toContain("redactado con ayuda de IA");
    expect(construirTextoReporte({ ...BASE, borradorSinRevisar: true })).toContain("aún no fue revisado");
  });

  it("no adjunta fotos ni enlaces de Storage", () => {
    expect(construirHtmlReporte(BASE)).not.toMatch(/firebasestorage|<img(?![^>]*obrapro-email\.png)/i);
  });
});

describe("envío", () => {
  it("sin RESEND_API_KEY (o con PENDIENTE) no finge: devuelve ok:false y no llama al proveedor", async () => {
    delete process.env.RESEND_API_KEY;
    expect(await correoReporteSemanal.enviar(BASE)).toMatchObject({ ok: false, error: expect.stringMatching(/no está configurado/) });
    process.env.RESEND_API_KEY = "PENDIENTE";
    expect((await correoReporteSemanal.enviar(BASE)).ok).toBe(false);
    expect(send).not.toHaveBeenCalled();
  });

  it("manda un correo por destinatario (nadie ve las direcciones de los demás)", async () => {
    const r = await correoReporteSemanal.enviar(BASE);
    expect(r).toEqual({ ok: true });
    expect(send).toHaveBeenCalledTimes(2);
    expect(send.mock.calls.map((c) => c[0].to)).toEqual(["jefe@obra.cl", "gerente@obra.cl"]);
    expect(send.mock.calls[0][0]).toMatchObject({ subject: BASE.asunto });
  });

  it("si algún destinatario falla, el resultado es ok:false con el conteo y sigue con los demás", async () => {
    send.mockResolvedValueOnce({ data: null, error: { message: "rebote" } }).mockResolvedValueOnce({ data: { id: "2" }, error: null });
    const r = await correoReporteSemanal.enviar(BASE);
    expect(r).toEqual({ ok: false, error: "No se pudo enviar a 1 de 2 destinatarios." });
    expect(send).toHaveBeenCalledTimes(2);
  });

  it("una excepción del proveedor no se propaga ni filtra detalles", async () => {
    // Desde el transporte único (18-nov-2026) una excepción con un destinatario
    // ya no corta el envío a los demás: se cuenta como un fallo más.
    send.mockRejectedValue(new Error("clave re_test inválida"));
    const r = await correoReporteSemanal.enviar(BASE);
    expect(r).toEqual({ ok: false, error: "No se pudo enviar a 2 de 2 destinatarios." });
    expect(JSON.stringify(r)).not.toContain("re_test");
  });
});
