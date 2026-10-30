/**
 * Correcciones de honestidad técnica (oct-2026).
 *
 * Estas tres cosas NO eran bugs de comportamiento: eran afirmaciones falsas
 * dentro del producto. Un ERP que se audita no puede permitirse ninguna de las
 * tres, y cada una se corrige con un test para que no vuelva.
 */

import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { ENGINE_VERSION } from "@/lib/services/pdf/generators/BasePdfGenerator";
import { AcademyEngine } from "@/lib/engines/academy";
import { MALLA_OBRAPRO } from "@/lib/data/mallaObraPro";

/** Lee un archivo del repo desde la raíz del proyecto. */
function leer(ruta: string): string {
  return readFileSync(join(process.cwd(), ruta), "utf-8");
}

describe("El pie de PDF no afirma una norma que el motor no implementa", () => {
  it("no declara NCh433:2026, porque el motor implementa la :1996 Mod.2009", () => {
    // El motor (lib/engines/motor-nch433-2026.ts) declara en su encabezado que
    // NO implementa la revisión :2026 —que además no está oficializada— y que
    // calcula según NCh433.Of1996 Mod.2009 (DS61/2011). Imprimir ":2026" en el
    // pie de una memoria firmada es una afirmación normativa falsa.
    expect(ENGINE_VERSION).not.toContain("NCh433:2026");
    expect(ENGINE_VERSION).toContain("NCh433.Of1996 Mod.2009");
    expect(ENGINE_VERSION).toContain("DS61/2011");
  });
});

describe("Ninguna etiqueta de la interfaz afirma la NCh 433:2026 como vigente", () => {
  // La revisión NCh433:2026 (madera liviana/CLT, acero BuzzCut) NO está
  // oficializada por decreto supremo MINVU. El motor implementa la
  // NCh433.Of1996 Mod.2009 (DS61/2011). Mostrar ":2026" en la tarjeta del
  // módulo o en la malla es la misma afirmación falsa que el pie de PDF.
  it("la tarjeta del módulo Estructural declara la norma que realmente rige", () => {
    const fuente = leer("src/app/dashboard/proyectos/[id]/ingenieria/page.tsx");
    expect(fuente).not.toContain("NCh 433:2026");
    expect(fuente).toContain("NCh433 Of.96 Mod.2009 (DS61/2011)");
  });

  it("la malla no anuncia una 'actualización 2026' de la NCh 433", () => {
    const fuente = leer("src/lib/data/mallaObraPro.ts");
    expect(fuente).not.toContain("NCh 433:2009 actualización 2026");
    expect(fuente).toContain("NCh433.Of1996 Mod.2009 (DS61/2011)");
  });
});

describe("La pantalla estructural dice que es pre-dimensionamiento", () => {
  it("el aviso de alcance está en pantalla, no solo en un comentario de código", () => {
    // Antes el descargo solo existía en la cabecera del motor (un comentario):
    // el usuario veía números de un cálculo de referencia sin ninguna
    // advertencia de que el proyecto ejecutivo lo firma un profesional.
    const fuente = leer(
      "src/components/engineering/estructural/flujo/PasoSismicoEstructural.tsx",
    );
    expect(fuente).toContain("Pre-dimensionamiento de referencia");
    expect(fuente).toContain("ingeniero civil estructural");
    expect(fuente).toContain("DS N°10/2018");
    expect(fuente).toContain("LGUC");
  });
});

describe("AcademyEngine.canTakeCourse no finge validar", () => {
  it("no dice 'permitida' cuando no hay datos de prerrequisitos", () => {
    // Antes devolvía `true` para toda asignatura existente, que es afirmar que
    // el plan de estudios no bloquea nada.
    const primera = MALLA_OBRAPRO[0];
    expect(AcademyEngine.canTakeCourse(primera.codigo, {})).toBe("sin_datos");
  });

  it("bloquea una asignatura que no existe en la malla", () => {
    expect(AcademyEngine.canTakeCourse("NO-EXISTE-999", {})).toBe("bloqueada");
  });

  it("el wrapper booleano NO trata 'sin_datos' como permiso", () => {
    const primera = MALLA_OBRAPRO[0];
    expect(AcademyEngine.canTakeCourseLegacy(primera.codigo, {})).toBe(false);
  });

  it("el wrapper legacy sigue existiendo para no romper imports", () => {
    expect(typeof AcademyEngine.canTakeCourseLegacy).toBe("function");
  });
});

describe("La malla declara que sus prerrequisitos están pendientes", () => {
  it("ninguna asignatura inventa prerrequisitos que no tiene", () => {
    // Esto documenta el hueco con honestidad: el campo existe para que la
    // validación se pueda implementar, pero llenarlo es una decisión curricular.
    const conPrereqs = MALLA_OBRAPRO.filter(
      (a) => (a.prerrequisitos?.length ?? 0) > 0,
    );
    expect(conPrereqs.length).toBe(0);
  });
});
