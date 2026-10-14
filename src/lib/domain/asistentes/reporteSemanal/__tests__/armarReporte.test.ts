import { describe, expect, it } from "vitest";
import { armarCifras, calcularPpcSemana, estaAbierta, fechaCorteDe, resumirIncidencias, type EntradaReporte } from "..";
import { entradaCompleta, SEMANA } from "./fixtures";

describe("armarCifras — obra con todos los datos", () => {
  const c = armarCifras(entradaCompleta());

  it("avance real, programado y brecha al cierre de la semana", () => {
    // real = (600k·50 % + 400k·20 %) ÷ 1 000k = 38 %
    expect(c.indicadores.realAcumulado).toBe(38);
    expect(c.indicadores.programadoAcumulado).toBe(45);
    expect(c.indicadores.brechaAcumulado).toBe(-7);
    expect(c.indicadores.fuenteReal).toBe("avancePct");
  });

  it("SPI acumulado y semanal (la semana usa el snapshot previo)", () => {
    expect(c.indicadores.spiAcumulado).toBe(0.84); // 38 / 45
    expect(c.indicadores.realSemana).toBe(7); // 38 − 31
    expect(c.indicadores.programadoSemana).toBe(15); // 45 − 30
    expect(c.indicadores.spiSemanal).toBe(0.47); // 7 / 15
  });

  it("curva S: programado punteado completo y real solo hasta la semana reportada", () => {
    const fechas = c.curva.map((p) => p.fecha);
    expect(fechas[0]).toBe("2026-10-04");
    expect(fechas).toContain("2026-10-18");
    expect(fechas.at(-1)).toBe("2026-11-01");
    expect(c.curva.find((p) => p.fecha === "2026-10-18")).toMatchObject({ programado: 45, real: 38 });
    expect(c.curva.find((p) => p.fecha === "2026-11-01")?.real).toBeNull();
    expect(c.curva.find((p) => p.fecha === "2026-10-11")?.real).not.toBeNull();
  });

  it("PPC: solo cuentan las tarjetas comprometidas para terminar en la semana", () => {
    expect(c.ppc).toEqual({ planificadas: 4, cumplidas: 3, ppc: 75 });
  });

  it("partidas más atrasadas con días y puntos de desvío, de mayor a menor", () => {
    expect(c.partidasAtrasadas.map((p) => p.partidaId)).toEqual(["pB", "pA"]);
    expect(c.partidasAtrasadas[0]).toMatchObject({ nombre: "Moldaje de muros", codigo: "B.1", planificadoPct: 85.7, realPct: 20, desvioPct: 65.7, diasAtraso: 5 });
    expect(c.partidasAtrasadas[1]).toMatchObject({ planificadoPct: 65, realPct: 50, desvioPct: 15, diasAtraso: 3 });
  });

  it("fotos y metrados cuentan solo la semana (lunes–domingo)", () => {
    expect(c.fotos.total).toBe(5);
    expect(c.fotos.diasConFotos).toBe(2);
    expect(c.fotos.enlaces).toHaveLength(4); // f3 repetida se deduplica
    expect(c.partes.diasConParte).toBe(2);
    expect(c.metrados.map((m) => [m.partidaId, m.cantidadSemana])).toEqual([["pA", 10], ["pB", 10]]);
    expect(c.metrados[0]).toMatchObject({ cantidadAcumulada: 50, cantidadContrato: 100, unidad: "m3" });
  });

  it("incidencias: abiertas, nuevas de la semana y fuente caída como 'sin datos'", () => {
    expect(c.incidencias.rdi).toEqual({ disponible: true, abiertas: 2, nuevasSemana: 2 });
    expect(c.incidencias.ncr).toEqual({ disponible: false, abiertas: 0, nuevasSemana: 0 });
    expect(c.incidencias.sso).toEqual({ disponible: true, accidentesSemana: 1, diasPerdidosSemana: 3, sinResolver: 1 });
    expect(c.faltantes.avisos.join(" ")).toMatch(/incidencias/);
  });

  it("no declara faltantes de lo que sí hay", () => {
    expect(c.faltantes).toMatchObject({ sinGantt: false, sinPresupuesto: false, sinPartesDiarios: false, sinPlanSemanal: false });
  });

  it("el corte es el instante de generación y es determinista", () => {
    expect(c.corte).toBe("2026-10-18T22:00:00.000Z");
    expect(fechaCorteDe(c)).toBe("2026-10-18");
    expect(armarCifras(entradaCompleta())).toEqual(c);
  });
});

describe("armarCifras — datos faltantes (no inventa)", () => {
  it("sin Gantt: sin curva programada, sin SPI, y lo dice", () => {
    const e = { ...entradaCompleta(), tareas: null, curvaProgramada: [] };
    const c = armarCifras(e);
    expect(c.faltantes.sinGantt).toBe(true);
    expect(c.faltantes.avisos.some((a) => /Carta Gantt/.test(a))).toBe(true);
    expect(c.indicadores.programadoAcumulado).toBeNull();
    expect(c.indicadores.programadoSemana).toBeNull();
    expect(c.indicadores.brechaAcumulado).toBeNull();
    expect(c.indicadores.spiAcumulado).toBeNull();
    expect(c.indicadores.spiSemanal).toBeNull();
    expect(c.partidasAtrasadas).toEqual([]);
    expect(c.curva.every((p) => p.programado === null)).toBe(true);
    expect(c.curva).toHaveLength(1);
    expect(c.curva[0].real).toBe(38);
    expect(c.indicadores.realAcumulado).toBe(38); // el avance real sí se conoce
  });

  it("Gantt con tareas pero sin curva S: aviso distinto, atrasos sí se calculan", () => {
    const e = { ...entradaCompleta(), curvaProgramada: [] };
    const c = armarCifras(e);
    expect(c.faltantes.sinGantt).toBe(true);
    expect(c.faltantes.avisos[0]).toMatch(/sin curva S|no tiene curva S/);
    expect(c.partidasAtrasadas.length).toBeGreaterThan(0);
  });

  it("sin presupuesto: no hay avance real, no hay curva real ni SPI", () => {
    const c = armarCifras({ ...entradaCompleta(), partidas: [], realCierreSemanaAnterior: null });
    expect(c.faltantes.sinPresupuesto).toBe(true);
    expect(c.indicadores.realAcumulado).toBeNull();
    expect(c.indicadores.spiAcumulado).toBeNull();
    expect(c.indicadores.fuenteReal).toBe("sin_datos");
    expect(c.curva.every((p) => p.real === null)).toBe(true);
    expect(c.metrados[0].cantidadAcumulada).toBeNull();
  });

  it("sin partes diarios: fotos 0, metrados vacíos, y avisa", () => {
    const c = armarCifras({ ...entradaCompleta(), partes: [] });
    expect(c.faltantes.sinPartesDiarios).toBe(true);
    expect(c.fotos).toEqual({ total: 0, diasConFotos: 0, enlaces: [], sinEnlace: 0 });
    expect(c.metrados).toEqual([]);
    expect(c.partes.diasConParte).toBe(0);
  });

  it("fotos incrustadas (data:) o locales (blob:) se cuentan pero NO entran al snapshot (límite de 1 MiB por documento)", () => {
    const enorme = "data:image/jpeg;base64," + "A".repeat(2_000_000);
    const e = entradaCompleta();
    e.partes = [
      { fecha: "2026-10-13", avance: [], fotosUrls: [enorme, "blob:https://app/abc", "https://storage/x.jpg", "  ", ""] },
      { fecha: "2026-10-14", avance: [], fotosUrls: ["javascript:alert(1)", "https://" + "a".repeat(3000)] },
    ];
    const c = armarCifras(e);
    expect(c.fotos.total).toBe(5);
    expect(c.fotos.enlaces).toEqual(["https://storage/x.jpg"]);
    expect(c.fotos.sinEnlace).toBe(4);
    expect(JSON.stringify(c).length).toBeLessThan(50_000);
  });

  it("los enlaces de fotos se limitan a 12 y se deduplican", () => {
    const e = entradaCompleta();
    e.partes = [{ fecha: "2026-10-13", avance: [], fotosUrls: [...Array.from({ length: 20 }, (_, i) => `https://s/${i}.jpg`), "https://s/0.jpg"] }];
    const c = armarCifras(e);
    expect(c.fotos.total).toBe(21);
    expect(c.fotos.enlaces).toHaveLength(12);
    expect(c.fotos.sinEnlace).toBe(0);
  });

  it("sin plan semanal: PPC null (no 0 %)", () => {
    const c = armarCifras({ ...entradaCompleta(), tarjetas: null });
    expect(c.ppc).toEqual({ planificadas: 0, cumplidas: 0, ppc: null });
    expect(c.faltantes.sinPlanSemanal).toBe(true);
    expect(c.faltantes.avisos.some((a) => /plan semanal/.test(a))).toBe(true);
  });

  it("tarjetas existentes pero ninguna comprometida esta semana: PPC null con aviso específico", () => {
    const c = armarCifras({ ...entradaCompleta(), tarjetas: [{ id: "x", estado: "TERMINADA", fin: "2026-12-01" }] });
    expect(c.ppc.ppc).toBeNull();
    expect(c.faltantes.avisos.some((a) => /comprometida/.test(a))).toBe(true);
  });

  it("todo vacío: el reporte se arma igual, solo con avisos", () => {
    const vacio: EntradaReporte = {
      proyecto: { id: "o", nombre: "Obra vacía" },
      semana: SEMANA,
      generadoEn: new Date("2026-10-18T22:00:00Z"),
      partidas: [],
      tareas: null,
      curvaProgramada: [],
      partes: [],
      tarjetas: null,
      incidencias: { rdi: null, ncr: null, sso: null },
      realCierreSemanaAnterior: null,
    };
    const c = armarCifras(vacio);
    expect(c.indicadores.realAcumulado).toBeNull();
    expect(c.curva).toEqual([]);
    expect(c.faltantes.avisos.length).toBeGreaterThanOrEqual(4);
    expect(c.ppc.ppc).toBeNull();
  });
});

describe("armarCifras — momento de generación", () => {
  it("a mitad de semana: el programado se toma a la fecha de corte y se avisa", () => {
    const e = { ...entradaCompleta(), generadoEn: new Date("2026-10-14T15:00:00Z") }; // miércoles 12:00 local
    const c = armarCifras(e);
    expect(fechaCorteDe(c)).toBe("2026-10-14");
    // 10-11 → 30 y 10-18 → 45: el 10-14 son 3/7 del tramo → 36.4
    expect(c.indicadores.programadoAcumulado).toBe(36.4);
    expect(c.faltantes.avisos.some((a) => /antes del domingo/.test(a))).toBe(true);
    const ultimaConReal = [...c.curva].reverse().find((p) => p.real !== null);
    expect(ultimaConReal?.fecha).toBe("2026-10-14");
  });

  it("semana ya cerrada hace tiempo: el real sale de los partes, no del presupuesto de hoy", () => {
    const e = { ...entradaCompleta(), generadoEn: new Date("2026-11-20T15:00:00Z"), realCierreSemanaAnterior: null };
    const c = armarCifras(e);
    // Reconstrucción: (10+5+5)·6000 + 10·2000 = 140 000 ÷ 1 000 000 = 14 %
    expect(c.indicadores.realAcumulado).toBe(14);
    expect(c.indicadores.fuenteReal).toBe("partes_diarios");
    // Cierre previo: 10·6000 = 60 000 → 6 %; semana = 8 puntos
    expect(c.indicadores.realSemana).toBe(8);
  });

  it("lunes siguiente (hasta 24 h después del domingo) todavía usa el avance actual", () => {
    const c = armarCifras({ ...entradaCompleta(), generadoEn: new Date("2026-10-19T14:00:00Z") });
    expect(c.indicadores.realAcumulado).toBe(38);
  });

  it("el primer parte cae dentro de la semana: el cierre anterior se toma como 0", () => {
    const e = entradaCompleta();
    e.partes = e.partes.filter((p) => p.fecha >= "2026-10-12");
    e.realCierreSemanaAnterior = null;
    const c = armarCifras({ ...e, generadoEn: new Date("2026-11-20T15:00:00Z") });
    expect(c.indicadores.realSemana).toBe(c.indicadores.realAcumulado);
  });

  it("avance real derivado de cantidad ejecutada cuando el presupuesto no tiene avancePct", () => {
    const e = entradaCompleta();
    e.partidas = e.partidas.map((p) => ({ ...p, avancePct: 0 }));
    const c = armarCifras(e);
    // A: 50/100 = 50 %; B: 40/200 = 20 % → 38 %
    expect(c.indicadores.realAcumulado).toBe(38);
    expect(c.indicadores.fuenteReal).toBe("cantidadEjecutada");
    expect(c.faltantes.avisos.some((a) => /cantidad ejecutada/.test(a))).toBe(true);
  });

  it("SPI semanal null cuando el real de la semana sería negativo (corrección a la baja)", () => {
    const c = armarCifras({ ...entradaCompleta(), realCierreSemanaAnterior: 60 });
    expect(c.indicadores.realSemana).toBe(-22);
    expect(c.indicadores.spiSemanal).toBeNull();
  });
});

describe("piezas sueltas", () => {
  it("estaAbierta reconoce las variantes de estado del repo", () => {
    for (const e of ["Abierta", "ABIERTA", "abierto", "pendiente", "Pendiente", "En revisión", "en_proceso"]) expect(estaAbierta(e)).toBe(true);
    for (const e of ["Cerrada", "cerrado", "resuelta", "anulada", "", undefined, null]) expect(estaAbierta(e)).toBe(false);
  });

  it("incidencias sin fecha cuentan como abiertas pero no como 'nuevas'", () => {
    expect(resumirIncidencias([{ estado: "Abierta", fecha: null }], SEMANA)).toEqual({ disponible: true, abiertas: 1, nuevasSemana: 0 });
  });

  it("PPC con todas cumplidas es 100 y con ninguna es 0 (si hubo comprometidas)", () => {
    const t = (estado: string) => ({ id: estado, estado, fin: "2026-10-15" });
    expect(calcularPpcSemana([t("TERMINADA"), t("TERMINADA")], SEMANA).ppc).toBe(100);
    expect(calcularPpcSemana([t("EN_CURSO"), t("BLOQUEADA")], SEMANA).ppc).toBe(0);
  });
});
