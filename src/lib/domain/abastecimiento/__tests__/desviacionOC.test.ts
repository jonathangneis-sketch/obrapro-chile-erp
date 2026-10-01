import { describe, it, expect } from "vitest";
import { evaluarDesviacionOC } from "../desviacionOC";

const partidas = [
  { id: "p1", codigo: "01.01", subtotal: 1_000_000, costoComprometido: 300_000, costoIncurridoTotal: 200_000 },
  { id: "p2", codigo: "01.02", subtotal: 500_000 },
];

describe("evaluarDesviacionOC", () => {
  it("sin desviación cuando la exposición cabe en el presupuesto", () => {
    const r = evaluarDesviacionOC([{ partidaId: "p1", total: 400_000 }], partidas);
    expect(r.tieneDesviacion).toBe(false);
    expect(r.mensajeDesviacion).toBeUndefined();
    expect(r.omitida).toBe(false);
  });

  it("detecta sobregiro sumando comprometido + incurrido + OC", () => {
    const r = evaluarDesviacionOC([{ partidaId: "p1", total: 600_000 }], partidas);
    expect(r.tieneDesviacion).toBe(true);
    expect(r.partidas[0].exceso).toBe(100_000);
    expect(r.mensajeDesviacion).toContain("01.01");
  });

  it("agrupa varias líneas de la misma partida", () => {
    const r = evaluarDesviacionOC(
      [
        { partidaId: "p2", total: 300_000 },
        { partidaId: "p2", total: 300_000 },
      ],
      partidas,
    );
    expect(r.tieneDesviacion).toBe(true);
    expect(r.partidas[0].netoOC).toBe(600_000);
  });

  it("ignora líneas sin partida y partidas desconocidas", () => {
    const r = evaluarDesviacionOC(
      [{ total: 9_999_999 }, { partidaId: "zzz", total: 9_999_999 }],
      partidas,
    );
    expect(r.tieneDesviacion).toBe(false);
    expect(r.omitida).toBe(true);
  });

  it("no evalúa monedas distintas de CLP", () => {
    const r = evaluarDesviacionOC([{ partidaId: "p1", total: 99_999_999 }], partidas, "UF");
    expect(r.tieneDesviacion).toBe(false);
    expect(r.omitida).toBe(true);
  });
});
