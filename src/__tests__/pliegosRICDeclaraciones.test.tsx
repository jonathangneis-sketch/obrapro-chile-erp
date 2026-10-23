import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import PliegosRICDeclaraciones from "@/components/engineering/electrico/PliegosRICDeclaraciones";
import { INICIAL } from "@/lib/electrico/estadoVerificacionRIC";
import { verificarProyectoRIC } from "@/lib/electrico/pliegos";

describe("captura declarativa de pliegos RIC", () => {
  it("renderiza los nueve bloques guardables de los pliegos especiales", () => {
    const html = renderToStaticMarkup(
      <PliegosRICDeclaraciones proyecto={INICIAL} onChange={() => undefined} />,
    );

    for (const bloque of [
      "Subestación",
      "Emergencia",
      "Autogeneración",
      "Ambiente explosivo",
      "Instalaciones especiales",
      "Recarga de vehículos eléctricos",
      "Subsistema de distribución",
      "Mantenimiento y seguridad eléctrica",
      "Puesta en servicio",
    ]) {
      expect(html).toContain(bloque);
    }
    expect(html).toContain("Sección de alimentador de cobre");
    expect(html).toContain("Ensayos en orden del pliego");
    expect(html).toContain("No declarado · verificar");
    expect(html).toContain("Agregar zona");
  });

  it("deja por verificar una subestación cuyo proyectista aún no declaró sus datos base", () => {
    const hallazgo = verificarProyectoRIC({
      ...INICIAL,
      empalmeMT: true,
      pliegos: { subestacion: { tipo: "AEREA" } },
    }).find((item) => item.id === "N13-datos");

    expect(hallazgo?.estado).toBe("verificar");
  });

  it("deja por verificar una IRVE sin SAVE declarado", () => {
    const hallazgo = verificarProyectoRIC({
      ...INICIAL,
      pliegos: { irve: { servicio: "PRIVADO", saves: [] } },
    }).find((item) => item.id === "N15-datos");

    expect(hallazgo?.estado).toBe("verificar");
  });
});
