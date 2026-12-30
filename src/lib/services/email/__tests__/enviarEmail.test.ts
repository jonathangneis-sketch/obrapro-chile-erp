import { describe, expect, it, vi, beforeEach } from "vitest";

const h = vi.hoisted(() => ({ enviar: vi.fn() }));
vi.mock("../transporteResend", async (importOriginal) => {
  const real = await importOriginal<typeof import("../transporteResend")>();
  return { ...real, enviarPorResend: h.enviar };
});

import { enviarEmail, textoDesdeHtml } from "../enviarEmail";
import { claveDelDia } from "../transporteResend";
import { renderCorreo } from "../plantillaCorreo";

beforeEach(() => {
  h.enviar.mockReset().mockResolvedValue({ ok: true, messageId: "m1", intentos: 1 });
});

describe("enviarEmail — texto plano y duplicados", () => {
  it("deriva el texto plano del HTML cuando no se entrega", async () => {
    const { html } = renderCorreo({
      titulo: "Hay 2 alertas",
      parrafos: ["Revisa **tu panel** hoy."],
      boton: { texto: "Abrir el panel", url: "https://app.obrapro.cl/dashboard?a=1&b=2" },
      origen: "https://app.obrapro.cl",
    });
    await enviarEmail("ana@empresa.cl", "Asunto", html, "prueba", { claveIdempotencia: "clave-1" });
    const [mensaje, contexto] = h.enviar.mock.calls[0];
    expect(mensaje.text).toContain("Hay 2 alertas");
    expect(mensaje.text).toContain("Revisa tu panel hoy.");
    expect(mensaje.text).toContain("Abrir el panel (https://app.obrapro.cl/dashboard?a=1&b=2)");
    expect(mensaje.text).not.toMatch(/<[a-z]/i);
    expect(mensaje.text).not.toContain("prefers-color-scheme");
    expect(contexto.claveIdempotencia).toBe("clave-1");
  });

  it("respeta el texto plano que se le pasa", async () => {
    await enviarEmail("ana@empresa.cl", "Asunto", "<p>x</p>", "prueba", { texto: "propio" });
    expect(h.enviar.mock.calls[0][0].text).toBe("propio");
  });

  it("textoDesdeHtml decodifica entidades y no deja líneas en blanco repetidas", () => {
    expect(textoDesdeHtml("<p>Muñoz &amp; Hijos</p><p></p><p></p><p>Fin</p>")).toBe("Muñoz & Hijos\n\nFin");
  });
});

describe("claveDelDia", () => {
  it("es estable el mismo día, distinta por destinatario y no deja el correo a la vista", () => {
    const a = claveDelDia("cobranza", "org1", "ana@empresa.cl");
    expect(a).toBe(claveDelDia("cobranza", "org1", "ANA@empresa.cl "));
    expect(a).not.toBe(claveDelDia("cobranza", "org1", "pedro@empresa.cl"));
    expect(a.startsWith("cobranza/")).toBe(true);
    expect(a).not.toContain("ana@");
  });

  it("cambia de un día a otro (hora de Chile)", () => {
    vi.useFakeTimers();
    try {
      vi.setSystemTime(new Date("2026-12-30T12:00:00Z"));
      const hoy = claveDelDia("plazos", "org1");
      vi.setSystemTime(new Date("2026-12-31T12:00:00Z"));
      expect(claveDelDia("plazos", "org1")).not.toBe(hoy);
    } finally {
      vi.useRealTimers();
    }
  });
});
