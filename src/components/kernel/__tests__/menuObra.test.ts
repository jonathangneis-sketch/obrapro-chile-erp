import { describe, expect, it } from "vitest";
import { proyectoDeRuta, sufijoActivoObra } from "../menuObra";

describe("proyectoDeRuta", () => {
  it("reconoce la obra desde cualquiera de sus pantallas", () => {
    expect(proyectoDeRuta("/dashboard/proyectos/p1")).toBe("p1");
    expect(proyectoDeRuta("/dashboard/proyectos/p1/finanzas/cxp")).toBe("p1");
  });

  it("fuera de una obra devuelve null", () => {
    expect(proyectoDeRuta("/dashboard")).toBeNull();
    expect(proyectoDeRuta("/dashboard/proyectos")).toBeNull();
    expect(proyectoDeRuta("/dashboard/finanzas")).toBeNull();
    expect(proyectoDeRuta(null)).toBeNull();
  });

  it("las carpetas fijas bajo proyectos no son obras", () => {
    expect(proyectoDeRuta("/dashboard/proyectos/nuevo")).toBeNull();
    expect(proyectoDeRuta("/dashboard/proyectos/mapa")).toBeNull();
  });
});

describe("sufijoActivoObra", () => {
  it("la raíz de la obra es su ficha", () => {
    expect(sufijoActivoObra("/dashboard/proyectos/p1", "p1")).toBe("/resumen");
  });

  it("marca el módulo más específico", () => {
    expect(sufijoActivoObra("/dashboard/proyectos/p1/abastecimiento/aprobaciones", "p1")).toBe(
      "/abastecimiento/aprobaciones",
    );
    expect(sufijoActivoObra("/dashboard/proyectos/p1/finanzas/cxp", "p1")).toBe("/finanzas");
  });

  it("no confunde un id parecido con otra obra", () => {
    expect(sufijoActivoObra("/dashboard/proyectos/p10/finanzas", "p1")).toBeNull();
    expect(sufijoActivoObra("/dashboard/finanzas", "p1")).toBeNull();
  });
});
