import { createHash } from "node:crypto";
import { describe, expect, it } from "vitest";
import { armarCifras, congelar, serializarCanonico, textoCanonicoCifras, verificarIntegridad } from "..";
import { entradaCompleta } from "./fixtures";

const sha = (t: string) => createHash("sha256").update(t).digest("hex");

describe("snapshot inmutable", () => {
  it("la serialización canónica ignora el orden de las claves y los undefined", () => {
    expect(serializarCanonico({ b: 1, a: { d: 2, c: undefined } })).toBe(serializarCanonico({ a: { d: 2 }, b: 1 }));
    expect(serializarCanonico({ x: [3, { b: 1, a: 2 }] })).toBe('{"x":[3,{"a":2,"b":1}]}');
  });

  it("el mismo reporte da el mismo hash y cualquier cambio lo rompe", () => {
    const c = armarCifras(entradaCompleta());
    const h = sha(textoCanonicoCifras(c));
    expect(verificarIntegridad(armarCifras(entradaCompleta()), h, sha)).toBe(true);
    const alterado = structuredClone(c);
    alterado.indicadores.realAcumulado = 99;
    expect(verificarIntegridad(alterado, h, sha)).toBe(false);
    expect(verificarIntegridad(c, undefined, sha)).toBe(false);
  });

  it("congelar impide mutar el snapshot en memoria", () => {
    const c = congelar(armarCifras(entradaCompleta()));
    expect(() => {
      (c.indicadores as { realAcumulado: number | null }).realAcumulado = 1;
    }).toThrow();
    expect(() => {
      c.curva.push({ fecha: "x", programado: 0, real: 0 });
    }).toThrow();
  });
});
