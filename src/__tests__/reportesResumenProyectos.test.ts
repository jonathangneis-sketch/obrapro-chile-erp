import { describe, it, expect } from "vitest";
import { proyectosParaReporte, resumenCartera } from "../lib/domain/reportes/resumenProyectos";

describe("reportes — proyectos con las formas que existen en la base", () => {
  it("una obra creada desde la pantalla nueva muestra presupuesto, cliente y estado", () => {
    const [p] = proyectosParaReporte([
      { id: "a", nombre: "Edificio Sur", estado: "ACTIVO", presupuestoVenta: 120_000_000, mandante: "Inmobiliaria Andes", moneda: "CLP" },
    ]);
    expect(p.presupuesto).toBe(120_000_000);
    expect(p.cliente).toBe("Inmobiliaria Andes");
    expect(p.fase).toBe("ejecucion");
    expect(p.etiquetaFase).toBe("En ejecución");
  });

  it("una obra antigua sigue leyéndose", () => {
    const [p] = proyectosParaReporte([
      { id: "b", nombre: "Bodega", estado: "activo", presupuestoTotal: 5_000_000, cliente: "Cliente X", avanceFisico: "40" },
    ]);
    expect(p).toMatchObject({ presupuesto: 5_000_000, cliente: "Cliente X", fase: "ejecucion", avance: 40, moneda: "CLP" });
  });

  it("estado ADJUDICADO o EN_EJECUCION cuenta como en ejecución", () => {
    const r = proyectosParaReporte([
      { id: "c", nombre: "A", estado: "ADJUDICADO" },
      { id: "d", nombre: "B", estado: "EN_EJECUCION" },
    ]);
    expect(r.map((x) => x.fase)).toEqual(["ejecucion", "ejecucion"]);
  });

  it("sin avance registrado queda en null («—»), no en 0 %", () => {
    const [r] = proyectosParaReporte([{ id: "g", nombre: "Sin avance" }]);
    expect(r.avance).toBeNull();
  });

  it("el avance se limita entre 0 y 100", () => {
    const r = proyectosParaReporte([
      { id: "e", nombre: "A", avance: 140 },
      { id: "f", nombre: "B", avance: -5 },
    ]);
    expect(r.map((x) => x.avance)).toEqual([100, 0]);
  });
});

describe("reportes — resumen de cartera", () => {
  const docs = [
    { id: "1", nombre: "En pesos", estado: "ACTIVO", presupuestoVenta: 100_000_000, moneda: "CLP" },
    { id: "2", nombre: "En UF", estado: "ACTIVO", presupuestoVenta: 1_000, moneda: "UF" },
    { id: "3", nombre: "Estudio", estado: "EN_ESTUDIO", presupuestoVenta: 999_999_999, moneda: "CLP" },
    { id: "4", nombre: "Cerrada", estado: "FINALIZADO", presupuestoVenta: 888_888_888, moneda: "CLP" },
  ];

  it("convierte las obras en UF con el valor del día y no cuenta estudios ni cerradas", () => {
    const r = resumenCartera(proyectosParaReporte(docs), 40_000);
    expect(r.activos).toBe(2);
    expect(r.presupuestoCLP).toBe(100_000_000 + 1_000 * 40_000);
    expect(r.obrasEnUFSinConvertir).toBe(0);
  });

  it("sin valor de UF no suma la obra en UF como si fueran pesos: la avisa", () => {
    const r = resumenCartera(proyectosParaReporte(docs), 0);
    expect(r.presupuestoCLP).toBe(100_000_000);
    expect(r.obrasEnUFSinConvertir).toBe(1);
  });
});
