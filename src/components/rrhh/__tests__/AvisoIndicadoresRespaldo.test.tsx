/**
 * Aviso de indicadores en respaldo / desactualizados — humo de render (servidor, sin DOM).
 */
import { describe, expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { AvisoIndicadoresRespaldo } from "@/components/rrhh/AvisoIndicadoresRespaldo";

describe("AvisoIndicadoresRespaldo", () => {
  it("respaldo total: mantiene el texto de sin indicadores y el período", () => {
    const html = renderToStaticMarkup(<AvisoIndicadoresRespaldo periodo="2026-11" />);
    expect(html).toContain("Sin indicadores del período");
    expect(html).toContain("para 2026-11");
    expect(html).toContain("los topes imponibles no se aplican");
    expect(html).not.toContain("desactualizadas");
  });

  it("desactualizado: avisa la fecha del dato en dd-mm-aaaa", () => {
    const html = renderToStaticMarkup(
      <AvisoIndicadoresRespaldo periodo="2026-12" desactualizadoDesde="2026-12-04" />,
    );
    expect(html).toContain("UF/UTM desactualizadas");
    expect(html).toContain("04-12-2026");
    expect(html).toContain("no las más recientes");
    expect(html).toContain("confirma el valor antes de emitir");
    expect(html).not.toContain("Sin indicadores del período");
  });

  it("sin fecha desactualizada (null) cae a la variante de respaldo total", () => {
    const html = renderToStaticMarkup(<AvisoIndicadoresRespaldo desactualizadoDesde={null} />);
    expect(html).toContain("Sin indicadores del período");
  });
});
