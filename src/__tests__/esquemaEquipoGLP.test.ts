/**
 * Esquema del equipo de GLP: alturas acotadas, orden de los dispositivos y
 * numeral «verificar» mientras el motor no tenga cotejado el del DS 66.
 */
import { describe, expect, it } from "vitest";
import {
  ALTURA_REGULADOR_M,
  ALTURA_TE_PRUEBA_M,
  CILINDROS_DIBUJADOS_MAX,
  DISPOSITIVOS_EQUIPO_GLP,
  esquemaEquipoGLP,
} from "@/lib/gas/esquemaEquipoGLP";

const alturaM = (e: ReturnType<typeof esquemaEquipoGLP>, y: number) =>
  (e.radierY - y) / e.escalaPxPorM;

describe("esquemaEquipoGLP", () => {
  const e = esquemaEquipoGLP({ enServicio: 2, reposicion: 2, capacidadKg: 45 });

  it("regulador entre 1,10 y 1,30 m del radier; te de prueba a 1 m", () => {
    const yReg = e.regulador.y + e.regulador.alto / 2;
    const h = alturaM(e, yReg);
    expect(h).toBeGreaterThanOrEqual(ALTURA_REGULADOR_M.min);
    expect(h).toBeLessThanOrEqual(ALTURA_REGULADOR_M.max);
    expect(alturaM(e, e.te.cy)).toBeCloseTo(ALTURA_TE_PRUEBA_M, 9);
    expect(e.bajada.y2).toBe(e.te.cy);
    expect(e.salida.y).toBe(e.te.cy);
    expect(e.cotas.map((c) => c.texto)).toEqual(["1,10–1,30 m", "1 m"]);
  });

  it("orden aguas abajo: cilindros → colector → regulador → válvula → te → red", () => {
    const ultimoCil = e.cilindros[e.cilindros.length - 1];
    expect(ultimoCil.x + ultimoCil.ancho).toBeLessThan(e.colector.x2);
    expect(e.colector.x2).toBeLessThanOrEqual(e.regulador.x);
    expect(e.regulador.x + e.regulador.ancho).toBeLessThan(e.valvula.x);
    expect(e.valvula.x + e.valvula.ancho).toBeLessThan(e.bajada.x);
    expect(e.bajada.x).toBeLessThan(e.te.cx);
    expect(e.te.cx).toBeLessThan(e.salida.x2);
    expect(e.salida.x2).toBeLessThan(e.ancho);
  });

  it("en servicio llenos y reposición en trazo; todo dentro del lienzo", () => {
    expect(e.cilindros.map((c) => c.enServicio)).toEqual([
      true,
      true,
      false,
      false,
    ]);
    for (const c of e.cilindros) {
      expect(c.x).toBeGreaterThanOrEqual(0);
      expect(c.y + c.alto).toBe(e.radierY);
    }
    expect(e.leyenda).toContain("2 en servicio");
    expect(e.leyenda).toContain("45 kg");
  });

  it("sobre el máximo dibujado, el resto se resume como adicionales", () => {
    const g = esquemaEquipoGLP({
      enServicio: 6,
      reposicion: 6,
      capacidadKg: 45,
    });
    expect(g.cilindros).toHaveLength(CILINDROS_DIBUJADOS_MAX);
    expect(g.adicionales).toBe(12 - CILINDROS_DIBUJADOS_MAX);
  });

  it("datos inválidos o cero: sin cilindros y sin romper la geometría", () => {
    const z = esquemaEquipoGLP({
      enServicio: -3,
      reposicion: Number.NaN,
      capacidadKg: 45,
    });
    expect(z.cilindros).toEqual([]);
    expect(z.adicionales).toBe(0);
    expect(z.leyenda).toBe("Sin cilindros calculados");
    expect(Number.isFinite(z.ancho)).toBe(true);
  });

  it("ningún dispositivo cita un numeral que el motor no tiene cotejado", () => {
    expect(DISPOSITIVOS_EQUIPO_GLP.map((d) => d.numeral)).toEqual([
      "verificar",
      "verificar",
      "verificar",
    ]);
    expect(DISPOSITIVOS_EQUIPO_GLP.map((d) => d.numero)).toEqual([1, 2, 3]);
  });
});
