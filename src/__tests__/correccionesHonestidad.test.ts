/**
 * Correcciones de honestidad técnica (oct-2026).
 *
 * Estas tres cosas NO eran bugs de comportamiento: eran afirmaciones falsas
 * dentro del producto. Un ERP que se audita no puede permitirse ninguna de las
 * tres, y cada una se corrige con un test para que no vuelva.
 */

import { describe, it, expect } from "vitest";
import { ENGINE_VERSION } from "@/lib/services/pdf/generators/BasePdfGenerator";
import { AcademyEngine } from "@/lib/engines/academy";
import { MALLA_OBRAPRO } from "@/lib/data/mallaObraPro";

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
