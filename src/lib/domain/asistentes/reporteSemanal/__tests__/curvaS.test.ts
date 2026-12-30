import { describe, expect, it } from "vitest";
import {
  avanceRealActual,
  avanceRealPartida,
  calcularSpi,
  construirSerieCurva,
  domingosEntre,
  programadoEn,
  realAcumuladoDesdePartes,
  type ParteDiarioFuente,
  type PartidaFuente,
  type PuntoProgramadoFuente,
} from "..";

const curva: PuntoProgramadoFuente[] = [
  { fecha: "2026-09-06", avancePct: 0 },
  { fecha: "2026-09-13", avancePct: 10 },
  { fecha: "2026-09-20", avancePct: 30 },
  { fecha: "2026-09-27", avancePct: 100 },
];

const partida = (o: Partial<PartidaFuente> & { id: string }): PartidaFuente => ({
  codigo: o.id,
  descripcion: `Partida ${o.id}`,
  unidad: "m3",
  cantidad: 100,
  precioUnitario: 1000,
  subtotal: 100_000,
  ...o,
});

describe("programadoEn (interpolación de la curva del Gantt)", () => {
  it("interpola linealmente entre puntos semanales", () => {
    expect(programadoEn(curva, "2026-09-13")).toBe(10);
    expect(programadoEn(curva, "2026-09-16")).toBeCloseTo(10 + (20 * 3) / 7, 6);
  });
  it("0 antes del inicio y 100 después del término", () => {
    expect(programadoEn(curva, "2026-08-01")).toBe(0);
    expect(programadoEn(curva, "2026-12-31")).toBe(100);
    expect(programadoEn(curva, "2026-09-27")).toBe(100);
  });
  it("sin curva devuelve null (no inventa)", () => {
    expect(programadoEn([], "2026-09-13")).toBeNull();
    expect(programadoEn([{ fecha: "mala", avancePct: 5 }], "2026-09-13")).toBeNull();
  });
  it("ignora puntos desordenados o inválidos", () => {
    const rev = [...curva].reverse();
    expect(programadoEn(rev, "2026-09-20")).toBe(30);
    expect(programadoEn([...curva, { fecha: "x", avancePct: 99 }, { fecha: "2026-09-18", avancePct: Number.NaN }], "2026-09-20")).toBe(30);
  });
});

describe("avance real", () => {
  it("usa avancePct del presupuesto; si es 0 deriva de la cantidad ejecutada del parte diario", () => {
    expect(avanceRealPartida(partida({ id: "a", avancePct: 40, cantidadEjecutada: 90 }))).toEqual({ pct: 40, fuente: "avancePct" });
    expect(avanceRealPartida(partida({ id: "a", avancePct: 0, cantidadEjecutada: 25 }))).toEqual({ pct: 25, fuente: "cantidadEjecutada" });
    expect(avanceRealPartida(partida({ id: "a" }))).toEqual({ pct: 0, fuente: "ninguna" });
  });
  it("acota a 0–100 (sobre-ejecución no pasa de 100 %)", () => {
    expect(avanceRealPartida(partida({ id: "a", avancePct: 140 })).pct).toBe(100);
    expect(avanceRealPartida(partida({ id: "a", cantidadEjecutada: 500 })).pct).toBe(100);
    expect(avanceRealPartida(partida({ id: "a", avancePct: -5 })).pct).toBe(0);
  });
  it("pondera por presupuesto y declara la fuente", () => {
    const r = avanceRealActual([
      partida({ id: "a", subtotal: 300_000, avancePct: 50 }),
      partida({ id: "b", subtotal: 100_000, avancePct: 0, cantidadEjecutada: 100, cantidad: 100 }),
    ]);
    expect(r.pct).toBe(62.5);
    expect(r.fuente).toBe("mixta");
  });
  it("sin partidas con presupuesto no hay avance", () => {
    expect(avanceRealActual([])).toMatchObject({ pct: null, fuente: "sin_datos" });
    expect(avanceRealActual([partida({ id: "a", subtotal: 0 })])).toMatchObject({ pct: null, fuente: "sin_datos" });
  });
});

describe("reconstrucción del real desde los partes diarios", () => {
  const partidas = [partida({ id: "a", subtotal: 100_000, precioUnitario: 1000, cantidad: 100 }), partida({ id: "b", subtotal: 100_000, precioUnitario: 500, cantidad: 200 })];
  const parte = (fecha: string, a: number, b = 0): ParteDiarioFuente => ({
    fecha,
    fotosUrls: [],
    avance: [
      { partidaId: "a", nombre: "A", unidad: "m3", cantidadHoy: a },
      { partidaId: "b", nombre: "B", unidad: "m3", cantidadHoy: b },
    ],
  });

  it("acumula valor ejecutado ÷ presupuesto por fecha", () => {
    const m = realAcumuladoDesdePartes([parte("2026-09-08", 10), parte("2026-09-10", 10, 20)], partidas, ["2026-09-06", "2026-09-09", "2026-09-13"]);
    expect(m.get("2026-09-06")).toBeNull(); // antes del primer parte no se afirma 0 %
    expect(m.get("2026-09-09")).toBe(5); // 10 000 / 200 000
    expect(m.get("2026-09-13")).toBe(15); // (10+10)*1000 + 20*500 = 30 000
  });
  it("no excede el 100 % de una partida ni cuenta partidas sin presupuesto", () => {
    const m = realAcumuladoDesdePartes([parte("2026-09-08", 500)], partidas, ["2026-09-13"]);
    expect(m.get("2026-09-13")).toBe(50);
    const sinPres = realAcumuladoDesdePartes([parte("2026-09-08", 5)], [], ["2026-09-13"]);
    expect(sinPres.get("2026-09-13")).toBeNull();
  });
  it("ignora cantidades negativas o cero y partes con fecha inválida", () => {
    const m = realAcumuladoDesdePartes([parte("mala", 10), parte("2026-09-08", -5)], partidas, ["2026-09-13"]);
    expect(m.get("2026-09-13")).toBeNull();
  });
});

describe("SPI", () => {
  it("real ÷ programado con 2 decimales", () => {
    expect(calcularSpi(45, 50)).toBe(0.9);
    expect(calcularSpi(52.5, 50)).toBe(1.05);
  });
  it("sin base devuelve null, nunca 0 ni Infinity", () => {
    expect(calcularSpi(10, 0)).toBeNull();
    expect(calcularSpi(null, 50)).toBeNull();
    expect(calcularSpi(10, null)).toBeNull();
    expect(calcularSpi(-1, 10)).toBeNull();
  });
  it("real 0 sobre programado positivo es SPI 0 (es un dato, no una ausencia)", () => {
    expect(calcularSpi(0, 20)).toBe(0);
  });
});

describe("serie semanal", () => {
  const real = new Map<string, number | null>([["2026-09-13", 8], ["2026-09-20", 25]]);

  it("un punto por domingo, programado completo y real solo hasta la semana reportada", () => {
    const s = construirSerieCurva({ curvaProgramada: curva, finSemana: "2026-09-20", realPorFecha: real, realActual: 27, usarActualEnSemana: true });
    expect(s.map((p) => p.fecha)).toEqual(["2026-09-06", "2026-09-13", "2026-09-20", "2026-09-27"]);
    expect(s.map((p) => p.programado)).toEqual([0, 10, 30, 100]);
    expect(s.map((p) => p.real)).toEqual([null, 8, 27, null]);
  });
  it("usa el real reconstruido si la semana ya no es la vigente", () => {
    const s = construirSerieCurva({ curvaProgramada: curva, finSemana: "2026-09-20", realPorFecha: real, realActual: 27, usarActualEnSemana: false });
    expect(s.find((p) => p.fecha === "2026-09-20")?.real).toBe(25);
  });
  it("reporte a mitad de semana: el real se dibuja en la fecha de corte, no el domingo", () => {
    const s = construirSerieCurva({ curvaProgramada: curva, finSemana: "2026-09-20", realPorFecha: real, realActual: 20, usarActualEnSemana: true, fechaCorte: "2026-09-17" });
    const idxCorte = s.findIndex((p) => p.fecha === "2026-09-17");
    expect(idxCorte).toBeGreaterThan(0);
    expect(s[idxCorte].real).toBe(20);
    expect(s[idxCorte + 1].fecha).toBe("2026-09-20");
    expect(s[idxCorte + 1].real).toBeNull();
  });
  it("sin curva programada: sin programado en ningún punto (no inventa curva)", () => {
    const s = construirSerieCurva({ curvaProgramada: [], finSemana: "2026-09-20", realPorFecha: new Map(), realActual: 12, usarActualEnSemana: true });
    expect(s).toEqual([{ fecha: "2026-09-20", programado: null, real: 12 }]);
  });
  it("domingosEntre acota el largo y respeta el orden", () => {
    const d = domingosEntre("2000-01-01", "2026-09-20");
    expect(d.length).toBeLessThanOrEqual(260);
    expect([...d].sort()).toEqual(d);
  });
  it("programa muy largo: conserva la ventana que incluye la semana reportada", () => {
    const larga: PuntoProgramadoFuente[] = [{ fecha: "2015-01-04", avancePct: 0 }, { fecha: "2030-01-06", avancePct: 100 }];
    const s = construirSerieCurva({ curvaProgramada: larga, finSemana: "2026-09-20", realPorFecha: new Map(), realActual: null, usarActualEnSemana: false });
    expect(s.some((p) => p.fecha === "2026-09-20")).toBe(true);
    expect(s.length).toBeLessThanOrEqual(260);
  });
});
