import { describe, expect, it } from "vitest";
import {
  calcularCuadroDesdeEstado,
  estadoCuadroInicial,
  filaCuadroVacia,
  normalizarEstadoCuadro,
  numeroDeTexto,
} from "@/lib/sanitario/ridaa/cuadroEstado";
import { perdidaUnitariaHazenWilliams } from "@/lib/sanitario/ridaa";

describe("estado editable del cuadro por tramos (Art. 52 b.e)", () => {
  it("numeroDeTexto acepta coma y rechaza vacío y basura", () => {
    expect(numeroDeTexto("12,5")).toBe(12.5);
    expect(numeroDeTexto(" 3 ")).toBe(3);
    expect(numeroDeTexto("")).toBeNull();
    expect(numeroDeTexto("abc")).toBeNull();
  });

  it("estado inicial o corrupto: sin tramos, no calcula y lo dice", () => {
    for (const raw of [undefined, null, 4, "x"]) {
      const e = normalizarEstadoCuadro(raw);
      expect(e.tramos).toEqual([]);
      const c = calcularCuadroDesdeEstado(e);
      expect(c.resultado).toBeNull();
      expect(c.faltantes).toContain("al menos un tramo");
    }
  });

  it("no inventa datos: cada campo vacío figura como faltante y no se calcula", () => {
    const e = estadoCuadroInicial();
    e.tramos = [filaCuadroVacia("T1", "1", "2")];
    const c = calcularCuadroDesdeEstado(e);
    expect(c.resultado).toBeNull();
    expect(c.faltantes).toEqual(
      expect.arrayContaining([
        "cota de terreno del origen",
        "presión disponible en el origen",
        "T1: longitud real",
        "T1: gasto de diseño",
        "T1: diámetro interior",
        "T1: cota de terreno",
      ]),
    );
  });

  it("calcula con los datos completos: pérdida = j·(L real + L equivalente) y presión", () => {
    const e = estadoCuadroInicial();
    e.origen = { nodo: "1", cotaTerrenoM: "100", presionMca: "20" };
    e.tramos = [
      {
        ...filaCuadroVacia("T1", "1", "2"),
        longitudRealM: "10",
        longitudEquivalenteM: "2",
        gastoDisenoLmin: "20",
        gastoInstaladoLmin: "30",
        diametroInteriorMm: "19,94",
        cotaTerrenoHastaM: "100",
        alturaArtefactoM: "1",
      },
    ];
    const c = calcularCuadroDesdeEstado(e);
    expect(c.faltantes).toEqual([]);
    const fila = c.resultado!.filas[0];
    const j = perdidaUnitariaHazenWilliams(20, 19.94, 140); // cobre: C=140
    expect(fila.perdidaUnitaria).toBeCloseTo(j, 12);
    expect(fila.perdidaTramoMca).toBeCloseTo(j * 12, 10);
    // presión = (100 + 20) − pérdida − (100 + 1)
    expect(fila.presionMca).toBeCloseTo(19 - j * 12, 10);
    // v = Q/A con Q = 20 L/min = 3,333e-4 m³/s y D = 19,94 mm
    expect(fila.velocidadMs).toBeCloseTo(3.3333e-4 / (Math.PI * 0.01994 ** 2 / 4), 3);
  });

  it("desde matriz exige 4 m.c.a. (NCh 2485 §5.6.1): con 30 m.c.a. cumple, con 3 no cumple", () => {
    const e = estadoCuadroInicial();
    e.origen = { nodo: "1", cotaTerrenoM: "0", presionMca: "30" };
    e.tramos = [
      { ...filaCuadroVacia("T1", "1", "2"), longitudRealM: "5", gastoDisenoLmin: "10", diametroInteriorMm: "19.94", cotaTerrenoHastaM: "0" },
    ];
    const r = calcularCuadroDesdeEstado(e).resultado!;
    expect(r.resumen.presionMinNormativaMca).toBe(4);
    expect(r.resumen.estadoPresion).toBe("CUMPLE");
    e.origen = { nodo: "1", cotaTerrenoM: "0", presionMca: "3" };
    const baja = calcularCuadroDesdeEstado(e).resultado!;
    expect(baja.resumen.estadoPresion).toBe("NO_CUMPLE");
    expect(baja.resumen.estadoGeneral).toBe("NO_CUMPLE");
  });

  it("con medios mecánicos exige 7 m.c.a. (Art. 52 d.a)", () => {
    const e = estadoCuadroInicial();
    e.abastecimiento = "MECANICO";
    e.origen = { nodo: "1", cotaTerrenoM: "0", presionMca: "6" };
    e.tramos = [
      { ...filaCuadroVacia("T1", "1", "2"), longitudRealM: "1", gastoDisenoLmin: "5", diametroInteriorMm: "19.94", cotaTerrenoHastaM: "0" },
    ];
    expect(calcularCuadroDesdeEstado(e).resultado!.resumen.estadoPresion).toBe("NO_CUMPLE");
  });
});
