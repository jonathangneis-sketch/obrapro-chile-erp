import { describe, it, expect } from "vitest";
import {
  paretoPartidas,
  controlarPartida,
  controlarPresupuesto,
  peoresDesviaciones,
  simularEscenarios,
  auditarPresupuesto,
  type PartidaPresupuesto,
} from "../index";

const P = (o: Partial<PartidaPresupuesto> & { id: string }): PartidaPresupuesto => {
  const cantidad = o.cantidad ?? 10;
  const precio = o.precioUnitario ?? 1000;
  return {
    codigo: o.id,
    descripcion: `Partida ${o.id}`,
    unidad: "m2",
    cantidad,
    precioUnitario: precio,
    subtotal: cantidad * precio,
    ...o,
  };
};

describe("paretoPartidas", () => {
  it("clasifica A/B/C por monto acumulado y suma 100 %", () => {
    const ps = [
      P({ id: "1", cantidad: 1, precioUnitario: 70 }),
      P({ id: "2", cantidad: 1, precioUnitario: 15 }),
      P({ id: "3", cantidad: 1, precioUnitario: 10 }),
      P({ id: "4", cantidad: 1, precioUnitario: 5 }),
    ];
    const r = paretoPartidas(ps);
    expect(r.total).toBe(100);
    expect(r.filas.map((f) => f.id)).toEqual(["1", "2", "3", "4"]);
    expect(r.filas.map((f) => f.clase)).toEqual(["A", "A", "B", "C"]);
    expect(r.filas[3].pctAcumulado).toBeCloseTo(1, 10);
    expect(r.porClase.A.pct + r.porClase.B.pct + r.porClase.C.pct).toBeCloseTo(1, 10);
  });

  it("ignora partidas sin monto y no divide por cero", () => {
    const r = paretoPartidas([P({ id: "x", cantidad: 0, precioUnitario: 0 })]);
    expect(r.total).toBe(0);
    expect(r.filas).toEqual([]);
  });

  it("respeta cortes configurables", () => {
    const ps = [P({ id: "1", precioUnitario: 60, cantidad: 1 }), P({ id: "2", precioUnitario: 40, cantidad: 1 })];
    expect(paretoPartidas(ps, { corteA: 0.5 }).filas.map((f) => f.clase)).toEqual(["A", "B"]);
  });
});

describe("controlarPartida", () => {
  it("proyecta el cierre con costo/avance y detecta sobrecosto crítico", () => {
    const c = controlarPartida(
      P({ id: "a", cantidad: 1, precioUnitario: 1000, avancePct: 50, costoIncurridoTotal: 650 }),
    );
    expect(c.estimadoAlCierre).toBeCloseTo(1300, 6);
    expect(c.desviacionProyectada).toBeCloseTo(-300, 6);
    expect(c.estado).toBe("CRITICO");
    expect(c.alertas).toContain("SOBRECOSTO_PROYECTADO");
    expect(c.cpi).toBeCloseTo(500 / 650, 6);
  });

  it("está OK cuando el costo va por debajo del avance", () => {
    const c = controlarPartida(
      P({ id: "b", cantidad: 1, precioUnitario: 1000, avancePct: 50, costoIncurridoTotal: 400 }),
    );
    expect(c.estimadoAlCierre).toBeCloseTo(800, 6);
    expect(c.estado).toBe("OK");
    expect(c.alertas).toEqual([]);
  });

  it("el comprometido no se suma al real pero sí sube el cierre mínimo", () => {
    const c = controlarPartida(
      P({ id: "c", cantidad: 1, precioUnitario: 1000, avancePct: 0, costoComprometido: 1200 }),
    );
    expect(c.costoReal).toBe(0);
    expect(c.estimadoAlCierre).toBe(1200);
    expect(c.alertas).toContain("SOBRECOMPROMETIDO");
    expect(c.disponible).toBe(-200);
  });

  it("avisa de costo sin avance y de avance sin costo", () => {
    expect(
      controlarPartida(P({ id: "d", avancePct: 0, costoIncurridoTotal: 100 })).alertas,
    ).toContain("COSTO_SIN_AVANCE");
    const sinCosto = controlarPartida(P({ id: "e", avancePct: 40 }));
    expect(sinCosto.alertas).toContain("AVANCE_SIN_COSTO");
    expect(sinCosto.estimadoAlCierre).toBe(sinCosto.presupuesto);
  });

  it("sin datos no marca estado", () => {
    expect(controlarPartida(P({ id: "f" })).estado).toBe("SIN_DATOS");
  });

  it("acota avance fuera de rango sin romper el cálculo", () => {
    const c = controlarPartida(P({ id: "g", avancePct: 250, costoIncurridoTotal: 10 }));
    expect(c.avance).toBe(1);
  });
});

describe("controlarPresupuesto", () => {
  const ps = [
    P({ id: "1", especialidad: "Eléctrica", cantidad: 1, precioUnitario: 1000, avancePct: 50, costoIncurridoTotal: 700 }),
    P({ id: "2", cantidad: 1, precioUnitario: 1000, avancePct: 50, costoIncurridoTotal: 400 }),
  ];
  it("totaliza y agrupa por especialidad, con 'General' por defecto", () => {
    const r = controlarPresupuesto(ps);
    expect(r.totales.presupuesto).toBe(2000);
    expect(r.totales.costoReal).toBe(1100);
    expect(r.totales.avance).toBeCloseTo(0.5, 10);
    expect(Object.keys(r.porEspecialidad).sort()).toEqual(["Eléctrica", "General"]);
    expect(r.totales.partidasCriticas).toBe(1);
  });
  it("ordena las peores desviaciones", () => {
    const r = controlarPresupuesto(ps);
    expect(peoresDesviaciones(r.filas).map((f) => f.id)).toEqual(["1"]);
  });
});

describe("simularEscenarios", () => {
  const ps = [
    P({ id: "1.1", especialidad: "Estructura", cantidad: 1, precioUnitario: 1000 }),
    P({ id: "2.1", especialidad: "Instalaciones", cantidad: 1, precioUnitario: 500 }),
  ];
  it("calcula el impacto de cada escenario y el combinado", () => {
    const r = simularEscenarios(ps, [
      { id: "e1", nombre: "Estructura +10 %", filtro: { especialidad: "Estructura" }, variacionPct: 10 },
      { id: "e2", nombre: "Capítulo 2 −20 %", filtro: { prefijoCodigo: "2." }, variacionPct: -20 },
    ]);
    expect(r.base.costoDirecto).toBe(1500);
    expect(r.resultados[0].deltaCostoDirecto).toBeCloseTo(100, 6);
    expect(r.resultados[0].partidasAfectadas).toBe(1);
    expect(r.resultados[1].deltaCostoDirecto).toBeCloseTo(-100, 6);
    expect(r.combinado.deltaCostoDirecto).toBeCloseTo(0, 6);
  });
  it("traslada el efecto al total con la función de cierre", () => {
    const cierre = (cd: number) => cd * 1.5;
    const r = simularEscenarios(
      ps,
      [{ id: "e", nombre: "todo +10 %", variacionPct: 10 }],
      cierre,
    );
    expect(r.base.totalConCierre).toBeCloseTo(2250, 6);
    expect(r.resultados[0].deltaTotalConCierre).toBeCloseTo(225, 6);
  });
  it("rechaza variaciones no numéricas", () => {
    expect(() => simularEscenarios(ps, [{ id: "x", nombre: "malo", variacionPct: NaN }])).toThrow();
  });
});

describe("auditarPresupuesto", () => {
  it("un presupuesto limpio no tiene hallazgos", () => {
    const r = auditarPresupuesto([P({ id: "1" }), P({ id: "2" })]);
    expect(r.hallazgos).toEqual([]);
  });

  it("detecta errores aritméticos, duplicados y rangos", () => {
    const r = auditarPresupuesto([
      P({ id: "a", codigo: "1.1", precioUnitario: 0, subtotal: 0 }),
      P({ id: "b", codigo: "1.1", subtotal: 5000 }),
      P({ id: "c", unidad: " ", avancePct: 120 }),
      P({ id: "d", cantidad: 10, cantidadEjecutada: 12 }),
    ]);
    const reglas = r.hallazgos.map((h) => h.regla);
    expect(reglas).toContain("PRECIO_NO_POSITIVO");
    expect(reglas).toContain("CODIGO_DUPLICADO");
    expect(reglas).toContain("SUBTOTAL_INCONSISTENTE");
    expect(reglas).toContain("UNIDAD_VACIA");
    expect(reglas).toContain("AVANCE_FUERA_DE_RANGO");
    expect(reglas).toContain("EJECUTADO_SOBRE_CONTRATADO");
    expect(r.errores).toBeGreaterThan(0);
    expect(r.hallazgos[0].severidad).toBe("ERROR");
  });

  it("marca la misma partida con precios distintos (sin acentos ni mayúsculas)", () => {
    const r = auditarPresupuesto([
      P({ id: "1", descripcion: "Radier e=10 cm", precioUnitario: 1000 }),
      P({ id: "2", descripcion: "RADIER E=10 CM", precioUnitario: 1200 }),
    ]);
    expect(r.hallazgos.filter((h) => h.regla === "MISMA_PARTIDA_PRECIOS_DISTINTOS")).toHaveLength(2);
  });

  it("no marca duplicado de descripción si el precio es igual", () => {
    const r = auditarPresupuesto([
      P({ id: "1", descripcion: "Pintura" }),
      P({ id: "2", descripcion: "pintura" }),
    ]);
    expect(r.hallazgos).toEqual([]);
  });
});
