import { describe, expect, it } from "vitest";
import {
  calcularImpactoPenalidad,
  periodosCobrados,
  redondearMonto,
  tasaAPorcentaje,
  type ContextoPenalidad,
  type ParametroPenalidad,
} from "../penalidades";

const monto = (valor: number | null, unidad: "CLP" | "UF" | "UTM" | "USD" | "no_determinada" = "CLP") => ({
  valor,
  unidad,
  texto: String(valor),
});

function base(extra: Partial<ParametroPenalidad> = {}): ParametroPenalidad {
  return {
    id: "p1",
    descripcion: "Multa por atraso",
    modalidad: "tasa_sobre_base",
    base: "monto_contrato",
    montoBase: null,
    tasa: { valor: 5, expresadaEn: "por_mil", texto: "5 por mil" },
    montoPeriodo: null,
    periodicidad: "diaria",
    tipoDias: "corridos",
    fraccion: "no_determinada",
    tope: { porcentaje: 10, monto: null, texto: "10 %" },
    ...extra,
  };
}

const ctx = (extra: Partial<ContextoPenalidad> = {}): ContextoPenalidad => ({
  montoContrato: monto(100_000_000, "CLP"),
  plazoContractual: { dias: 180, tipoDias: "corridos" },
  ...extra,
});

describe("tasaAPorcentaje", () => {
  it("5 por mil = 0,5 %", () => {
    expect(tasaAPorcentaje({ valor: 5, expresadaEn: "por_mil", texto: "" }).porcentaje).toBe(0.5);
  });
  it("el porcentaje pasa tal cual", () => {
    expect(tasaAPorcentaje({ valor: 0.5, expresadaEn: "porcentaje", texto: "" }).porcentaje).toBe(0.5);
  });
  it("sin expresión no se asume", () => {
    expect(tasaAPorcentaje({ valor: 5, expresadaEn: "no_determinada", texto: "" }).porcentaje).toBeNull();
  });
  it("null, cero y negativos no son válidos", () => {
    expect(tasaAPorcentaje(null).porcentaje).toBeNull();
    expect(tasaAPorcentaje({ valor: null, expresadaEn: "porcentaje", texto: "" }).porcentaje).toBeNull();
    expect(tasaAPorcentaje({ valor: 0, expresadaEn: "porcentaje", texto: "" }).porcentaje).toBeNull();
    expect(tasaAPorcentaje({ valor: -1, expresadaEn: "porcentaje", texto: "" }).porcentaje).toBeNull();
  });
});

describe("periodosCobrados", () => {
  it("diaria: un período por día", () => expect(periodosCobrados(7, 1, "no_determinada")).toBe(7));
  it("semanal con fracción: 15 días = 3 semanas", () => expect(periodosCobrados(15, 7, "periodo_o_fraccion")).toBe(3));
  it("semanal solo completas: 15 días = 2 semanas", () => expect(periodosCobrados(15, 7, "solo_completos")).toBe(2));
  it("sin criterio se usa el conservador (con fracción)", () => expect(periodosCobrados(15, 7, "no_determinada")).toBe(3));
  it("0 o negativos no cobran", () => {
    expect(periodosCobrados(0, 7, "periodo_o_fraccion")).toBe(0);
    expect(periodosCobrados(-3, 1, "periodo_o_fraccion")).toBe(0);
  });
  it("mensual: 30 días = 1 mes, 31 = 2", () => {
    expect(periodosCobrados(30, 30, "periodo_o_fraccion")).toBe(1);
    expect(periodosCobrados(31, 30, "periodo_o_fraccion")).toBe(2);
  });
});

describe("redondearMonto", () => {
  it("CLP a enteros; UF a 2 decimales", () => {
    expect(redondearMonto(1234.5, "CLP")).toBe(1235);
    expect(redondearMonto(1.005 * 1000, "UF")).toBeCloseTo(1005, 2);
    expect(redondearMonto(12.3456, "UF")).toBe(12.35);
  });
});

describe("calcularImpactoPenalidad — tasa diaria con tope (caso típico de obra pública)", () => {
  const r = calcularImpactoPenalidad(base(), ctx());
  it("5 por mil diario sobre $100.000.000 = $500.000 por día", () => {
    expect(r.estado).toBe("calculado");
    expect(r.unidad).toBe("CLP");
    expect(r.porcentajePorPeriodo).toBe(0.5);
    expect(r.montoPorPeriodo).toBe(500_000);
    expect(r.periodoDias).toBe(1);
  });
  it("tope 10 % = $10.000.000, alcanzado a los 20 días (11,1 % del plazo)", () => {
    expect(r.topeMonto).toBe(10_000_000);
    expect(r.topePorcentaje).toBe(10);
    expect(r.diasHastaTope).toBe(20);
    expect(r.topeComoPorcentajePlazo).toBe(11.1111);
  });
  it("los escenarios acumulan y se detienen en el tope", () => {
    const porDia = Object.fromEntries(r.escenarios.map((e) => [e.diasAtraso, e]));
    expect(porDia[7]).toMatchObject({ monto: 3_500_000, porcentaje: 3.5, topeAplicado: false });
    expect(porDia[15]).toMatchObject({ monto: 7_500_000, topeAplicado: false });
    expect(porDia[30]).toMatchObject({ monto: 10_000_000, porcentaje: 10, topeAplicado: true });
    expect(porDia[90]).toMatchObject({ monto: 10_000_000, topeAplicado: true });
  });
  it("sin valor de cambio no hay equivalente en CLP para UF, pero en CLP sí", () => {
    expect(r.escenarios[0].equivalenteCLP).toBe(3_500_000);
  });
});

describe("porcentaje diario vs semanal vs mensual (misma tasa, distinto período)", () => {
  const dia = calcularImpactoPenalidad(base({ tasa: { valor: 0.5, expresadaEn: "porcentaje", texto: "0,5 %" } }), ctx());
  const sem = calcularImpactoPenalidad(
    base({ tasa: { valor: 0.5, expresadaEn: "porcentaje", texto: "0,5 %" }, periodicidad: "semanal", fraccion: "periodo_o_fraccion" }),
    ctx(),
  );
  const mes = calcularImpactoPenalidad(
    base({ tasa: { valor: 0.5, expresadaEn: "porcentaje", texto: "0,5 %" }, periodicidad: "mensual", fraccion: "periodo_o_fraccion" }),
    ctx(),
  );
  it("0,5 % diario llega al tope del 10 % en 20 días; semanal en 140; mensual en 600", () => {
    expect(dia.diasHastaTope).toBe(20);
    expect(sem.diasHastaTope).toBe(140);
    expect(mes.diasHastaTope).toBe(600);
  });
  it("a 30 días: diario $10.000.000 (tope), semanal 5 semanas = $2.500.000, mensual 1 mes = $500.000", () => {
    const a30 = (r: typeof dia) => r.escenarios.find((e) => e.diasAtraso === 30)!;
    expect(a30(dia).monto).toBe(10_000_000);
    expect(a30(sem).monto).toBe(2_500_000);
    expect(a30(sem).periodos).toBe(5);
    expect(a30(mes).monto).toBe(500_000);
  });
  it("semanal 'solo períodos completos' cobra menos que 'o fracción' a 15 días", () => {
    const completos = calcularImpactoPenalidad(
      base({ tasa: { valor: 0.5, expresadaEn: "porcentaje", texto: "" }, periodicidad: "semanal", fraccion: "solo_completos" }),
      ctx(),
    );
    const a15 = (r: typeof dia) => r.escenarios.find((e) => e.diasAtraso === 15)!.monto;
    expect(a15(completos)).toBe(1_000_000); // 2 semanas
    expect(a15(sem)).toBe(1_500_000); // 3 semanas
  });
  it("sin criterio de fracción en período no diario deja una nota (estimación conservadora)", () => {
    const r = calcularImpactoPenalidad(
      base({ tasa: { valor: 0.5, expresadaEn: "porcentaje", texto: "" }, periodicidad: "semanal", fraccion: "no_determinada" }),
      ctx(),
    );
    expect(r.notas.join(" ")).toMatch(/período completo o fracción/);
  });
});

describe("tope: reglas de borde", () => {
  it("si hay tope en % y en monto rige el MENOR", () => {
    const r = calcularImpactoPenalidad(
      base({ tope: { porcentaje: 10, monto: monto(6_000_000, "CLP"), texto: "" } }),
      ctx(),
    );
    expect(r.topeMonto).toBe(6_000_000);
    expect(r.diasHastaTope).toBe(12);
    expect(r.topePorcentaje).toBe(6);
  });
  it("tope en % mayor que el tope en monto: rige el %", () => {
    const r = calcularImpactoPenalidad(
      base({ tope: { porcentaje: 5, monto: monto(30_000_000, "CLP"), texto: "" } }),
      ctx(),
    );
    expect(r.topeMonto).toBe(5_000_000);
  });
  it("tope menor que un solo período: se alcanza en el primer período", () => {
    const r = calcularImpactoPenalidad(base({ tope: { porcentaje: 0.2, monto: null, texto: "" } }), ctx());
    expect(r.diasHastaTope).toBe(1);
    expect(r.escenarios[0].monto).toBe(200_000);
    expect(r.escenarios[0].topeAplicado).toBe(true);
  });
  it("sin tope: crece sin límite y lo dice", () => {
    const r = calcularImpactoPenalidad(base({ tope: null }), ctx());
    expect(r.topeMonto).toBeNull();
    expect(r.diasHastaTope).toBeNull();
    expect(r.notas.join(" ")).toMatch(/no declara tope/);
    expect(r.escenarios.find((e) => e.diasAtraso === 90)!.monto).toBe(45_000_000);
    expect(r.escenarios.every((e) => !e.topeAplicado)).toBe(true);
  });
  it("tope en % inválido (0, >100, negativo) se ignora con nota", () => {
    for (const porcentaje of [0, 150, -5]) {
      const r = calcularImpactoPenalidad(base({ tope: { porcentaje, monto: null, texto: "" } }), ctx());
      expect(r.topeMonto).toBeNull();
      expect(r.notas.join(" ")).toMatch(/tope en porcentaje extraído no es válido/);
    }
  });
  it("tope en otra unidad que la multa no se aplica (sin inventar conversión)", () => {
    const r = calcularImpactoPenalidad(
      base({ tope: { porcentaje: null, monto: monto(500, "UF"), texto: "500 UF" } }),
      ctx(),
    );
    expect(r.topeMonto).toBeNull();
    expect(r.notas.join(" ")).toMatch(/tope está en UF y la multa en CLP/);
  });
  it("tope sin unidad clara no se aplica y el estado queda parcial", () => {
    const r = calcularImpactoPenalidad(
      base({ tope: { porcentaje: null, monto: monto(500, "no_determinada"), texto: "500" } }),
      ctx(),
    );
    expect(r.topeMonto).toBeNull();
    expect(r.estado).toBe("parcial");
  });
});

describe("unidad no determinada: no se asume", () => {
  it("monto del contrato sin unidad clara → unidad_no_determinada, sin montos pero con % y días", () => {
    const r = calcularImpactoPenalidad(base(), ctx({ montoContrato: monto(100_000_000, "no_determinada") }));
    expect(r.estado).toBe("unidad_no_determinada");
    expect(r.unidad).toBeNull();
    expect(r.montoPorPeriodo).toBeNull();
    expect(r.topeMonto).toBeNull();
    expect(r.notas.join(" ")).toMatch(/Unidad no determinada/);
    expect(r.diasHastaTope).toBe(20);
    expect(r.escenarios.find((e) => e.diasAtraso === 7)).toMatchObject({ porcentaje: 3.5, monto: null });
  });
  it("tasa sin 'porcentaje' o 'por mil' → no se calcula nada (factor 10)", () => {
    const r = calcularImpactoPenalidad(base({ tasa: { valor: 5, expresadaEn: "no_determinada", texto: "5" } }), ctx());
    expect(r.estado).toBe("unidad_no_determinada");
    expect(r.escenarios).toEqual([]);
    expect(r.notas.join(" ")).toMatch(/10/);
  });
  it("monto fijo por período sin unidad → unidad_no_determinada", () => {
    const r = calcularImpactoPenalidad(
      base({ modalidad: "monto_fijo_por_periodo", tasa: null, montoPeriodo: monto(2, "no_determinada") }),
      ctx(),
    );
    expect(r.estado).toBe("unidad_no_determinada");
    expect(r.montoPorPeriodo).toBeNull();
  });
});

describe("UF / CLP", () => {
  const uf = (extra: Partial<ParametroPenalidad> = {}) =>
    base({
      modalidad: "monto_fijo_por_periodo",
      tasa: null,
      montoPeriodo: monto(5, "UF"),
      tope: { porcentaje: null, monto: monto(100, "UF"), texto: "100 UF" },
      ...extra,
    });

  it("5 UF diarias con tope de 100 UF: tope a los 20 días, en UF", () => {
    const r = calcularImpactoPenalidad(uf(), ctx());
    expect(r.estado).toBe("calculado");
    expect(r.unidad).toBe("UF");
    expect(r.montoPorPeriodo).toBe(5);
    expect(r.topeMonto).toBe(100);
    expect(r.diasHastaTope).toBe(20);
    expect(r.escenarios.find((e) => e.diasAtraso === 7)!.monto).toBe(35);
    expect(r.escenarios.find((e) => e.diasAtraso === 30)).toMatchObject({ monto: 100, topeAplicado: true });
  });
  it("sin valor de cambio no hay equivalente CLP", () => {
    const r = calcularImpactoPenalidad(uf(), ctx());
    expect(r.topeEquivalenteCLP).toBeNull();
    expect(r.escenarios[0].equivalenteCLP).toBeNull();
  });
  it("con valor UF explícito, el equivalente es referencial y entero", () => {
    const r = calcularImpactoPenalidad(uf(), ctx({ valoresUnidad: { UF: 38_000.55 } }));
    expect(r.topeEquivalenteCLP).toBe(3_800_055);
    expect(r.escenarios[0].equivalenteCLP).toBe(Math.round(35 * 38_000.55));
  });
  it("valor de cambio inválido (0, negativo) se ignora", () => {
    expect(calcularImpactoPenalidad(uf(), ctx({ valoresUnidad: { UF: 0 } })).topeEquivalenteCLP).toBeNull();
    expect(calcularImpactoPenalidad(uf(), ctx({ valoresUnidad: { UF: -1 } })).topeEquivalenteCLP).toBeNull();
  });
  it("tasa sobre un contrato en UF produce multa en UF (no se asume CLP)", () => {
    const r = calcularImpactoPenalidad(base(), ctx({ montoContrato: monto(10_000, "UF") }));
    expect(r.unidad).toBe("UF");
    expect(r.montoPorPeriodo).toBe(50);
    expect(r.topeMonto).toBe(1000);
  });
  it("multa en CLP con tope % del contrato expresado en UF: no se puede expresar, se avisa", () => {
    const r = calcularImpactoPenalidad(
      uf({ montoPeriodo: monto(500_000, "CLP"), tope: { porcentaje: 10, monto: null, texto: "" } }),
      ctx({ montoContrato: monto(10_000, "UF") }),
    );
    expect(r.topeMonto).toBeNull();
    expect(r.notas.join(" ")).toMatch(/no se puede expresar en la unidad de la multa/);
  });
  it("monto fijo con tope % del contrato en la misma unidad sí se aplica", () => {
    const r = calcularImpactoPenalidad(
      uf({ montoPeriodo: monto(200_000, "CLP"), tope: { porcentaje: 5, monto: null, texto: "" } }),
      ctx(),
    );
    expect(r.topeMonto).toBe(5_000_000);
    expect(r.diasHastaTope).toBe(25);
  });
});

describe("datos faltantes o inválidos", () => {
  it("sin monto del contrato: parcial, con porcentaje y días", () => {
    const r = calcularImpactoPenalidad(base(), ctx({ montoContrato: null }));
    expect(r.estado).toBe("parcial");
    expect(r.montoPorPeriodo).toBeNull();
    expect(r.diasHastaTope).toBe(20);
    expect(r.notas.join(" ")).toMatch(/Falta el monto del contrato/);
    expect(r.escenarios.find((e) => e.diasAtraso === 7)!.porcentaje).toBe(3.5);
  });
  it("monto del contrato con valor null / 0 / negativo se trata como faltante", () => {
    for (const v of [null, 0, -5]) {
      expect(calcularImpactoPenalidad(base(), ctx({ montoContrato: monto(v) })).estado).toBe("parcial");
    }
  });
  it("base 'no_determinada' calcula solo el porcentaje", () => {
    const r = calcularImpactoPenalidad(base({ base: "no_determinada" }), ctx());
    expect(r.estado).toBe("parcial");
    expect(r.notas.join(" ")).toMatch(/sobre qué monto/);
  });
  it("base explícita en la cláusula", () => {
    const r = calcularImpactoPenalidad(
      base({ base: "monto_indicado", montoBase: monto(20_000_000, "CLP") }),
      ctx({ montoContrato: null }),
    );
    expect(r.estado).toBe("calculado");
    expect(r.montoPorPeriodo).toBe(100_000);
  });
  it("tasa mayor a 100 %, NaN o infinita → datos_invalidos", () => {
    expect(calcularImpactoPenalidad(base({ tasa: { valor: 1500, expresadaEn: "por_mil", texto: "" } }), ctx()).estado).toBe("datos_invalidos");
    expect(calcularImpactoPenalidad(base({ tasa: { valor: Number.NaN, expresadaEn: "porcentaje", texto: "" } }), ctx()).estado).toBe("datos_invalidos");
    expect(calcularImpactoPenalidad(base({ tasa: { valor: Infinity, expresadaEn: "porcentaje", texto: "" } }), ctx()).estado).toBe("datos_invalidos");
    expect(calcularImpactoPenalidad(base({ tasa: null }), ctx()).estado).toBe("datos_invalidos");
  });
  it("monto fijo ≤ 0 o ausente → datos_invalidos", () => {
    const mf = (m: ReturnType<typeof monto> | null) =>
      calcularImpactoPenalidad(base({ modalidad: "monto_fijo_por_periodo", tasa: null, montoPeriodo: m }), ctx()).estado;
    expect(mf(monto(0))).toBe("datos_invalidos");
    expect(mf(monto(-1))).toBe("datos_invalidos");
    expect(mf(null)).toBe("datos_invalidos");
  });
  it("sin periodicidad no se puede acumular", () => {
    const r = calcularImpactoPenalidad(base({ periodicidad: "no_determinada" }), ctx());
    expect(r.estado).toBe("datos_insuficientes");
    expect(r.escenarios).toEqual([]);
  });
  it("días corridos vs hábiles: no compara con el plazo contractual si no coinciden", () => {
    const r = calcularImpactoPenalidad(base({ tipoDias: "habiles" }), ctx());
    expect(r.topeComoPorcentajePlazo).toBeNull();
    expect(r.notas.join(" ")).toMatch(/no coinciden o no están claros/);
  });
  it("sin tipo de días lo advierte", () => {
    const r = calcularImpactoPenalidad(base({ tipoDias: "no_determinado" }), ctx());
    expect(r.notas.join(" ")).toMatch(/corridos o hábiles/);
  });
  it("escenarios personalizados; ignora los no válidos", () => {
    const r = calcularImpactoPenalidad(base(), ctx({ escenariosDias: [1, 0, -4, Number.NaN, 10] }));
    expect(r.escenarios.map((e) => e.diasAtraso)).toEqual([1, 10]);
  });
  it("es determinista: dos corridas dan lo mismo", () => {
    expect(calcularImpactoPenalidad(base(), ctx())).toEqual(calcularImpactoPenalidad(base(), ctx()));
  });
});

describe("multa única", () => {
  it("monto único en UF", () => {
    const r = calcularImpactoPenalidad(
      base({ modalidad: "monto_unico", tasa: null, montoPeriodo: monto(50, "UF"), periodicidad: "por_evento", tope: null }),
      ctx(),
    );
    expect(r).toMatchObject({ estado: "calculado", unidad: "UF", montoPorPeriodo: 50, topeMonto: 50, escenarios: [], diasHastaTope: null });
  });
  it("tasa única sobre el monto del contrato", () => {
    const r = calcularImpactoPenalidad(
      base({ modalidad: "monto_unico", tasa: { valor: 1, expresadaEn: "porcentaje", texto: "1 %" }, periodicidad: "por_evento" }),
      ctx(),
    );
    expect(r).toMatchObject({ estado: "calculado", unidad: "CLP", topeMonto: 1_000_000, porcentajePorPeriodo: 1 });
  });
  it("monto único sin unidad clara", () => {
    const r = calcularImpactoPenalidad(
      base({ modalidad: "monto_unico", tasa: null, montoPeriodo: monto(50, "no_determinada"), periodicidad: "por_evento" }),
      ctx(),
    );
    expect(r.estado).toBe("unidad_no_determinada");
  });
  it("tasa única sin base conocida: parcial", () => {
    const r = calcularImpactoPenalidad(
      base({ modalidad: "monto_unico", tasa: { valor: 1, expresadaEn: "porcentaje", texto: "" }, periodicidad: "por_evento" }),
      ctx({ montoContrato: null }),
    );
    expect(r.estado).toBe("parcial");
  });
  it("sin tasa ni monto: inválido", () => {
    expect(
      calcularImpactoPenalidad(base({ modalidad: "monto_unico", tasa: null, montoPeriodo: null }), ctx()).estado,
    ).toBe("datos_invalidos");
  });
});
