import { asientosDeGastos } from "./costoDirecto";
import { describe, it, expect } from "vitest";
import {
  alertasDeObra,
  ncAbierta,
  ocAtrasada,
  diasEntre,
  esDiaHabilChile,
  resumirCostoObra,
  personalDeHoy,
  plazoDeObra,
  presupuestoDeCosto,
  presupuestoParaCosto,
  precioContratoEnCLP,
  NOTA_UF_NO_CONFIABLE,
  rutaAlerta,
  type DatosAlertasObra,
} from "./fichaObra";

describe("resumirCostoObra", () => {
  it("suma incurrido y comprometido por categoría, sin contar lo pagado dos veces", () => {
    const r = resumirCostoObra(
      [
        { tipo: "INCURRIDO", categoria: "MANO_OBRA", montoNeto: 300 },
        { tipo: "COMPROMETIDO", categoria: "MATERIALES", montoNeto: 200 },
        { tipo: "INCURRIDO", categoria: "MATERIALES", montoNeto: 100 },
        { tipo: "PAGADO", categoria: "MANO_OBRA", montoNeto: 300 },
      ],
      1000,
    );
    expect(r.usado).toBe(600);
    expect(r.pagado).toBe(300);
    expect(r.usadoPct).toBe(60);
    expect(r.porCategoria.map((c) => [c.etiqueta, c.usado])).toEqual([
      ["Mano de obra", 300],
      ["Materiales", 300],
    ]);
  });

  it("sin presupuesto no inventa un porcentaje", () => {
    expect(resumirCostoObra([{ tipo: "INCURRIDO", categoria: "EQUIPOS", montoNeto: 5 }], 0).usadoPct).toBeNull();
  });

  it("una reversa (monto negativo) descuenta", () => {
    const r = resumirCostoObra(
      [
        { tipo: "INCURRIDO", categoria: "SUBCONTRATO", montoNeto: 500 },
        { tipo: "INCURRIDO", categoria: "SUBCONTRATO", montoNeto: -500 },
      ],
      100,
    );
    expect(r.usado).toBe(0);
    expect(r.porCategoria).toEqual([]);
  });
});

const BASE: DatosAlertasObra = {
  enEjecucion: true,
  diasRestantes: 30,
  avancePct: 50,
  plazoPct: 50,
  costoPct: 50,
  rdiAbiertas: 0,
  ncrAbiertas: 0,
  dotacion: 5,
  sinRegistroHoy: 0,
  esDiaHabil: true,
  ocPorAprobar: 0,
  diasSinParte: 0,
  vencimientosCriticos: 0,
};

describe("alertasDeObra", () => {
  it("una obra al día no tiene alertas", () => {
    expect(alertasDeObra(BASE)).toEqual([]);
  });

  it("pone lo crítico primero", () => {
    const a = alertasDeObra({ ...BASE, ocPorAprobar: 2, diasRestantes: -3, costoPct: 120 });
    expect(a.map((x) => x.id)).toEqual(["plazo", "sobrecosto", "oc"]);
    expect(a[0].titulo).toBe("Plazo vencido hace 3 días");
  });

  it("atraso de 10 puntos es atención; de 20 o más es crítico", () => {
    expect(alertasDeObra({ ...BASE, avancePct: 40, plazoPct: 50, costoPct: 40 })[0]).toMatchObject({ id: "atraso", nivel: "atencion" });
    expect(alertasDeObra({ ...BASE, avancePct: 20, plazoPct: 45, costoPct: 20 })[0]).toMatchObject({ id: "atraso", nivel: "critico" });
  });

  it("costo adelantado al avance avisa antes de llegar al sobrecosto", () => {
    const a = alertasDeObra({ ...BASE, costoPct: 70, avancePct: 55, plazoPct: 55 });
    expect(a.map((x) => x.id)).toEqual(["costo-adelantado"]);
  });

  it("asistencia y parte diario solo en día hábil y con la obra en ejecución", () => {
    const d = { ...BASE, sinRegistroHoy: 2, diasSinParte: 4 };
    expect(alertasDeObra(d).map((x) => x.id)).toEqual(["asistencia", "parte"]);
    expect(alertasDeObra({ ...d, esDiaHabil: false })).toEqual([]);
    expect(alertasDeObra({ ...d, enEjecucion: false })).toEqual([]);
  });

  it("si la asistencia no se pudo leer no acusa faltas", () => {
    expect(alertasDeObra({ ...BASE, sinRegistroHoy: null })).toEqual([]);
  });

  it("sin ningún parte diario lo dice", () => {
    expect(alertasDeObra({ ...BASE, diasSinParte: null })[0].titulo).toBe("Sin partes diarios registrados");
  });

  it("singulares bien escritos", () => {
    const a = alertasDeObra({
      ...BASE,
      ncrAbiertas: 1,
      ocPorAprobar: 1,
      vencimientosCriticos: 1,
      garantiasPorVencer: 1,
      ocAtrasadas: 1,
      pendientesIngenieria: 1,
    });
    expect(a.map((x) => x.titulo)).toEqual([
      "1 garantía por vencer o vencida",
      "1 documento laboral vencido",
      "1 no conformidad abierta",
      "1 orden de compra con entrega atrasada",
      "1 especialidad de ingeniería pendiente",
      "1 orden de compra por aprobar",
    ]);
    expect(a.find((x) => x.id === "garantias")).toMatchObject({
      id: "garantias",
      nivel: "critico",
      titulo: "1 garantía por vencer o vencida",
      destino: "finanzas",
    });
    expect(a.find((x) => x.id === "oc-atrasadas")).toMatchObject({
      id: "oc-atrasadas",
      nivel: "atencion",
      titulo: "1 orden de compra con entrega atrasada",
      destino: "compras",
    });
    expect(a.find((x) => x.id === "ingenieria")).toMatchObject({
      id: "ingenieria",
      nivel: "atencion",
      titulo: "1 especialidad de ingeniería pendiente",
      destino: "ingenieria",
    });
  });
});

describe("utilidades", () => {
  it("día hábil en Chile", () => {
    expect(esDiaHabilChile("2026-10-07")).toBe(true); // miércoles
    expect(esDiaHabilChile("2026-10-10")).toBe(false); // sábado
  });

  it("días entre fechas", () => {
    expect(diasEntre("2026-10-01", "2026-10-07")).toBe(6);
  });

  it("ruta de la alerta: relativa a la obra o absoluta", () => {
    expect(rutaAlerta({ id: "x", nivel: "atencion", titulo: "", detalle: "", destino: "calidad" }, "p1")).toBe(
      "/dashboard/proyectos/p1/calidad",
    );
    expect(
      rutaAlerta({ id: "x", nivel: "atencion", titulo: "", detalle: "", destino: "/dashboard/rrhh/vencimientos" }, "p1"),
    ).toBe("/dashboard/rrhh/vencimientos");
  });
});

describe("ocAtrasada", () => {
  const ayer = new Date(Date.UTC(2026, 11, 17));
  const hoyMs = Date.UTC(2026, 11, 18);

  it("alerta una OC recibida en parte cuya fecha ya pasó", () => {
    expect(ocAtrasada({ estado: "RECEPCIONADA_PARCIAL", fechaEntregaEsperada: ayer }, hoyMs)).toBe(true);
  });
  it("alerta aprobadas y enviadas atrasadas", () => {
    expect(ocAtrasada({ estado: "APROBADA", fechaEntregaEsperada: ayer }, hoyMs)).toBe(true);
    expect(ocAtrasada({ estado: "ENVIADA", fechaEntregaEsperada: ayer }, hoyMs)).toBe(true);
  });
  it("no alerta las completas, anuladas, borradores ni sin fecha", () => {
    for (const estado of ["RECEPCIONADA", "ANULADA", "BORRADOR", "PENDIENTE_APROBACION"]) {
      expect(ocAtrasada({ estado, fechaEntregaEsperada: ayer }, hoyMs), estado).toBe(false);
    }
    expect(ocAtrasada({ estado: "ENVIADA" }, hoyMs)).toBe(false);
  });
  it("no alerta si la fecha es futura", () => {
    expect(ocAtrasada({ estado: "ENVIADA", fechaEntregaEsperada: new Date(Date.UTC(2026, 11, 20)) }, hoyMs)).toBe(false);
  });
});

describe("ncAbierta", () => {
  it("cuenta Abierta y En revisión, no Cerrada", () => {
    expect(ncAbierta("Abierta")).toBe(true);
    expect(ncAbierta("En revisión")).toBe(true);
    expect(ncAbierta("Cerrada")).toBe(false);
    expect(ncAbierta(undefined)).toBe(false);
  });
});

describe("presupuestoParaCosto (obra en UF)", () => {
  it("obra en pesos: deja el presupuesto tal cual", () => {
    expect(presupuestoParaCosto("CLP", 1_000_000, null)).toEqual({ presupuestoCLP: 1_000_000, nota: null });
  });
  it("obra en UF con UF al día: convierte a pesos", () => {
    expect(presupuestoParaCosto("UF", 100, { uf: 38_000 })).toEqual({ presupuestoCLP: 3_800_000, nota: null });
  });
  it("obra en UF sin UF o con UF desactualizada: no inventa porcentaje", () => {
    for (const uf of [null, { uf: 0 }, { uf: 37_900, desactualizado: true }]) {
      const r = presupuestoParaCosto("UF", 100, uf);
      expect(r.presupuestoCLP).toBe(0);
      expect(r.nota).toBe(NOTA_UF_NO_CONFIABLE);
      expect(resumirCostoObra([{ tipo: "INCURRIDO", categoria: "EQUIPOS", montoNeto: 5_000_000 }], r.presupuestoCLP).usadoPct).toBeNull();
    }
  });
  it("sin porcentaje engañoso: 100 UF contra costo en pesos ya no da 5.000.000 %", () => {
    const sinFix = resumirCostoObra([{ tipo: "INCURRIDO", categoria: "EQUIPOS", montoNeto: 3_800_000 }], 100).usadoPct;
    expect(sinFix).toBe(3_800_000);
    const { presupuestoCLP } = presupuestoParaCosto("UF", 100, { uf: 38_000 });
    expect(resumirCostoObra([{ tipo: "INCURRIDO", categoria: "EQUIPOS", montoNeto: 3_800_000 }], presupuestoCLP).usadoPct).toBe(100);
  });
});

describe("precioContratoEnCLP (base de «Contrato vigente» con adicionales)", () => {
  it("obra en pesos: el precio de contrato tal cual", () => {
    expect(precioContratoEnCLP("CLP", 10_000_000, null)).toBe(10_000_000);
  });
  it("obra en UF con UF al día: convierte a pesos", () => {
    expect(precioContratoEnCLP("UF", 100, { uf: 38_000 })).toBe(3_800_000);
  });
  it("sin precio o con UF no confiable: null («—»), nunca 0 ni el monto en UF como pesos", () => {
    expect(precioContratoEnCLP("CLP", 0, null)).toBeNull();
    expect(precioContratoEnCLP("UF", 100, null)).toBeNull();
    expect(precioContratoEnCLP("UF", 100, { uf: 37_900, desactualizado: true })).toBeNull();
  });
});

describe("presupuestoDeCosto", () => {
  const d = { moneda: "CLP" as const, meta: 0, costoDirecto: 4_240_000, uf: null };
  it("sin meta compara con el costo directo, no con la venta de $10.000.000", () => {
    const { presupuestoCLP, base } = presupuestoDeCosto(d);
    expect(base).toBe("costo_directo");
    const r = resumirCostoObra([{ tipo: "INCURRIDO", categoria: "MATERIALES", montoNeto: 2_323_106 }], presupuestoCLP);
    expect(r.usadoPct).toBe(54.8); // 2.323.106 ÷ 4.240.000; contra la venta decía 23,2
  });
  it("la meta de costo manda, y en UF se convierte", () => {
    expect(presupuestoDeCosto({ ...d, meta: 4_000_000 })).toEqual({ presupuestoCLP: 4_000_000, nota: null, base: "meta" });
    expect(presupuestoDeCosto({ ...d, moneda: "UF", meta: 100, uf: { uf: 40_000 } })).toMatchObject({ presupuestoCLP: 4_000_000, base: "meta" });
  });
  it("meta en UF sin UF confiable: usa el costo directo; sin nada, explica por qué no compara", () => {
    expect(presupuestoDeCosto({ ...d, moneda: "UF", meta: 100 })).toEqual({ presupuestoCLP: 4_240_000, nota: null, base: "costo_directo" });
    expect(presupuestoDeCosto({ ...d, moneda: "UF", meta: 100, costoDirecto: 0 })).toMatchObject({ presupuestoCLP: 0, base: null, nota: expect.stringContaining("UF") });
    expect(presupuestoDeCosto({ ...d, costoDirecto: 0 })).toEqual({ presupuestoCLP: 0, nota: null, base: null });
  });
  it("los gastos generales no entran en el porcentaje, pero sí en el total", () => {
    const r = resumirCostoObra(
      [{ tipo: "INCURRIDO", categoria: "MATERIALES", montoNeto: 400 }, { tipo: "INCURRIDO", categoria: "INDIRECTO", montoNeto: 100 }],
      1000,
    );
    expect(r).toMatchObject({ usado: 500, usadoPct: 40 });
  });
});

describe("personalDeHoy", () => {
  it("cuenta al presente en el parte aunque no haya marcado (antes decía 0/1)", () => {
    expect(personalDeHoy(["t1"], [], [{ trabajadorId: "t1", estado: "presente" }])).toEqual({ presentes: 1, sinRegistro: 0 });
  });
  it("no cuenta dos veces, y ausente o con licencia no es «sin registro»", () => {
    expect(
      personalDeHoy(
        ["a", "b", "c", "d", "e"],
        ["a", "a", "b", "otra-obra"],
        [
          { trabajadorId: "a", estado: "presente" }, { trabajadorId: "b", estado: "ausente" }, // marcó: manda el marcaje
          { trabajadorId: "c", estado: "licencia" }, { trabajadorId: "d", estado: "sin_registro" },
        ],
      ),
    ).toEqual({ presentes: 2, sinRegistro: 2 });
  });
  it("si solo se pudo leer una fuente la usa; sin ninguna, no afirma nada", () => {
    expect(personalDeHoy(["a"], null, [{ trabajadorId: "a", estado: "presente" }])).toEqual({ presentes: 1, sinRegistro: 0 });
    expect(personalDeHoy(["a"], null, null)).toBeNull();
  });
});

describe("costo de la ficha con facturas sin orden de compra", () => {
  it("suma subcontratos y servicios facturados, no lo que ya entró por bodega", () => {
    const r = resumirCostoObra(
      [
        { tipo: "INCURRIDO", categoria: "MATERIALES", montoNeto: 45 },
        ...asientosDeGastos([
          { categoria: "subcontratos", montoNeto: 35 },
          { categoria: "materiales", montoNeto: 45, ocId: "oc1" },
        ]),
      ],
      100,
    );
    expect(r.incurrido).toBe(80);
    expect(r.usadoPct).toBe(80);
    expect(r.porCategoria.map((c) => c.categoria)).toContain("SUBCONTRATO");
  });
});

describe("plazoDeObra", () => {
  it("cuenta el día de inicio y el de término: 1 al 10 de marzo son 10 días", () => {
    expect(plazoDeObra("2027-03-01", "2027-03-10", "2027-03-01")?.texto).toBe("Día 1 de 10");
    expect(plazoDeObra("2027-03-01", "2027-03-10", "2027-03-09")?.texto).toBe("Día 9 de 10");
    expect(plazoDeObra("2027-03-01", "2027-03-10", "2027-03-10")).toMatchObject({ texto: "Día 10 de 10", pct: 100, diasRestantes: 0 });
  });

  it("después del término no pasa de N de N y los días restantes quedan negativos", () => {
    expect(plazoDeObra("2027-03-01", "2027-03-10", "2027-03-15")).toMatchObject({ texto: "Día 10 de 10", pct: 100, diasRestantes: -5 });
  });

  it("antes de empezar, sin término o sin inicio", () => {
    expect(plazoDeObra("2027-03-05", "2027-03-10", "2027-03-01")).toMatchObject({ texto: "Parte en 4 día(s)", pct: 0 });
    expect(plazoDeObra("2027-03-01", undefined, "2027-03-03")).toMatchObject({ texto: "Día 3", pct: null, diasRestantes: null });
    expect(plazoDeObra(undefined, "2027-03-10", "2027-03-03")).toBeNull();
  });

  it("una obra de un solo día es «Día 1 de 1»", () => {
    expect(plazoDeObra("2027-03-01", "2027-03-01", "2027-03-01")?.texto).toBe("Día 1 de 1");
  });
});
