/**
 * Zonas térmicas (OGUC 4.1.10 modificado por DS N°15 V. y U., vigente desde
 * 28-nov-2025; zonificación NCh1079:2019).
 *
 * Fuente del cotejo: MINVU-DITEC, «Actualización Reglamentación Térmica»
 * (nov-2025): tabla rotulada «Techo Muro P. vent.» con la fila
 * «D Santiago Talca 0,38 0,80 0,60» y el ejemplo «en la RM, ZT "D" (ex ZT "3")
 * 1 m² de muro no puede perder más de 0,80 W por cada grado de diferencia».
 */
import { describe, expect, it } from "vitest";
import { ZONAS_CLIMATICAS_OGUC } from "@/lib/engines/thermal";
import {
  exigenciasPorZona,
  getZonaFromComuna,
} from "@/lib/domain/thermal/validators";
import type { ZonaTermicaLetra } from "@/lib/domain/thermal/types";

const ZONAS: ZonaTermicaLetra[] = ["A", "B", "C", "D", "E", "F", "G", "H", "I"];

describe("Zona D cotejada contra MINVU-DITEC", () => {
  it("techo 0,38 / muro 0,80 / piso ventilado 0,60 W/m²K", () => {
    expect(ZONAS_CLIMATICAS_OGUC.D.techo).toBe(0.38);
    expect(ZONAS_CLIMATICAS_OGUC.D.muro).toBe(0.8);
    expect(ZONAS_CLIMATICAS_OGUC.D.pisoVentilado).toBe(0.6);
  });

  it("un muro de U = 0,70 en Santiago ya no queda por sobre el límite", () => {
    expect(0.7).toBeLessThanOrEqual(exigenciasPorZona("D").muro);
  });
});

describe("Una sola fuente de U máximo opaco", () => {
  it.each(ZONAS)(
    "la pantalla (validators) y el motor coinciden en la zona %s",
    (zona) => {
      const e = exigenciasPorZona(zona);
      expect(e.techo).toBe(ZONAS_CLIMATICAS_OGUC[zona].techo);
      expect(e.muro).toBe(ZONAS_CLIMATICAS_OGUC[zona].muro);
      expect(e.pisoVentilado).toBe(ZONAS_CLIMATICAS_OGUC[zona].pisoVentilado);
    },
  );
});

describe("Zona desde comuna", () => {
  it("Santiago queda en zona D", () => {
    expect(getZonaFromComuna("Santiago").zona).toBe("D");
  });

  it("Valparaíso queda en zona C (localidad representativa MINVU)", () => {
    expect(getZonaFromComuna("Valparaíso").zona).toBe("C");
  });

  it("una comuna fuera del catálogo no inventa zona", () => {
    expect(getZonaFromComuna("Comuna Inexistente").zona).toBeNull();
    expect(getZonaFromComuna("").zona).toBeNull();
  });
});
