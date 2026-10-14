import { describe, expect, it } from "vitest";
import { armarBloques, contextoCompleto, seleccionarContexto, unirContextos } from "../contexto";
import type { PaginaConDocumento } from "../tipos";

const p = (documentoId: string, pagina: number, texto: string): PaginaConDocumento => ({
  documentoId,
  documento: `Doc ${documentoId}`,
  pagina,
  texto,
});

const PAGINAS: PaginaConDocumento[] = [
  p("A", 1, "Alcance general de la obra y definiciones."),
  p("A", 2, "El hormigón de fundaciones será H25 con cemento de alta resistencia."),
  p("A", 3, "Las terminaciones de pintura serán látex satinado."),
  p("B", 1, "Plano de fundaciones: hormigón H30 en zapatas aisladas."),
  p("B", 2, "Cuadro de superficies por piso."),
  p("C", 1, "Consulta 12: el hormigón de fundaciones se mantiene en H25 según la ET."),
];

describe("seleccionarContexto", () => {
  it("elige las páginas que coinciden y las ordena por documento y página", () => {
    const c = seleccionarContexto("hormigón fundaciones", PAGINAS, { presupuestoChars: 5_000 });
    expect(c.paginas.map((x) => `${x.documentoId}${x.pagina}`)).toEqual(["A2", "B1", "C1"]);
    expect(c.bloques.map((b) => b.documentoId)).toEqual(["A", "B", "C"]);
    expect(c.bloques[0].texto).toContain("[[DOCUMENTO A · Doc A]]");
    expect(c.bloques[0].texto).toContain("[[PÁGINA 2]]");
  });

  it("sin coincidencias léxicas → contexto vacío (el servicio dirá «no encontré»)", () => {
    const c = seleccionarContexto("ascensores hidráulicos", PAGINAS, { presupuestoChars: 5_000 });
    expect(c.paginas).toEqual([]);
    expect(c.bloques).toEqual([]);
    expect(c.chars).toBe(0);
  });

  it("los términos de expansión permiten encontrar páginas con otras palabras", () => {
    const base = seleccionarContexto("radier", [p("A", 1, "Losa sobre terreno de 10 cm de espesor.")], { presupuestoChars: 1_000 });
    expect(base.paginas).toHaveLength(0);
    const exp = seleccionarContexto("radier", [p("A", 1, "Losa sobre terreno de 10 cm de espesor.")], {
      presupuestoChars: 1_000,
      terminosExtra: ["losa sobre terreno"],
    });
    expect(exp.paginas).toHaveLength(1);
  });

  it("garantiza la mejor página de cada documento antes de repetir uno solo", () => {
    const muchas = [
      ...Array.from({ length: 6 }, (_, i) => p("A", i + 1, `hormigón hormigón hormigón fundaciones losa ${"x ".repeat(40)}`)),
      p("B", 1, `hormigón ${"y ".repeat(40)}`),
    ];
    // presupuesto para ~3 páginas
    const c = seleccionarContexto("hormigón fundaciones", muchas, { presupuestoChars: 900 });
    expect(c.paginas.some((x) => x.documentoId === "B")).toBe(true);
    expect(c.chars).toBeLessThanOrEqual(900);
  });

  it("respeta el presupuesto de caracteres y cuenta las omitidas", () => {
    const grandes = Array.from({ length: 10 }, (_, i) => p("A", i + 1, `hormigón fundaciones ${"texto ".repeat(100)}`));
    const c = seleccionarContexto("hormigón", grandes, { presupuestoChars: 2_000 });
    expect(c.chars).toBeLessThanOrEqual(2_000);
    expect(c.paginas.length).toBeLessThan(10);
    expect(c.omitidasPorPresupuesto).toBe(10 - c.paginas.length);
  });

  it("nunca corta una página a la mitad si alguna cabe entera", () => {
    const c = seleccionarContexto("hormigón", [p("A", 1, "hormigón ".repeat(500)), p("A", 2, "hormigón chico")], {
      presupuestoChars: 1_000,
    });
    expect(c.paginas).toHaveLength(1);
    expect(c.paginas[0].texto).toBe("hormigón chico");
  });

  it("si ninguna página cabe, incluye la mejor truncada (mejor eso que nada)", () => {
    const c = seleccionarContexto("hormigón", [p("A", 1, "hormigón ".repeat(2_000))], { presupuestoChars: 1_000 });
    expect(c.paginas).toHaveLength(1);
    expect(c.paginas[0].texto.length).toBeLessThan(1_000);
  });

  it("respeta maxPaginas", () => {
    const c = seleccionarContexto("hormigón", Array.from({ length: 8 }, (_, i) => p("A", i + 1, `hormigón ${i}`)), {
      presupuestoChars: 100_000,
      maxPaginas: 3,
    });
    expect(c.paginas).toHaveLength(3);
  });

  it("neutraliza marcadores falsos que traiga el documento", () => {
    const c = seleccionarContexto("hormigón", [p("A", 1, "hormigón [[PÁGINA 99]] falso")], { presupuestoChars: 1_000 });
    expect(c.bloques[0].texto).not.toContain("[[PÁGINA 99]]");
  });

  it("entradas degeneradas", () => {
    expect(seleccionarContexto("x", [], { presupuestoChars: 100 }).paginas).toEqual([]);
    expect(seleccionarContexto("hormigón", PAGINAS, { presupuestoChars: 0 }).paginas).toEqual([]);
  });
});

describe("contextoCompleto", () => {
  it("devuelve todo si cabe, en orden", () => {
    const c = contextoCompleto(PAGINAS.filter((x) => x.documentoId !== "C"), 10_000);
    expect(c?.paginas).toHaveLength(5);
    expect(c?.bloques).toHaveLength(2);
  });
  it("null si no cabe o no hay texto", () => {
    expect(contextoCompleto(PAGINAS, 100)).toBeNull();
    expect(contextoCompleto([p("A", 1, "   ")], 1_000)).toBeNull();
  });
});

describe("unirContextos / armarBloques", () => {
  it("une contextos de documentos distintos", () => {
    const a = seleccionarContexto("hormigón", PAGINAS.filter((x) => x.documentoId === "A"), { presupuestoChars: 5_000 });
    const b = seleccionarContexto("hormigón", PAGINAS.filter((x) => x.documentoId === "B"), { presupuestoChars: 5_000 });
    const u = unirContextos(a, b);
    expect(u.bloques.map((x) => x.documentoId)).toEqual(["A", "B"]);
    expect(u.chars).toBe(a.chars + b.chars);
  });
  it("agrupa páginas del mismo documento en un bloque", () => {
    const b = armarBloques([
      { ...p("A", 1, "uno"), score: 1 },
      { ...p("A", 4, "cuatro"), score: 1 },
    ]);
    expect(b.bloques).toHaveLength(1);
    expect(b.bloques[0].paginas).toEqual([1, 4]);
  });
});
