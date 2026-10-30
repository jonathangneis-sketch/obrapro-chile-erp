import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import PasoTipoEstructural from "@/components/engineering/estructural/flujo/PasoTipoEstructural";
import PasoSismicoEstructural from "@/components/engineering/estructural/flujo/PasoSismicoEstructural";
import PasoRevisionEstructural from "@/components/engineering/estructural/flujo/PasoRevisionEstructural";
import { MotorNCh433_2026 } from "@/lib/engines/motor-nch433-2026";
import { estadoEstructuralInicial } from "@/lib/estructural/flujo";
import { cargarCasoEjemploEstructural } from "@/lib/estructural/propuesta";

const noop = vi.fn();

describe("Pasos del flujo estructural (render)", () => {
  it("el paso Tipo lista las plantillas y marca la elegida", () => {
    const html = renderToStaticMarkup(
      <PasoTipoEstructural
        plantillaId="vivienda-albanileria"
        sistema="albanileria"
        categoria="II"
        onSeleccionarPlantilla={noop}
        onCambiar={noop}
      />,
    );
    expect(html).toContain("Vivienda de albañilería");
    expect(html).toContain("Seleccionada");
    expect(html).toContain("Tabla 6.1 NCh 433");
  });

  it("el paso Sísmico con el caso de ejemplo muestra «Estimativo», no calcula y avisa de la zona", () => {
    const base = estadoEstructuralInicial();
    const estado = {
      ...base,
      sistema: "hormigon_muros" as const,
      categoria: "II" as const,
      ...cargarCasoEjemploEstructural(base).cambios,
    };
    const html = renderToStaticMarkup(
      <PasoSismicoEstructural
        estado={estado}
        resultado={null}
        guardando={false}
        onEditar={noop}
        onCompletarFaltantes={noop}
        onCasoEjemplo={noop}
        onConfirmarPropuesta={noop}
        onCalcular={noop}
      />,
    );
    expect(html).toContain("Estimativo");
    expect(html).toContain("Confirmar propuesta (4)");
    expect(html).toContain("Confirmo que Z2");
    expect(html).toContain("Pre-dimensionamiento de referencia");
    expect(html).not.toContain("Cortante basal V");
  });

  it("el paso Sísmico muestra el resultado del motor cuando está calculado", () => {
    const resultado = MotorNCh433_2026.calcular({
      vs30_ms: 400,
      zona: "Z2",
      sistema: "hormigon_muros",
      pisos: 5,
      peso_W_kN: 3500,
      importancia_I: 1,
    });
    const html = renderToStaticMarkup(
      <PasoSismicoEstructural
        estado={{
          ...estadoEstructuralInicial(),
          sistema: "hormigon_muros",
          zona: "Z2",
          zonaConfirmada: true,
          vs30: "400",
          pisos: "5",
          pesoW: "3500",
          calculado: true,
        }}
        resultado={resultado}
        guardando={false}
        onEditar={noop}
        onCompletarFaltantes={noop}
        onCasoEjemplo={noop}
        onConfirmarPropuesta={noop}
        onCalcular={noop}
      />,
    );
    expect(html).toContain("Cortante basal V");
    expect(html).toContain("606.4 kN");
    expect(html).not.toContain("Confirmar propuesta");
  });

  it("la revisión nunca dice «cumple» y lista lo que verifica el profesional", () => {
    const html = renderToStaticMarkup(
      <PasoRevisionEstructural resultado={null} revisado={false} onRevisado={noop} />,
    );
    expect(html).toContain("A cargo del profesional");
    expect(html).toContain("Todavía no hay un análisis sísmico");
    expect(html.toLowerCase()).not.toContain("cumple");
  });
});
