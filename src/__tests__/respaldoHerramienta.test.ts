import { describe, expect, it } from "vitest";
import {
  decidirRespaldo,
  envolverRespaldo,
  leerRespaldo,
} from "@/lib/services/respaldoHerramienta";

const ahora = new Date("2026-10-30T12:00:00Z");

describe("respaldo local de herramientas", () => {
  it("sin respaldo se usa el remoto", () => {
    expect(decidirRespaldo(null, { version: 3, data: { n: 1 } })).toBe("usar-remoto");
  });

  it("respaldo sin remoto (primera vez o sin red): se rescata", () => {
    expect(decidirRespaldo(envolverRespaldo({ n: 2 }, 0, ahora), null)).toBe("usar-respaldo");
  });

  it("cambios sin subir sobre la versión vigente: se rescatan", () => {
    expect(decidirRespaldo(envolverRespaldo({ n: 2 }, 3, ahora), { version: 3, data: { n: 1 } })).toBe("usar-respaldo");
  });

  it("respaldo viejo frente a una versión remota más nueva: conflicto, no se pisa", () => {
    expect(decidirRespaldo(envolverRespaldo({ n: 2 }, 3, ahora), { version: 5, data: { n: 9 } })).toBe("conflicto");
  });

  it("respaldo idéntico al remoto: nada que rescatar", () => {
    expect(decidirRespaldo(envolverRespaldo({ n: 9 }, 1, ahora), { version: 5, data: { n: 9 } })).toBe("usar-remoto");
  });

  it("respaldo antiguo sin envoltorio: sin versión base; distinto del remoto → conflicto", () => {
    const r = leerRespaldo<{ n: number }>({ n: 2 });
    expect(r?.versionBase).toBeNull();
    expect(r?.data).toEqual({ n: 2 });
    expect(decidirRespaldo(r, { version: 1, data: { n: 1 } })).toBe("conflicto");
    expect(decidirRespaldo(r, null)).toBe("usar-respaldo");
  });

  it("leerRespaldo tolera vacío y envoltorio con versión inválida", () => {
    expect(leerRespaldo(null)).toBeNull();
    expect(leerRespaldo({ __respaldo: 1, data: 1, versionBase: "x" })?.versionBase).toBeNull();
  });
});
