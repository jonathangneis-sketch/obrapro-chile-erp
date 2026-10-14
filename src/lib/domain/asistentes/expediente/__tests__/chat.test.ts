import { describe, expect, it } from "vitest";
import { historialParaModelo, MAX_BYTES_CHAT, recortarChat, ultimaPregunta } from "../chat";
import type { MensajeChat, RespuestaExpediente } from "../tipos";

const RESP: RespuestaExpediente = {
  afirmaciones: [{ texto: "El radier es de 10 cm.", citas: [], estado: "verificada" }],
  noEncontrado: ["No encontré la armadura."],
  seguimientoSugerido: null,
  resumen: { totalCitas: 0, verificadas: 0, noVerificadas: 0 },
  alcance: { consultados: [], excluidos: [] },
};

const q = (id: string, texto: string): MensajeChat => ({ id, rol: "usuario", tipo: "pregunta", texto, creadoEn: "t" });
const a = (id: string): MensajeChat => ({ id, rol: "asistente", tipo: "respuesta", respuesta: RESP, creadoEn: "t", modelo: "m", desdeCache: false });

describe("recortarChat", () => {
  it("conserva los últimos N mensajes", () => {
    const ms = [q("1", "a"), a("2"), q("3", "b"), a("4"), q("5", "c"), a("6")];
    expect(recortarChat(ms, 4).map((m) => m.id)).toEqual(["3", "4", "5", "6"]);
  });
  it("nunca empieza por una respuesta huérfana", () => {
    const ms = [q("1", "a"), a("2"), q("3", "b"), a("4")];
    expect(recortarChat(ms, 3).map((m) => m.id)).toEqual(["3", "4"]);
  });
  it("suelta los más viejos si el chat pesa demasiado", () => {
    const grande = "x".repeat(MAX_BYTES_CHAT / 2);
    const ms = [q("1", grande), a("2"), q("3", grande), a("4"), q("5", "corta"), a("6")];
    const r = recortarChat(ms, 12);
    expect(JSON.stringify(r).length).toBeLessThanOrEqual(MAX_BYTES_CHAT);
    expect(r.at(-1)?.id).toBe("6");
  });
  it("vacío → vacío", () => expect(recortarChat([], 12)).toEqual([]));
});

describe("historialParaModelo", () => {
  it("resume los últimos 4 mensajes como texto", () => {
    const h = historialParaModelo([q("1", "espesor del radier"), a("2")]);
    expect(h).toContain("Usuario: espesor del radier");
    expect(h).toContain("Asistente: El radier es de 10 cm.");
    expect(h).toContain("No encontrado: No encontré la armadura.");
  });
  it("sin mensajes → null; recorta mensajes largos", () => {
    expect(historialParaModelo([])).toBeNull();
    const h = historialParaModelo([q("1", "z".repeat(5_000))]) ?? "";
    expect(h.length).toBeLessThan(700);
  });
  it("incluye comparaciones", () => {
    const comp: MensajeChat = {
      id: "c",
      rol: "asistente",
      tipo: "comparacion",
      comparacion: { contradicciones: [], noEncontrado: [], seguimientoSugerido: null, resumen: { totalCitas: 0, verificadas: 0, noVerificadas: 0 }, alcance: { consultados: [], excluidos: [] } },
      creadoEn: "t",
      modelo: null,
      desdeCache: false,
    };
    expect(historialParaModelo([comp])).toContain("sin contradicciones");
  });
});

describe("ultimaPregunta", () => {
  it("devuelve la última pregunta del usuario", () => {
    expect(ultimaPregunta([q("1", "uno"), a("2"), q("3", "dos"), a("4")])).toBe("dos");
    expect(ultimaPregunta([])).toBeNull();
    expect(ultimaPregunta([a("1")])).toBeNull();
  });
});
