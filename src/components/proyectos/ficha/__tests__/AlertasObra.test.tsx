import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { AlertasObra } from "../FichaObraPartes";

const html = (vencimientosLaborales: "cargando" | "leidos" | "sin_leer") =>
  renderToStaticMarkup(
    <AlertasObra proyectoId="p1" alertas={[]} cargando={false} vencimientosLaborales={vencimientosLaborales} />,
  );

describe("AlertasObra sin alertas", () => {
  it("solo dice «Obra al día» si se leyeron los vencimientos laborales", () => {
    expect(html("leidos")).toContain("Obra al día");
    expect(html("sin_leer")).not.toContain("Obra al día");
    expect(html("sin_leer")).toContain("No se revisaron los vencimientos laborales");
    expect(html("cargando")).not.toContain("Obra al día");
  });
});
