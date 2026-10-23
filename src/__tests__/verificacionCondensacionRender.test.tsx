import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import VerificacionCondensacion from "@/components/engineering/thermal/VerificacionCondensacion";

describe("VerificacionCondensacion con datos incompletos", () => {
  it("no declara ausencia de riesgo si una capa no tiene μ conocido", () => {
    const html = renderToStaticMarkup(
      <VerificacionCondensacion
        tipo="MURO"
        capas={[
          {
            id: "c1",
            nombre: "Producto sin ficha",
            espesormM: 0.1,
            lambdaWmK: 0.04,
          },
        ]}
      />,
    );

    expect(html).toContain("Verificar · falta μ de una o más capas");
    expect(html).toContain("no confirma ausencia de riesgo");
    expect(html).not.toContain("Sin riesgo detectado en esta estimación");
  });
});
