/** Paso «Datos» eléctrico: el largo del alimentador es un campo obligatorio. */
import { describe, expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import PasoDatosElectrico from "@/components/engineering/electrico/flujo/PasoDatosElectrico";
import { estadoElectricoInicial } from "@/lib/electrico/flujo";
import { DATOS_PROYECTO_VACIOS } from "@/lib/ingenieria/datosProyecto";

const render = (alimentadorLargoM: string) =>
  renderToStaticMarkup(
    <PasoDatosElectrico
      datos={DATOS_PROYECTO_VACIOS}
      estado={{ ...estadoElectricoInicial(), alimentadorLargoM }}
      onDatos={() => {}}
      onEstado={() => {}}
    />,
  );

describe("Paso «Datos» eléctrico — largo del alimentador", () => {
  it("muestra el campo obligatorio con su ayuda", () => {
    const html = render("");
    expect(html).toContain("Largo del alimentador (m)");
    expect(html).toContain("Obligatorio");
    expect(html).not.toContain('role="alert"');
  });

  it("un valor inválido muestra el error", () => {
    expect(render("0")).toContain("Indica un largo mayor que 0.");
    expect(render("abc")).toContain("Indica un largo mayor que 0.");
  });

  it("un valor válido no muestra error", () => {
    expect(render("8,5")).not.toContain("Indica un largo mayor que 0.");
  });
});
