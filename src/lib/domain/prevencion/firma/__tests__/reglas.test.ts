import { describe, expect, it } from "vitest";
import { PLANTILLAS_BASE, NOTA_TIPO } from "../plantillas";
import {
  textoImprimible, calcularFaltantes, enmascararRut, ErrorFirma, jsonCanonico, leerEntradaSesion, leerTrazo, textoConsentimiento, trazoARutaSvg,
} from "../reglas";
import { TIPOS_SESION } from "../tipos";

const HOY = "2026-12-30";
const base = { proyectoId: "o1", tipo: "charla", titulo: "Altura", contenido: "Arnés", relator: "Ana", fecha: HOY };
const leer = (c: Record<string, unknown> = {}, doc = false) => leerEntradaSesion({ ...base, ...c }, HOY, doc);

describe("leerEntradaSesion", () => {
  it("acepta lo mínimo y completa los valores por defecto", () => {
    expect(leer()).toMatchObject({ horasVigencia: 12, duracionMin: 0, tarea: null, trabajadorIds: [], externos: [], epp: [] });
  });
  it.each([
    [{ proyectoId: "a/b" }], [{ tipo: "otro" }], [{ titulo: " " }], [{ relator: "" }], [{ contenido: "" }], [{ contenido: "x".repeat(12_001) }],
    [{ fecha: "2026-12-31" }], [{ fecha: "2026-02-30" }], [{ duracionMin: -1 }], [{ duracionMin: 1.5 }], [{ horasVigencia: 999 }],
    [{ externos: [{ nombre: "Luis", rut: "1-9" }] }], [{ externos: [{ nombre: "", rut: "12345678-5" }] }],
    [{ epp: [{ bodegaItemId: "x", cantidadPorPersona: 1 }] }],
    [{ tipo: "entrega_epp", epp: [{ bodegaItemId: "x", cantidadPorPersona: 0 }] }],
    [{ tipo: "entrega_epp", epp: [{ bodegaItemId: "x", cantidadPorPersona: 1 }, { bodegaItemId: "x", cantidadPorPersona: 2 }] }],
    [{ trabajadorIds: Array.from({ length: 301 }, (_, i) => `t${i}`) }],
  ])("rechaza %j", (c) => {
    expect(() => leer(c)).toThrow(ErrorFirma);
  });
  it("con PDF el contenido escrito es opcional, y un cuerpo que no es objeto es 400", () => {
    expect(leer({ contenido: "" }, true).contenido).toBe("");
    for (const c of [null, "x", 3]) expect(() => leerEntradaSesion(c, HOY, false)).toThrow(expect.objectContaining({ status: 400 }));
  });
});

describe("trazo", () => {
  it("recorta al recuadro, redondea y dibuja la ruta", () => {
    const t = leerTrazo([[[-5, 10.4], [1200, 900]], [[500, 200]]]);
    expect(t).toEqual([[[0, 10], [1000, 400]], [[500, 200]]]);
    expect(trazoARutaSvg(t)).toBe("M0 10L1000 400M500 200l1 0");
  });
  it.each([[null], [[]], [[[[1, 1]]]], [[[[NaN, 1], [500, 1]]]], [Array.from({ length: 61 }, () => [[0, 0], [900, 0]])], [[Array.from({ length: 4001 }, (_, i) => [i % 1000, 1])]]])(
    "rechaza un trazo inválido o demasiado corto", (t) => {
      expect(() => leerTrazo(t)).toThrow(ErrorFirma);
    });
});

describe("huella y RUT", () => {
  it("el orden de las claves no cambia el texto; un valor sí", () => {
    expect(jsonCanonico({ b: 1, a: [{ d: null, c: "ñ" }] })).toBe(jsonCanonico({ a: [{ c: "ñ", d: null }], b: 1 }));
    expect(jsonCanonico({ a: 1 })).not.toBe(jsonCanonico({ a: "1" }));
  });
  it("enmascara dejando solo el final", () => {
    expect(enmascararRut("123456785")).toBe("••.•••.678-5");
    expect(enmascararRut("7654321-6")).toBe("•.•••.321-6");
  });
  it("faltan quienes no firmaron ni se negaron, aunque el RUT venga con otro formato", () => {
    const p = (rut: string) => ({ trabajadorId: null, rut, nombre: rut, empresa: null });
    expect(calcularFaltantes([p("123456785"), p("150000009")], [{ rut: "12.345.678-5" }])).toEqual([p("150000009")]);
  });
});

describe("textoImprimible", () => {
  it("deja lo que la fuente del PDF dibuja y convierte o quita el resto", () => {
    expect(textoImprimible("Niño ≤ 5 m → «alto» – 20 °C, m², ½", 99)).toBe("Niño <= 5 m -> «alto» – 20 °C, m², ½");
    expect(textoImprimible("✅ Casco 👷‍♂️ ⚠️ Łukasz Šimić", 99)).toBe("• Casco   Lukasz Simic");
    expect(textoImprimible("a\r\nb\u0000\u0007", 99)).toBe("a\nb");
    expect(textoImprimible(5, 9)).toBe("");
  });
  it("las plantillas ya vienen imprimibles", () => {
    for (const p of PLANTILLAS_BASE) expect(textoImprimible(p.contenido, 99_999)).toBe(p.contenido.trim());
  });
});

describe("textos", () => {
  it("cada tipo tiene plantilla, nota y consentimiento propios", () => {
    expect(new Set(TIPOS_SESION.map(textoConsentimiento)).size).toBe(TIPOS_SESION.length);
    for (const t of TIPOS_SESION) {
      expect(NOTA_TIPO[t]).toBeTruthy();
      expect(PLANTILLAS_BASE.some((p) => p.tipo === t)).toBe(true);
    }
    expect(new Set(PLANTILLAS_BASE.map((p) => p.id)).size).toBe(PLANTILLAS_BASE.length);
  });
  it("la plantilla de capacitación respeta las 8 horas y la de uso de EPP, 1 hora (DS 44)", () => {
    const min = (id: string) => PLANTILLAS_BASE.find((p) => p.id === id)!.duracionMin;
    expect(min("base-capacitacion")).toBeGreaterThanOrEqual(480);
    expect(min("base-uso-epp")).toBeGreaterThanOrEqual(60);
  });
});
