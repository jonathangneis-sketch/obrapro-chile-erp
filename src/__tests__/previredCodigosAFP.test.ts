import { describe, it, expect } from "vitest";
import { PreviredService } from "@/lib/services/PreviredService";
import {
  TASAS_AFP_VIGENTES,
  getTasaAFP,
} from "@/lib/domain/hr/previredIndicadores";

/**
 * Pin de los códigos Previred de AFP (columna 26 del archivo mensual —
 * "Formato Largo Variable por Separador").
 *
 * ── Por qué existe este test ────────────────────────────────────────────────
 * Hasta el 2026-08-13 convivían DOS tablas de códigos AFP contradictorias:
 * `previredIndicadores.TASAS_AFP_VIGENTES` y un mapa propio dentro de
 * `PreviredService.mapAfp`. Ambas escribían la misma columna del mismo archivo
 * según qué camino de exportación se usara, difiriendo en 5 de 7 AFP. Al menos
 * una estaba mal, y un código errado hace que Previred rechace la planilla
 * previsional completa de todos los trabajadores del mes.
 *
 * Este archivo fija dos invariantes:
 *   1. Existe UNA sola fuente de códigos (no vuelven a divergir).
 *   2. Los códigos concretos quedan explícitos, de modo que cualquier cambio
 *      futuro sea deliberado y visible en el diff, no silencioso.
 *
 * ── Actualización 2026-08-21 ────────────────────────────────────────────────
 * Los valores quedaron VERIFICADOS contra el layout oficial de Previred
 * (Tabla N°10, columna 26) — ver la nota completa y la URL fuente en
 * `previredIndicadores.ts` junto a `TASAS_AFP_VIGENTES`. 4 de los 7 códigos
 * que traía este test (heredados de antes de la verificación) NO coincidían
 * con la tabla oficial: capital, cuprum, habitat y uno. Se corrigen aquí y en
 * el dominio a la vez, como indicaba esta misma nota en su versión anterior.
 */

/** Códigos verificados contra la Tabla N°10 de Previred — ver nota arriba. */
const CODIGOS_ESPERADOS: Record<string, string> = {
  capital: "33",
  cuprum: "03",
  habitat: "05",
  modelo: "34",
  planvital: "29",
  provida: "08",
  uno: "35",
};

describe("Códigos Previred de AFP", () => {
  it("PreviredService.mapAfp delega en el dominio (una sola fuente de verdad)", () => {
    for (const tasa of TASAS_AFP_VIGENTES) {
      expect(PreviredService.mapAfp(tasa.nombre)).toBe(tasa.codigo);
    }
  });

  it("los códigos del dominio coinciden con los valores fijados", () => {
    for (const [clave, codigo] of Object.entries(CODIGOS_ESPERADOS)) {
      const tasa = TASAS_AFP_VIGENTES.find((t) => t.clave === clave);
      expect(tasa, `falta la AFP "${clave}" en TASAS_AFP_VIGENTES`).toBeDefined();
      expect(tasa?.codigo, `código cambiado para AFP "${clave}"`).toBe(codigo);
    }
  });

  it("cubre todas las AFP del dominio, sin sobrantes ni faltantes", () => {
    const clavesDominio = TASAS_AFP_VIGENTES.map((t) => t.clave).sort();
    const clavesTest = Object.keys(CODIGOS_ESPERADOS).sort();
    expect(clavesDominio).toEqual(clavesTest);
  });

  it("no hay dos AFP con el mismo código (colisión = planilla rechazada)", () => {
    const codigos = TASAS_AFP_VIGENTES.map((t) => t.codigo);
    expect(new Set(codigos).size).toBe(codigos.length);
  });

  it("una AFP desconocida devuelve '00' en vez de romper la exportación", () => {
    expect(PreviredService.mapAfp("AFP Inexistente")).toBe("00");
    expect(PreviredService.mapAfp("")).toBe("00");
    expect(getTasaAFP("AFP Inexistente")).toBeNull();
  });

  it("el lookup tolera mayúsculas y espacios (los datos vienen digitados a mano)", () => {
    expect(PreviredService.mapAfp("HABITAT")).toBe("05");
    expect(PreviredService.mapAfp("  habitat  ")).toBe("05");
  });
});
