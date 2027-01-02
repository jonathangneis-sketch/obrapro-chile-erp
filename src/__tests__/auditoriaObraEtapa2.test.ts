/**
 * Auditoría etapa 2 — obra y control económico (ene-2027).
 *
 * La lógica pura de cada arreglo tiene su prueba junto a su módulo. Aquí se
 * fijan las partes que viven en pantallas (sin render: las páginas cargan
 * Firebase), para que no vuelvan los errores corregidos.
 */

import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";

function leer(ruta: string): string {
  return readFileSync(join(process.cwd(), ruta), "utf-8");
}

describe("C2 — la ficha no llama «margen» a una desviación de costo", () => {
  const fuente = leer("src/app/dashboard/proyectos/[id]/resumen/page.tsx");
  it("rotula «Desviación de costo al término»", () => {
    expect(fuente).toContain('etiqueta: "Desviación de costo al término"');
    expect(fuente).not.toContain('"Margen proyectado"');
  });
});

describe("C3 y arreglo 2 — pantalla Ejecución", () => {
  const fuente = leer("src/app/dashboard/proyectos/[id]/ejecucion/page.tsx");

  it("los adicionales se suman al precio de contrato, no al costo directo", () => {
    expect(fuente).not.toContain("presupuestoBaseTotal={kpis?.presupuestoTotal");
    expect(fuente).toContain("presupuestoBaseTotal={contratoBase}");
    expect(fuente).toContain("precioContratoEnCLP(");
    expect(leer("src/components/proyectos/TablaAdicionalesObra.tsx")).toContain("Contrato vigente");
  });

  it("si falla el cálculo muestra un error, no cifras en 0 %", () => {
    expect(fuente).toMatch(/\.catch\([\s\S]{0,200}setErrorKpis\(true\)/);
    expect(fuente).toContain('<B2BErrorState mensaje="No se pudo calcular el avance. Reintenta." />');
    expect(fuente).toContain('activeTab === "dashboard" && !errorKpis');
  });
});

describe("Arreglo 1 — clima del Parte Diario con las coordenadas de la obra", () => {
  const clima = leer("src/app/dashboard/proyectos/[id]/ejecucion/parte-diario/components/ClimaTab.tsx");
  const nav = leer("src/app/dashboard/proyectos/[id]/ejecucion/parte-diario/components/ParteDiarioNavegacion.tsx");

  it("ya no cae a Santiago cuando la obra no tiene coordenadas", () => {
    expect(clima).not.toContain("-33.4489");
    expect(clima).not.toContain("-70.6693");
    expect(clima).toContain("MENSAJE_OBRA_SIN_UBICACION");
  });

  it("la pestaña recibe las coordenadas de la obra", () => {
    expect(nav).toContain("useCoordenadasObra(proyectoId)");
    expect(nav).toContain("<ClimaTab coords={coordsObra} />");
  });
});

describe("Arreglos 3, 4 y 10 — presupuesto maestro", () => {
  const fuente = leer("src/components/dashboard/PanelPresupuestoMaestro.tsx");

  it("importar APU y crear partida avisan si falla y no cierran el modal", () => {
    expect(fuente).toContain('toast.error("No se pudo importar el APU. Inténtalo de nuevo.")');
    expect(fuente).toContain('toast.error("No se pudo crear la partida. Inténtalo de nuevo.")');
    expect(fuente).toMatch(/catch \(error\) \{[\s\S]{0,200}return;[\s\S]{0,80}\}\s*setShowImportApu\(false\)/);
    expect(fuente).toMatch(/catch \(error\) \{[\s\S]{0,200}return;[\s\S]{0,80}\}\s*setShowNuevaPartidaApu\(false\)/);
  });

  it("borrar una partida revisa avance/costos/cobros y avisa si falla", () => {
    expect(fuente).toContain("motivoNoBorrarPartida(");
    expect(fuente).toContain('toast.error("No se pudo eliminar la partida. Inténtalo de nuevo.")');
    expect(fuente).toContain("PartidaNoBorrableError");
  });

  it("PDF y Excel quedan desactivados hasta cargar la configuración económica", () => {
    expect(fuente).toContain("disabled={configEconomica === null}");
    expect(fuente).toContain("disabled={partidas.length === 0 || configEconomica === null}");
    expect((fuente.match(/if \(configEconomica === null\) return;/g) ?? []).length).toBe(2);
  });
});

describe("C11 — consolidado de presupuestos", () => {
  it("«Sobrepasados» usa incurrido + comprometido", () => {
    const fuente = leer("src/app/dashboard/finanzas/presupuestos/page.tsx");
    expect(fuente).toContain("filas.filter(esObraSobrepasada)");
    expect(fuente).not.toMatch(/\(f\) => f\.incurrido > f\.presupuestado/);
  });
});
