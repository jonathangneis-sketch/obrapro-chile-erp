/**
 * Vistas nuevas del paso «Revisión» eléctrico: unilineal, cubicación y
 * declaraciones de la excepción de tierra. Marcado estático (sin navegador).
 */
import { describe, expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { ElectricalEngine } from "@/lib/engines/electric";
import UnilinealTablero from "@/components/engineering/electrico/flujo/UnilinealTablero";
import CubicacionMateriales from "@/components/engineering/electrico/flujo/CubicacionMateriales";
import CuadroCargasAnexo184 from "@/components/engineering/electrico/flujo/CuadroCargasAnexo184";
import DeclaracionTierraServicio from "@/components/engineering/electrico/DeclaracionTierraServicio";

const audit = ElectricalEngine.auditTablero({
  id: "tda",
  name: "T.D.A.",
  phases: 1,
  circuits: [
    {
      id: "Alumbrado",
      name: "Alumbrado",
      type: "ALUMBRADO",
      powerWatts: 800,
      lengthMeters: 18,
      cantidadCentros: 1,
      location: "INTERIOR",
      phases: 1,
    },
  ],
});

describe("Revisión eléctrica — vistas", () => {
  it("unilineal inserta el SVG y avisa lo pendiente", () => {
    const html = renderToStaticMarkup(
      <UnilinealTablero audit={audit} proyecto={null} />,
    );
    expect(html).toContain("<svg");
    expect(html).toContain("RIC N°18 6.3.15");
    expect(html).toContain("Por verificar");
  });

  it("sin largo del alimentador la exportación del unilineal queda bloqueada y se muestra el aviso", () => {
    const html = renderToStaticMarkup(
      <UnilinealTablero audit={audit} proyecto={null} />,
    );
    expect(html).toContain("Exportación bloqueada");
    expect(html).toContain("largo del alimentador");
    expect(html).toContain("no es e-Declarador");
    expect(html.match(/disabled=""/g)?.length).toBeGreaterThanOrEqual(2);
  });

  it("con el largo declarado la exportación queda habilitada", () => {
    const html = renderToStaticMarkup(
      <UnilinealTablero
        audit={audit}
        proyecto={null}
        alimentadorLargoM={8}
      />,
    );
    expect(html).not.toContain("Exportación bloqueada");
    expect(html).not.toContain('disabled=""');
  });

  it("sin circuitos, unilineal y cubicación muestran el estado vacío", () => {
    expect(
      renderToStaticMarkup(<UnilinealTablero audit={null} proyecto={null} />),
    ).toContain("Sin circuitos completos");
    expect(
      renderToStaticMarkup(<CubicacionMateriales audit={null} />),
    ).toContain("Sin circuitos completos");
  });

  it("cubicación lista protecciones, conductor y ducto con su fuente", () => {
    const html = renderToStaticMarkup(<CubicacionMateriales audit={audit} />);
    expect(html).toContain("Disyuntor termomagnético 1×10 A");
    expect(html).toContain("36,0 m");
    expect(html).toContain("PVC Ø 16 mm");
    expect(html).toContain("4.17");
    expect(html).toContain("RIC N°18 6.2.5");
  });

  it("declaraciones de tierra parten «Sin declarar»", () => {
    const html = renderToStaticMarkup(
      <DeclaracionTierraServicio valor={undefined} onChange={() => {}} />,
    );
    expect(html).toContain("RIC N°06 6.2");
    expect(html.match(/Sin declarar/g)?.length).toBe(4);
  });

  it("cuadro Anexo 18.4: figura 18.4.1 y resumen 18.4.4", () => {
    const html = renderToStaticMarkup(<CuadroCargasAnexo184 audit={audit} />);
    expect(html).toContain("Figura 18.4.1");
    expect(html).toContain("Figura 18.4.4");
    // Sin circuitos de fuerza, el cuadro 18.4.2 no se dibuja.
    expect(html).not.toContain("Figura 18.4.2");
    expect(html).toContain("PVC 16");
    // Columnas del anexo, no las de una tabla propia.
    for (const col of [
      "TDA",
      "CTO N°",
      "PORT.",
      "TOTAL CENTROS",
      "POTENCIA W",
      "FASE",
      "PROTECCIONES",
      "COND. mm",
      "DUCTO Ø",
      "UBICACION",
    ]) {
      expect(html).toContain(col);
    }
    // El tablero no declarado no se inventa, y la fase tampoco.
    expect(html).toContain("Sin registro");
    expect(html).toContain("Por declarar");
  });
});
