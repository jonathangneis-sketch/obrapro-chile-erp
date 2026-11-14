import { describe, it, expect } from "vitest";
import {
  CAPITULOS_NCH1156,
  CAPITULO_INSTALACIONES,
  SUBCAPITULO_INSTALACIONES_ELECTRICAS,
  nombreCapituloNCh,
  siguienteCodigoEnPrefijo,
} from "../apuData";
import { APUEngine } from "@/lib/engines/apuEngine";

describe("capítulos NCh 1156 (fuente única)", () => {
  it("instalaciones es el capítulo 3 y las eléctricas su subcapítulo 3.1", () => {
    expect(nombreCapituloNCh(CAPITULO_INSTALACIONES)).toBe("Instalaciones");
    const cap = CAPITULOS_NCH1156.find((c) => c.id === CAPITULO_INSTALACIONES)!;
    expect(cap.subcapitulos.find((s) => s.id === SUBCAPITULO_INSTALACIONES_ELECTRICAS)?.nombre).toMatch(/Eléctricas/);
  });

  it("un capítulo fuera de la norma no tiene nombre (no se inventa)", () => {
    expect(nombreCapituloNCh("7")).toBeUndefined();
    expect(nombreCapituloNCh("")).toBeUndefined();
  });
});

describe("siguienteCodigoEnPrefijo", () => {
  it("vacío → .1", () => {
    expect(siguienteCodigoEnPrefijo("1", [])).toBe("1.1");
    expect(siguienteCodigoEnPrefijo("3.1", [])).toBe("3.1.1");
  });

  it("usa el mayor número + 1, así un hueco por borrado no provoca colisión", () => {
    expect(siguienteCodigoEnPrefijo("1", ["1.1", "1.3"])).toBe("1.4");
  });

  it("ignora otros capítulos, sub-niveles, prefijos parecidos y códigos no numéricos", () => {
    expect(siguienteCodigoEnPrefijo("1", ["10.9", "1.2.7", "2.8", "1.A3F", "1.", "1.2"])).toBe("1.3");
    expect(siguienteCodigoEnPrefijo("3.1", ["3.1.2", "3.10.5", "3.2"])).toBe("3.1.3");
  });

  it("APUEngine.getSiguienteCodigo delega en la misma regla", () => {
    const p = (codigo: string) => ({ codigo }) as never;
    expect(APUEngine.getSiguienteCodigo("1", [p("1.1"), p("1.3")])).toBe("1.4");
  });
});
