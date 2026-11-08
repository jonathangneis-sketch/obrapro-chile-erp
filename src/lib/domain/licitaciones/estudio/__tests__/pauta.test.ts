import { describe, expect, it } from "vitest";
import { evaluarOfertas, notaCriterio, validarPauta, type CriterioPauta, type Pauta } from "../pauta";

const precio: CriterioPauta = {
  id: "precio", nombre: "Precio", ponderacion: 60, formula: "PROPORCIONAL", sentido: "MENOR_ES_MEJOR", notaMaxima: 100, esPrecio: true,
};
const tecnico: CriterioPauta = { id: "tec", nombre: "Técnico", ponderacion: 40, formula: "MANUAL", notaMaxima: 100 };
const pauta: Pauta = { criterios: [precio, tecnico] };

describe("validarPauta", () => {
  it("acepta una pauta que suma 100", () => expect(validarPauta(pauta)).toEqual([]));
  it("avisa si no suma 100", () => {
    const p = validarPauta({ criterios: [{ ...precio, ponderacion: 50 }, tecnico] });
    expect(p[0].mensaje).toContain("90");
  });
  it("exige sentido salvo en MANUAL", () => {
    const p = validarPauta({ criterios: [{ ...precio, sentido: undefined }, tecnico] });
    expect(p.some((x) => x.criterioId === "precio")).toBe(true);
  });
  it("detecta tramos superpuestos y notas fuera de escala", () => {
    const c: CriterioPauta = {
      id: "plazo", nombre: "Plazo", ponderacion: 100, formula: "TRAMOS", sentido: "MENOR_ES_MEJOR", notaMaxima: 10,
      tramos: [{ desde: 0, hasta: 60, nota: 10 }, { desde: 50, hasta: 90, nota: 11 }],
    };
    const m = validarPauta({ criterios: [c] }).map((x) => x.mensaje).join(" ");
    expect(m).toContain("superpuestos");
    expect(m).toContain("fuera de escala");
  });
  it("tramos por razón exigen referencia", () => {
    const c: CriterioPauta = {
      id: "p", nombre: "P", ponderacion: 100, formula: "TRAMOS", sentido: "MENOR_ES_MEJOR", notaMaxima: 100,
      baseTramos: "RAZON_REFERENCIA", tramos: [{ desde: 0, hasta: Infinity, nota: 100 }],
    };
    expect(validarPauta({ criterios: [c] }).some((x) => x.mensaje.includes("referencia"))).toBe(true);
  });
});

describe("notaCriterio", () => {
  it("proporcional menor es mejor: mínimo ÷ precio", () => {
    expect(notaCriterio(precio, 120, [100, 120, 150])).toBeCloseTo(83.333, 2);
    expect(notaCriterio(precio, 100, [100, 120, 150])).toBe(100);
  });
  it("proporcional mayor es mejor: valor ÷ máximo", () => {
    const c: CriterioPauta = { ...precio, sentido: "MAYOR_ES_MEJOR" };
    expect(notaCriterio(c, 50, [50, 100])).toBe(50);
  });
  it("lineal interpola entre la peor y la mejor", () => {
    const c: CriterioPauta = { ...precio, formula: "LINEAL" };
    expect(notaCriterio(c, 100, [100, 200])).toBe(100);
    expect(notaCriterio(c, 200, [100, 200])).toBe(0);
    expect(notaCriterio(c, 150, [100, 200])).toBe(50);
    expect(notaCriterio(c, 100, [100])).toBe(100);
  });
  it("tramos sobre razón con referencia", () => {
    const c: CriterioPauta = {
      ...precio, formula: "TRAMOS", baseTramos: "RAZON_REFERENCIA", referencia: 1000,
      tramos: [{ desde: 0, hasta: 0.9, nota: 100 }, { desde: 0.9, hasta: 1.0001, nota: 60 }, { desde: 1.0001, hasta: Infinity, nota: 0 }],
    };
    expect(notaCriterio(c, 850, [])).toBe(100);
    expect(notaCriterio(c, 900, [])).toBe(60);
    expect(notaCriterio(c, 1100, [])).toBe(0);
  });
  it("manual se limita a la escala", () => {
    expect(notaCriterio(tecnico, 120, [])).toBe(100);
    expect(notaCriterio(tecnico, -5, [])).toBe(0);
  });
  it("valores inválidos dan 0", () => {
    expect(notaCriterio(precio, Number.NaN, [100])).toBe(0);
    expect(notaCriterio(precio, 0, [100])).toBe(0);
  });
});

describe("evaluarOfertas", () => {
  it("pondera y ordena", () => {
    const r = evaluarOfertas(pauta, [
      { id: "a", valores: { precio: 100, tec: 70 } },
      { id: "b", valores: { precio: 125, tec: 100 } },
    ]);
    // a: 60*1 + 40*0.7 = 88 ; b: 60*0.8 + 40*1 = 88
    expect(r[0].total).toBeCloseTo(88, 6);
    expect(r[1].total).toBeCloseTo(88, 6);
    expect(r[0].lugar).toBe(1);
    expect(r[1].lugar).toBe(1);
  });
  it("el precio mínimo no siempre gana si la técnica pesa", () => {
    const r = evaluarOfertas(pauta, [
      { id: "barata", valores: { precio: 100, tec: 40 } },
      { id: "buena", valores: { precio: 110, tec: 100 } },
    ]);
    expect(r.find((x) => x.ofertaId === "buena")!.lugar).toBe(1);
  });
});
