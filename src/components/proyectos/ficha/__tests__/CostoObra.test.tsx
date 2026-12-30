import { describe, it, expect } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { CostoObra } from "../FichaObraPartes";
import type { ResumenCostoObra } from "@/lib/domain/proyectos/fichaObra";

function costo(parcial: Partial<ResumenCostoObra>): ResumenCostoObra {
  return {
    presupuesto: 0,
    incurrido: 15_000_000,
    comprometido: 0,
    pagado: 0,
    usado: 15_000_000,
    usadoPct: null,
    porCategoria: [],
    notaPresupuesto: null,
    ...parcial,
  } as ResumenCostoObra;
}

function texto(html: string): string {
  return html.replace(/<[^>]*>/g, " ").replace(/&nbsp;|\u00a0/g, " ").replace(/\s+/g, " ");
}

describe("CostoObra — obra pactada en UF", () => {
  it("rotula en pesos el costo y el presupuesto convertido, nunca como UF", () => {
    const t = texto(
      renderToStaticMarkup(
        <CostoObra proyectoId="p1" moneda="UF" avance={10} cargando={false} costo={costo({ presupuesto: 30_000_000, usadoPct: 50, base: "meta" })} />,
      ),
    );
    expect(t).not.toMatch(/UF\s*15\./);
    expect(t).toMatch(/\$\s*15\.000\.000/);
    expect(t).toMatch(/de la meta de costo \(UF convertida a pesos\)/);
  });

  it("dice contra qué compara: el costo directo de las partidas ya está en pesos", () => {
    const t = texto(
      renderToStaticMarkup(
        <CostoObra proyectoId="p1" moneda="UF" avance={10} cargando={false} costo={costo({ presupuesto: 30_000_000, usadoPct: 50, base: "costo_directo" })} />,
      ),
    );
    expect(t).toMatch(/de \$\s*30\.000\.000 del costo directo presupuestado/);
    expect(t).not.toMatch(/UF convertida/);
  });

  it("con la UF caída no dice que la obra no tiene presupuesto", () => {
    const t = texto(
      renderToStaticMarkup(
        <CostoObra
          proyectoId="p1"
          moneda="UF"
          avance={null}
          cargando={false}
          costo={costo({ presupuesto: 0, notaPresupuesto: "No se pudo leer la UF del día." })}
        />,
      ),
    );
    expect(t).not.toMatch(/Sin meta de costo ni partidas/);
    expect(t).toMatch(/Presupuesto en UF/);
  });

  it("una obra realmente sin presupuesto sí lo dice", () => {
    const t = texto(
      renderToStaticMarkup(
        <CostoObra proyectoId="p1" moneda="CLP" avance={null} cargando={false} costo={costo({ presupuesto: 0 })} />,
      ),
    );
    expect(t).toMatch(/Sin meta de costo ni partidas con precio/);
  });
});
