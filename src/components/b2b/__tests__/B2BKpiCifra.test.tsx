import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { B2BKpi } from "../B2BKpi";

const html = (valor: string) => renderToStaticMarkup(<B2BKpi etiqueta="Presupuesto" valor={valor} />);

describe("B2BKpi: la cifra no se parte", () => {
  it("un monto largo se achica en vez de bajar de línea", () => {
    expect(html("$289.170.000")).toContain("white-space:nowrap");
    expect(html("-$1.289.170.000")).toContain("cqi");
  });
  it("un nombre largo sí puede bajar de línea", () => {
    expect(html("Constructora e Inmobiliaria del Sur")).not.toContain("nowrap");
  });
});
