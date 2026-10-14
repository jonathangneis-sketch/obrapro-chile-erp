import { describe, expect, it } from "vitest";
import { descripcionCurva, geometriaCurva, puntosSvg } from "../graficoCurva";
import type { PuntoCurva } from "../tipos";

const SERIE: PuntoCurva[] = [
  { fecha: "2026-09-27", programado: 10, real: 8 },
  { fecha: "2026-10-04", programado: 20, real: 15 },
  { fecha: "2026-10-11", programado: 30, real: 31 },
  { fecha: "2026-10-18", programado: 45, real: 40 },
  { fecha: "2026-10-25", programado: 60, real: null },
  { fecha: "2026-11-01", programado: 100, real: null },
];

describe("geometriaCurva", () => {
  it("el eje Y es siempre 0–100 y 100 queda arriba", () => {
    const g = geometriaCurva(SERIE, { ancho: 600, alto: 260, finSemana: "2026-10-18" });
    expect(g.marcasY.map((m) => m.etiqueta)).toEqual(["0 %", "25 %", "50 %", "75 %", "100 %"]);
    expect(g.marcasY[0].posicion).toBe(g.area.y1);
    expect(g.marcasY[4].posicion).toBe(g.area.y0);
  });

  it("el eje X es proporcional a los días y respeta los márgenes", () => {
    const g = geometriaCurva(SERIE, { ancho: 600, alto: 260 });
    const [a, b, c] = g.programado[0];
    expect(a.x).toBe(g.area.x0);
    expect(g.programado[0][5].x).toBe(g.area.x1);
    // Semanas iguales → separaciones iguales.
    expect(b.x - a.x).toBeCloseTo(c.x - b.x, 6);
    for (const p of g.programado[0]) {
      expect(p.y).toBeGreaterThanOrEqual(g.area.y0);
      expect(p.y).toBeLessThanOrEqual(g.area.y1);
    }
  });

  it("el real se corta donde no hay dato: no se une con nada ni se supone 0", () => {
    const g = geometriaCurva(SERIE, { ancho: 600, alto: 260 });
    expect(g.real).toHaveLength(1);
    expect(g.real[0]).toHaveLength(4);
    expect(g.puntosReales.map((p) => p.valor)).toEqual([8, 15, 31, 40]);
  });

  it("un hueco en medio del real deja dos tramos", () => {
    const serie = SERIE.map((p) => (p.fecha === "2026-10-11" ? { ...p, real: null } : p));
    expect(geometriaCurva(serie, { ancho: 600, alto: 260 }).real).toHaveLength(2);
  });

  it("marca la semana reportada solo si cae dentro del rango", () => {
    expect(geometriaCurva(SERIE, { ancho: 600, alto: 260, finSemana: "2026-10-18" }).xSemana).not.toBeNull();
    expect(geometriaCurva(SERIE, { ancho: 600, alto: 260, finSemana: "2027-01-03" }).xSemana).toBeNull();
    expect(geometriaCurva(SERIE, { ancho: 600, alto: 260 }).xSemana).toBeNull();
  });

  it("sin ningún valor el gráfico está vacío (no se dibuja un eje en blanco)", () => {
    const g = geometriaCurva([{ fecha: "2026-10-18", programado: null, real: null }], { ancho: 600, alto: 260 });
    expect(g.vacia).toBe(true);
    expect(g.programado).toEqual([]);
    expect(geometriaCurva([], { ancho: 600, alto: 260 }).vacia).toBe(true);
  });

  it("sin Gantt: un solo punto real se dibuja centrado, sin curva programada", () => {
    const g = geometriaCurva([{ fecha: "2026-10-18", programado: null, real: 42.5 }], { ancho: 600, alto: 260 });
    expect(g.vacia).toBe(false);
    expect(g.programado).toEqual([]);
    expect(g.puntosReales).toHaveLength(1);
    expect(g.puntosReales[0].x).toBeCloseTo((g.area.x0 + g.area.x1) / 2, 6);
  });

  it("limita las etiquetas del eje X y conserva la primera y la última", () => {
    const larga: PuntoCurva[] = Array.from({ length: 40 }, (_, i) => ({
      fecha: new Date(Date.UTC(2026, 0, 4 + 7 * i)).toISOString().slice(0, 10),
      programado: i,
      real: null,
    }));
    const g = geometriaCurva(larga, { ancho: 600, alto: 260 });
    expect(g.marcasX.length).toBeLessThanOrEqual(7);
    expect(g.marcasX[0].fecha).toBe(larga[0].fecha);
    expect(g.marcasX[g.marcasX.length - 1].fecha).toBe(larga[39].fecha);
  });

  it("ignora fechas inválidas y valores fuera de rango no salen del área", () => {
    const g = geometriaCurva(
      [
        { fecha: "no-es-fecha", programado: 50, real: 50 },
        { fecha: "2026-10-04", programado: 140, real: -5 },
        { fecha: "2026-10-11", programado: 20, real: 10 },
      ],
      { ancho: 600, alto: 260 },
    );
    for (const p of [...g.programado.flat(), ...g.real.flat()]) {
      expect(p.y).toBeGreaterThanOrEqual(g.area.y0);
      expect(p.y).toBeLessThanOrEqual(g.area.y1);
    }
  });

  it("las dimensiones mínimas evitan áreas negativas en pantallas angostas", () => {
    const g = geometriaCurva(SERIE, { ancho: 10, alto: 10 });
    expect(g.area.x1).toBeGreaterThan(g.area.x0);
    expect(g.area.y1).toBeGreaterThan(g.area.y0);
  });
});

describe("puntosSvg y descripcionCurva", () => {
  it("serializa con dos decimales", () => {
    expect(puntosSvg([{ x: 1, y: 2.345 }, { x: 3.1, y: 4 }])).toBe("1.00,2.35 3.10,4.00");
  });

  it("la descripción solo repite cifras del snapshot", () => {
    const d = descripcionCurva(SERIE);
    expect(d).toContain("40 %");
    expect(d).toContain("45 %");
    expect(d).toContain("18-10-2026");
  });

  it("dice cuando no hay datos o no hay curva programada", () => {
    expect(descripcionCurva([])).toBe("Sin datos para dibujar la curva S.");
    expect(descripcionCurva([{ fecha: "2026-10-18", programado: null, real: 12 }])).toContain("No hay curva programada.");
  });
});
