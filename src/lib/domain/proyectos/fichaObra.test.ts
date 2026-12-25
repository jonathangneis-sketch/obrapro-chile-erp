import { describe, it, expect } from "vitest";
import {
  alertasDeObra,
  ncAbierta,
  ocAtrasada,
  diasEntre,
  esDiaHabilChile,
  resumirCostoObra,
  presupuestoParaCosto,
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
  presentesHoy: 5,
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
    const d = { ...BASE, presentesHoy: 3, diasSinParte: 4 };
    expect(alertasDeObra(d).map((x) => x.id)).toEqual(["asistencia", "parte"]);
    expect(alertasDeObra({ ...d, esDiaHabil: false })).toEqual([]);
    expect(alertasDeObra({ ...d, enEjecucion: false })).toEqual([]);
  });

  it("si la asistencia no se pudo leer no acusa faltas", () => {
    expect(alertasDeObra({ ...BASE, presentesHoy: null })).toEqual([]);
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
