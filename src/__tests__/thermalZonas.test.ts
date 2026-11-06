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

/**
 * Tabla 1, Art. 4.1.10 OGUC (uso residencial), texto oficial BCN, DS N°15
 * V. y U., versión vigente desde 28-11-2025 (idNorma 1203817), leída el
 * 6-nov-2026. Columnas U (W/m²K): techumbre, muros perimetrales, piso
 * ventilado, puertas opacas ("---" = sin exigencia).
 */
const TABLA_1_OFICIAL: Record<ZonaTermicaLetra, [number, number, number, number | null]> = {
  A: [0.84, 2.1, 3.6, null],
  B: [0.47, 0.8, 0.7, 1.7],
  C: [0.47, 0.8, 0.87, 1.7],
  D: [0.38, 0.8, 0.6, 1.7],
  E: [0.33, 0.6, 0.6, 1.7],
  F: [0.28, 0.45, 0.5, 1.7],
  G: [0.28, 0.4, 0.39, 1.7],
  H: [0.25, 0.3, 0.32, 1.7],
  I: [0.25, 0.35, 0.32, 1.7],
};

describe("Las 9 zonas coinciden con la Tabla 1 oficial (BCN)", () => {
  it.each(ZONAS)("zona %s", (zona) => {
    const [techo, muro, piso, puerta] = TABLA_1_OFICIAL[zona];
    const z = ZONAS_CLIMATICAS_OGUC[zona];
    expect(z.techo).toBe(techo);
    expect(z.muro).toBe(muro);
    expect(z.pisoVentilado).toBe(piso);
    expect(z.puertasOpacas).toBe(puerta);
  });

  it("la exigencia nunca se relaja de norte a sur en techumbre (A→I)", () => {
    for (let i = 1; i < ZONAS.length; i++) {
      expect(ZONAS_CLIMATICAS_OGUC[ZONAS[i]].techo).toBeLessThanOrEqual(
        ZONAS_CLIMATICAS_OGUC[ZONAS[i - 1]].techo,
      );
    }
  });
});
