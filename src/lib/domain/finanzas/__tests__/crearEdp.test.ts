import { describe, expect, it } from "vitest";
import { CONFIGURACION_ECONOMICA_DEFAULT } from "@/lib/domain/economia";
import type { Partida } from "@/types/core";
import { calcularMontosEdp } from "../calcularMontosEdp";
import {
  armarEdpDesdeAvance,
  armarEdpManual,
  advertenciasDeExceso,
  armarRespaldoPartes,
  avisoPartesEnBorrador,
  fechasPartesEnBorradorDelPeriodo,
  calcularAvanceDelPeriodo,
  corteDelEdpAnterior,
  motivoBloqueoPorEdpAnterior,
  ultimoEdpVigente,
  validarSolicitudEdp,
  type DatosEdpAvance,
  type DatosEdpManual,
} from "../crearEdp";

const partida = (over: Record<string, unknown> = {}): Partida =>
  ({
    id: "pa1",
    proyectoId: "p1",
    codigo: "1.1",
    descripcion: "Excavación",
    unidad: "m3",
    cantidad: 100,
    precioUnitario: 1000,
    cantidadEjecutada: 40,
    cantidadFacturada: 0,
    avanceReal: 0,
    ...over,
  }) as unknown as Partida;

describe("motivoBloqueoPorEdpAnterior", () => {
  it("sin EDP anterior no bloquea", () => {
    expect(motivoBloqueoPorEdpAnterior(null)).toBeNull();
    expect(motivoBloqueoPorEdpAnterior(undefined)).toBeNull();
  });

  it.each(["borrador", "enviado"])("bloquea si el anterior está %s y cobra partidas", (flujoEstado) => {
    const motivo = motivoBloqueoPorEdpAnterior({ numeroEdp: 4, flujoEstado, lineas: [{ partidaId: "pa1" }] });
    expect(motivo).toMatch(/N° 4 todavía no está aprobado por el mandante/);
    expect(motivo).toMatch(/dos veces/);
  });

  it.each(["aprobado_mandante", "facturado", "pagado"])("no bloquea si el anterior está %s", (flujoEstado) => {
    expect(motivoBloqueoPorEdpAnterior({ numeroEdp: 4, flujoEstado, lineas: [{ partidaId: "pa1" }] })).toBeNull();
  });

  it("un EDP manual pendiente (sin líneas) no bloquea", () => {
    expect(motivoBloqueoPorEdpAnterior({ numeroEdp: 2, flujoEstado: "borrador", lineas: [] })).toBeNull();
    expect(motivoBloqueoPorEdpAnterior({ numeroEdp: 2, flujoEstado: "borrador" })).toBeNull();
  });
});

describe("EDP anulado", () => {
  it("un EDP anulado nunca bloquea, aunque cobrara partidas", () => {
    expect(motivoBloqueoPorEdpAnterior({ numeroEdp: 4, flujoEstado: "anulado", lineas: [{ partidaId: "pa1" }] })).toBeNull();
  });

  it("el mensaje de bloqueo indica la acción Anular (no «eliminar», que no existe)", () => {
    const motivo = motivoBloqueoPorEdpAnterior({ numeroEdp: 4, flujoEstado: "borrador", lineas: [{ partidaId: "pa1" }] });
    expect(motivo).toMatch(/«Anular»/);
    expect(motivo).not.toMatch(/elimínalo/);
  });

  it("ultimoEdpVigente salta los anulados de una lista ordenada de mayor a menor número", () => {
    expect(ultimoEdpVigente([])).toBeNull();
    expect(ultimoEdpVigente([{ numeroEdp: 3, flujoEstado: "anulado" }])).toBeNull();
    expect(
      ultimoEdpVigente([
        { numeroEdp: 5, flujoEstado: "anulado" },
        { numeroEdp: 4, flujoEstado: "anulado" },
        { numeroEdp: 3, flujoEstado: "aprobado_mandante", fechaCorte: "2026-10-31" },
        { numeroEdp: 2, flujoEstado: "facturado" },
      ]),
    ).toEqual({ numeroEdp: 3, flujoEstado: "aprobado_mandante", fechaCorte: "2026-10-31" });
    // Un EDP antiguo sin flujoEstado cuenta como vigente.
    expect(ultimoEdpVigente([{ numeroEdp: 1 }])).toEqual({ numeroEdp: 1 });
  });
});

describe("corteDelEdpAnterior", () => {
  it("devuelve la fecha de corte del EDP anterior", () => {
    expect(corteDelEdpAnterior({ fechaCorte: "2026-09-30" })).toBe("2026-09-30");
    expect(corteDelEdpAnterior({ fechaCorte: "2026-09-30T00:00:00.000Z" })).toBe("2026-09-30");
  });
  it("ignora lo que no es una fecha real", () => {
    expect(corteDelEdpAnterior(null)).toBeUndefined();
    expect(corteDelEdpAnterior({})).toBeUndefined();
    expect(corteDelEdpAnterior({ fechaCorte: 20260930 })).toBeUndefined();
    expect(corteDelEdpAnterior({ fechaCorte: "2026-02-31" })).toBeUndefined();
  });
});

describe("calcularAvanceDelPeriodo", () => {
  it("cobra solo lo ejecutado y no facturado, redondeando cada línea", () => {
    const a = calcularAvanceDelPeriodo([
      partida({ id: "A", cantidadEjecutada: 40, cantidadFacturada: 10 }), // 30 u × 1000
      partida({ id: "B", cantidad: 10, precioUnitario: 500, cantidadEjecutada: 10, cantidadFacturada: 10 }), // ya cobrada
      partida({ id: "C", cantidad: 3, precioUnitario: 333.333, cantidadEjecutada: 1, cantidadFacturada: 0 }),
      partida({ id: "D", cantidad: 10, precioUnitario: 100, cantidadEjecutada: 12, cantidadFacturada: 0 }), // sobre-ejecución
    ]);
    expect(a.lineas.map((l) => l.partidaId)).toEqual(["A", "C", "D"]);
    expect(a.lineas[0]).toMatchObject({
      cantidadEjecutadaAnterior: 10,
      cantidadEjecutadaPeriodo: 30,
      cantidadAcumulada: 40,
      montoCobrarPeriodo: 30_000,
      unidad: "m3",
    });
    expect(a.lineas.map((l) => l.montoCobrarPeriodo)).toEqual([30_000, 333, 1_000]);
    // D07-03: la sobre-ejecución de D (12 u sobre 10 contratadas) se limita al contrato (10 u × 100)
    // y el exceso queda como advertencia, no se cobra.
    expect(a.excesos.map((x) => [x.partidaId, x.cantidadExcedida])).toEqual([["D", 2]]);
    expect(a.montoTotalBruto).toBe(31_333);
    expect(a.montoTotalBruto).toBe(a.lineas.reduce((s, l) => s + l.montoCobrarPeriodo, 0));
    expect(a.costoDirectoPresupuesto).toBeCloseTo(106_999.999, 3);
    // lo ejecutado se acota a la cantidad presupuestada (D: 10 u, no 12)
    expect(a.costoDirectoEjecutado).toBeCloseTo(46_333.333, 3);
  });

  it("sin partidas o sin avance nuevo no hay líneas", () => {
    expect(calcularAvanceDelPeriodo([])).toMatchObject({ lineas: [], montoTotalBruto: 0 });
    expect(calcularAvanceDelPeriodo([partida({ cantidadEjecutada: 5, cantidadFacturada: 5 })]).lineas).toEqual([]);
  });

  it("la unidad puede venir como objeto {codigo}", () => {
    const a = calcularAvanceDelPeriodo([partida({ unidad: { codigo: "ml" } })]);
    expect(a.lineas[0].unidad).toBe("ml");
  });
});

describe("armarRespaldoPartes", () => {
  const partes = [
    { id: "2026-09-29", fecha: "2026-09-29", numero: 1, estado: "cerrado" }, // antes del corte previo
    { id: "2026-10-05", fecha: "2026-10-05", numero: 3, estado: "cerrado" },
    { id: "2026-10-02", fecha: "2026-10-02", numero: 2, estado: "cerrado" },
    { id: "2026-10-07", fecha: "2026-10-07", numero: 5, estado: "borrador" }, // nunca respalda cobro
    { id: "2026-10-04", fecha: "2026-10-04", numero: "x", estado: "cerrado" }, // sin número válido
    { id: "2026-10-06", numero: 6, estado: "cerrado" }, // la fecha es el id del documento
    { id: "2026-11-02", fecha: "2026-11-02", numero: 4, estado: "cerrado" }, // después del corte
  ];

  it("incluye solo cerrados entre el corte anterior (exclusivo) y el actual, ordenados", () => {
    expect(armarRespaldoPartes(partes, "2026-10-31", "2026-09-30")).toEqual({
      desde: "2026-10-01",
      hasta: "2026-10-31",
      cantidad: 3,
      referencias: [
        { fecha: "2026-10-02", numero: 2 },
        { fecha: "2026-10-05", numero: 3 },
        { fecha: "2026-10-06", numero: 6 },
      ],
    });
  });

  it("sin corte anterior parte desde el primer parte cerrado; sin partes, desde el corte", () => {
    expect(armarRespaldoPartes(partes, "2026-10-31").desde).toBe("2026-09-29");
    expect(armarRespaldoPartes([], "2026-10-31")).toEqual({
      desde: "2026-10-31",
      hasta: "2026-10-31",
      cantidad: 0,
      referencias: [],
    });
  });
});

describe("armarEdpDesdeAvance", () => {
  const base: DatosEdpAvance = {
    organizationId: "org1",
    projectId: "p1",
    numeroEdp: 3,
    fechaCorte: "2026-11-15",
    fechaEmision: "2026-11-16T12:00:00.000Z",
    porcentajeRetencion: 10,
    creadoPor: "u1",
    partidas: [partida({ cantidadEjecutada: 10 })],
    partesDiarios: [],
    config: null,
  };

  it("a costo directo cuando no hay configuración económica", () => {
    const e = armarEdpDesdeAvance(base);
    expect(e).toMatchObject({
      organizationId: "org1",
      projectId: "p1",
      numeroEdp: 3,
      nombreCorto: "EDP N° 3",
      montoTotalBruto: 10_000,
      montoNetoCobrado: 10_000,
      montoIvaCobrado: 1_900,
      montoTotalCobrado: 11_900,
      montoRetencionGarantia: 1_000,
      montoLiquidoAPagar: 10_900,
      porcentajeAvanceAcumulado: 10,
      facturado: false,
      estadoPago: "pendiente",
      flujoEstado: "borrador",
      origen: "avance",
      creadoPor: "u1",
    });
    expect(e.valorizacion).toBeUndefined();
    expect(e.lineas).toHaveLength(1);
  });

  it("cobra a precio con la configuración económica y deja la trazabilidad", () => {
    const e = armarEdpDesdeAvance({ ...base, config: CONFIGURACION_ECONOMICA_DEFAULT });
    expect(e.valorizacion).toMatchObject({ costoDirecto: 10_000, gastosGenerales: 1_200, imprevistos: 300, utilidad: 800, neto: 12_300 });
    expect(e.montoNetoCobrado).toBe(12_300);
    expect(e.montoIvaCobrado).toBe(2_337);
    expect(e.montoTotalCobrado).toBe(14_637);
    expect(e.montoRetencionGarantia).toBe(1_230);
    expect(e.montoLiquidoAPagar).toBe(13_407);
  });

  it("sin presupuesto no divide por cero", () => {
    const e = armarEdpDesdeAvance({ ...base, partidas: [] });
    expect(e.porcentajeAvanceAcumulado).toBe(0);
    expect(e.montoLiquidoAPagar).toBe(0);
  });
});

describe("armarEdpManual", () => {
  const base: DatosEdpManual = {
    organizationId: "org1",
    projectId: "p1",
    numeroEdp: 5,
    nombreCorto: "",
    fechaCorte: "2026-11-15",
    fechaEmision: "2026-11-16",
    porcentajeAvanceAcumulado: 20,
    montoNetoCobrado: 1_000_000,
    porcentajeRetencionGarantia: 5,
    mandanteId: "",
    creadoPor: "u1",
  };

  it("calcula IVA, retención y líquido a partir del neto digitado", () => {
    expect(armarEdpManual(base)).toMatchObject({
      numeroEdp: 5,
      nombreCorto: "EDP N° 5",
      montoNetoCobrado: 1_000_000,
      montoIvaCobrado: 190_000,
      montoTotalCobrado: 1_190_000,
      montoRetencionGarantia: 50_000,
      montoLiquidoAPagar: 1_140_000,
      facturado: false,
      estadoPago: "pendiente",
      flujoEstado: "borrador",
      mandanteId: "",
      origen: "manual",
    });
  });

  it("respeta el nombre digitado y deja el neto redondeado al peso (cuadra con IVA y total)", () => {
    const e = armarEdpManual({ ...base, nombreCorto: "Anticipo", montoNetoCobrado: 100.6 });
    expect(e.nombreCorto).toBe("Anticipo");
    expect(e.montoNetoCobrado).toBe(101);
    expect(e.montoTotalCobrado).toBe(e.montoNetoCobrado + e.montoIvaCobrado);
  });
});

describe("los dos caminos dan el mismo total para los mismos datos", () => {
  it.each([
    [40_000, 0],
    [1_000_000, 5],
    [333, 5],
    [2_500_000, 10],
  ])("neto %i con retención %i %%", (neto, pct) => {
    const manual = armarEdpManual({
      organizationId: "o",
      projectId: "p",
      numeroEdp: 1,
      nombreCorto: "",
      fechaCorte: "2026-11-15",
      fechaEmision: "2026-11-15",
      porcentajeAvanceAcumulado: 0,
      montoNetoCobrado: neto,
      porcentajeRetencionGarantia: pct,
      mandanteId: "",
      creadoPor: "u",
    });
    // Una partida cuyo avance del período vale exactamente `neto`.
    const avance = armarEdpDesdeAvance({
      organizationId: "o",
      projectId: "p",
      numeroEdp: 1,
      fechaCorte: "2026-11-15",
      fechaEmision: "2026-11-15T00:00:00.000Z",
      porcentajeRetencion: pct,
      creadoPor: "u",
      partidas: [partida({ cantidad: 1, precioUnitario: neto, cantidadEjecutada: 1, cantidadFacturada: 0 })],
      partesDiarios: [],
      config: null,
    });
    const esperado = calcularMontosEdp(neto, pct);
    for (const e of [manual, avance]) {
      expect(e.montoNetoCobrado).toBe(esperado.neto);
      expect(e.montoIvaCobrado).toBe(esperado.iva);
      expect(e.montoTotalCobrado).toBe(esperado.total);
      expect(e.montoRetencionGarantia).toBe(esperado.retencion);
      expect(e.montoLiquidoAPagar).toBe(esperado.liquido);
    }
  });
});

describe("validarSolicitudEdp", () => {
  const manual = {
    origen: "manual",
    nombreCorto: "  EDP anticipo  ",
    fechaCorte: "2026-11-15",
    fechaEmision: "2026-11-16",
    porcentajeAvanceAcumulado: 12.5,
    montoNetoCobrado: 1_000_000,
    porcentajeRetencionGarantia: 5,
    mandanteId: " mand_1 ",
  };

  it("acepta una solicitud de avance y descarta lo que no es suyo", () => {
    expect(
      validarSolicitudEdp({
        origen: "avance",
        fechaCorte: "2026-11-15",
        porcentajeRetencionGarantia: 0,
        montoNetoCobrado: 1,
        lineas: [{}],
        organizationId: "otra",
        creadoPor: "x",
      }),
    ).toEqual({ origen: "avance", fechaCorte: "2026-11-15", porcentajeRetencionGarantia: 0 });
  });

  it("acepta una solicitud manual y normaliza los textos", () => {
    expect(validarSolicitudEdp({ ...manual, montoIvaCobrado: 1, flujoEstado: "aprobado_mandante" })).toEqual({
      ...manual,
      nombreCorto: "EDP anticipo",
      mandanteId: "mand_1",
    });
  });

  it("los textos opcionales ausentes quedan vacíos", () => {
    const { nombreCorto, mandanteId, ...sinTextos } = manual;
    void nombreCorto;
    void mandanteId;
    expect(validarSolicitudEdp(sinTextos)).toMatchObject({ nombreCorto: "", mandanteId: "" });
  });

  const rechazos: [string, unknown, RegExp][] = [
    ["no es un objeto", "hola", /no es válida/],
    ["null", null, /no es válida/],
    ["origen desconocido", { ...manual, origen: "otro" }, /desde el avance o con un monto manual/],
    ["sin origen", { fechaCorte: "2026-11-15" }, /desde el avance o con un monto manual/],
    ["fecha de corte inexistente", { ...manual, fechaCorte: "2026-02-31" }, /fecha de corte válida/],
    ["fecha de corte con formato libre", { ...manual, fechaCorte: "15-11-2026" }, /fecha de corte válida/],
    ["fecha de emisión inválida", { ...manual, fechaEmision: "" }, /fecha de emisión válida/],
    ["retención mayor a 100", { ...manual, porcentajeRetencionGarantia: 101 }, /retención de garantía debe estar entre 0 y 100/],
    ["retención negativa", { ...manual, porcentajeRetencionGarantia: -1 }, /retención de garantía debe estar entre 0 y 100/],
    ["retención como texto", { ...manual, porcentajeRetencionGarantia: "5" }, /retención de garantía debe estar entre 0 y 100/],
    ["retención NaN", { ...manual, porcentajeRetencionGarantia: NaN }, /retención de garantía debe estar entre 0 y 100/],
    ["avance fuera de rango", { ...manual, porcentajeAvanceAcumulado: 100.1 }, /avance acumulado debe estar entre 0 y 100/],
    ["neto cero", { ...manual, montoNetoCobrado: 0 }, /mayor que cero/],
    ["neto negativo", { ...manual, montoNetoCobrado: -5 }, /mayor que cero/],
    ["neto infinito", { ...manual, montoNetoCobrado: Infinity }, /mayor que cero/],
    ["neto absurdo", { ...manual, montoNetoCobrado: 1e15 }, /supera el máximo/],
  ];
  it.each(rechazos)("rechaza: %s", (_nombre, entrada, mensaje) => {
    expect(() => validarSolicitudEdp(entrada)).toThrow(mensaje);
  });

  it("una solicitud de avance no exige los campos del modo manual", () => {
    expect(() => validarSolicitudEdp({ origen: "avance", fechaCorte: "2026-11-15", porcentajeRetencionGarantia: 5 })).not.toThrow();
  });
});

describe("D07-04 — IVA del EDP desde avance respeta la configuración", () => {
  const base: DatosEdpAvance = {
    organizationId: "o1",
    projectId: "p1",
    numeroEdp: 1,
    fechaCorte: "2026-10-31",
    fechaEmision: "2026-11-01T12:00:00.000Z",
    porcentajeRetencion: 0,
    creadoPor: "u1",
    partidas: [partida()],
    partesDiarios: [],
    config: null,
  };

  it("con ivaPct 0 no cobra IVA", () => {
    const e = armarEdpDesdeAvance({ ...base, config: { ...CONFIGURACION_ECONOMICA_DEFAULT, ivaPct: 0 } });
    expect(e.montoIvaCobrado).toBe(0);
    expect(e.montoTotalCobrado).toBe(e.montoNetoCobrado);
  });

  it("con ivaPct 19 cobra IVA 19%", () => {
    const e = armarEdpDesdeAvance({ ...base, config: { ...CONFIGURACION_ECONOMICA_DEFAULT, ivaPct: 19 } });
    expect(e.montoIvaCobrado).toBe(Math.round(e.montoNetoCobrado * 0.19));
  });

  it("sin configuración mantiene 19%", () => {
    const e = armarEdpDesdeAvance(base);
    expect(e.montoIvaCobrado).toBe(Math.round(e.montoNetoCobrado * 0.19));
  });
});

describe("D07-03 — el EDP no cobra sobre la cantidad contratada", () => {
  it("limita al saldo contractual y deja el exceso como advertencia", () => {
    const a = calcularAvanceDelPeriodo([
      partida({ cantidad: 100, cantidadEjecutada: 130, cantidadFacturada: 60, precioUnitario: 1000 }),
    ]);
    expect(a.lineas[0].cantidadEjecutadaPeriodo).toBe(40);
    expect(a.lineas[0].cantidadAcumulada).toBe(100);
    expect(a.lineas[0].montoCobrarPeriodo).toBe(40_000);
    expect(a.lineas[0].cantidadExcedidaSinCobrar).toBe(30);
    expect(a.montoTotalBruto).toBe(40_000);
    expect(a.excesos).toHaveLength(1);
    expect(a.excesos[0].montoSinCobrar).toBe(30_000);
    expect(advertenciasDeExceso(a.excesos)[0]).toMatch(/adicional aprobado/);
  });

  it("sin exceso no marca nada", () => {
    const a = calcularAvanceDelPeriodo([partida({ cantidadEjecutada: 40 })]);
    expect(a.excesos).toEqual([]);
    expect(a.lineas[0].cantidadExcedidaSinCobrar).toBeUndefined();
  });

  it("partida ya facturada completa no vuelve a cobrar", () => {
    const a = calcularAvanceDelPeriodo([partida({ cantidadEjecutada: 120, cantidadFacturada: 100 })]);
    expect(a.lineas).toEqual([]);
    expect(a.excesos[0].cantidadExcedida).toBe(20);
  });
});

describe("partes diarios en borrador del período", () => {
  const av = [{ partidaId: "p1", cantidadHoy: 3 }];
  it("lista solo borradores con avance dentro del período, ordenados y sin repetir", () => {
    const partes = [
      { id: "2026-11-10", estado: "borrador", avance: av },
      { id: "2026-11-05", estado: undefined, avance: av },
      { id: "2026-11-06", estado: "cerrado", avance: av },
      { id: "2026-11-07", estado: "borrador", avance: [{ partidaId: "p1", cantidadHoy: 0 }] },
      { id: "2026-11-08", estado: "borrador" },
      { id: "2026-10-31", estado: "borrador", avance: av },
      { id: "2026-11-20", estado: "borrador", avance: av },
    ];
    expect(fechasPartesEnBorradorDelPeriodo(partes, "2026-11-15", "2026-10-31")).toEqual(["2026-11-05", "2026-11-10"]);
  });
  it("el aviso dice la cantidad y las fechas en español simple", () => {
    expect(avisoPartesEnBorrador(["2026-11-05"])).toMatch(/Hay 1 parte diario del período sin cerrar \(05-11-2026\)/);
    expect(avisoPartesEnBorrador(["2026-11-01", "2026-11-02", "2026-11-03", "2026-11-04", "2026-11-05", "2026-11-06", "2026-11-07"])).toMatch(
      /Hay 7 partes diarios .*\(01-11-2026, .*05-11-2026 y 2 más\)/,
    );
  });
  it("validarSolicitudEdp conserva confirmarConBorradores solo si es exactamente true", () => {
    const base = { origen: "avance", fechaCorte: "2026-11-15", porcentajeRetencionGarantia: 5 };
    expect(validarSolicitudEdp({ ...base, confirmarConBorradores: true })).toMatchObject({ confirmarConBorradores: true });
    expect(validarSolicitudEdp({ ...base, confirmarConBorradores: "true" })).not.toHaveProperty("confirmarConBorradores");
  });
});
