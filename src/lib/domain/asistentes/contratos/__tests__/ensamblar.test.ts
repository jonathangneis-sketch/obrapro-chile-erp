import { describe, expect, it } from "vitest";
import { crearVerificador, type Cita } from "@/lib/ai/asistentes/citas";
import { ensamblarAnalisis, cifrasFueraDeLaCita, citaNombraUnidad, sinUndefined, type OpcionesEnsamble } from "../ensamblar";
import { resumirImpacto } from "../impacto";
import type { SalidaModelo } from "../esquema";
import type { Cobertura } from "../tipos";

const PAGINAS_D1 = [
  {
    pagina: 1,
    texto:
      "ARTICULO 8. El plazo de ejecucion de las obras sera de 180 dias corridos. El monto del contrato asciende a $100.000.000 (cien millones de pesos).",
  },
  {
    pagina: 2,
    texto:
      "ARTICULO 9. Por cada dia corrido de atraso se aplicara una multa diaria de 5 por mil del monto del contrato, con un tope maximo de 10% del monto del contrato.",
  },
  { pagina: 3, texto: "ARTICULO 10. El contratista debera presentar una boleta de garantia de fiel cumplimiento por el 5% del monto del contrato." },
];
const PAGINAS_D2 = [
  { pagina: 1, texto: "ADENDA 1. Se modifica el plazo de ejecucion de las obras, el que sera de 120 dias corridos contados desde la entrega de terreno." },
];
const verificador = crearVerificador({ d1: PAGINAS_D1, d2: PAGINAS_D2 });

const cobertura: Cobertura = { metodo: "completo", paginasTotales: 4, paginasAnalizadas: 4, paginasOmitidas: [] };

function opciones(extra: Partial<OpcionesEnsamble> = {}): OpcionesEnsamble {
  return {
    verificar: (c) => verificador.verificar(c),
    resolverDocumento: (c) => c,
    buscarApariciones: () => [],
    cobertura,
    ...extra,
  };
}

const c = (documentoId: string, pagina: number, cita: string): Cita => ({ documentoId, documento: documentoId === "d1" ? "Bases.pdf" : "Adenda.pdf", pagina, cita });

function salida(extra: Partial<SalidaModelo> = {}): SalidaModelo {
  return {
    datosContrato: {
      montoContrato: {
        valor: 100_000_000,
        unidad: "CLP",
        texto: "$100.000.000",
        cita: c("d1", 1, "El monto del contrato asciende a $100.000.000"),
      },
      plazoContractual: {
        dias: 180,
        tipoDias: "corridos",
        texto: "180 dias corridos",
        cita: c("d1", 1, "El plazo de ejecucion de las obras sera de 180 dias corridos"),
      },
    },
    riesgos: [
      {
        categoria: "plazos_penalidades",
        clausula: "Art. 9",
        titulo: "Multa diaria con tope",
        descripcion: "Multa diaria por atraso",
        severidad: "alta",
        impacto: { tipo: "dinero_y_plazo", descripcion: "Multa diaria", penalidadId: "p1" },
        accionSugerida: "Presupuestar",
        cita: c("d1", 2, "se aplicara una multa diaria de 5 por mil del monto del contrato"),
      },
    ],
    parametrosPenalidad: [
      {
        id: "p1",
        descripcion: "Multa diaria por atraso",
        cita: c("d1", 2, "multa diaria de 5 por mil del monto del contrato, con un tope maximo de 10% del monto del contrato"),
        modalidad: "tasa_sobre_base",
        base: "monto_contrato",
        montoBase: null,
        tasa: { valor: 5, expresadaEn: "por_mil", texto: "5 por mil" },
        montoPeriodo: null,
        periodicidad: "diaria",
        tipoDias: "corridos",
        fraccion: "no_determinada",
        tope: { porcentaje: 10, monto: null, texto: "10%" },
      },
    ],
    conflictos: [
      {
        tema: "Plazo de ejecución",
        descripcion: "Las bases dicen 180 días y la adenda 120.",
        severidad: "alta",
        citaA: c("d1", 1, "El plazo de ejecucion de las obras sera de 180 dias corridos"),
        citaB: c("d2", 1, "el que sera de 120 dias corridos contados desde la entrega de terreno"),
        accionSugerida: "Consultar cuál prevalece",
      },
    ],
    noEncontrado: [{ categoria: "subcontratacion", tema: "Subcontratación", detalle: "Los documentos no tratan la subcontratación." }],
    ...extra,
  };
}

describe("ensamblarAnalisis — camino feliz", () => {
  const a = ensamblarAnalisis(salida(), opciones());

  it("verifica todas las citas y calcula el impacto con el código", () => {
    expect(a.resumenVerificacion).toEqual({ total: 6, verificadas: 6, noVerificadas: 0 });
    const p = a.penalidades[0];
    expect(p.incluidaEnTotales).toBe(true);
    expect(p.impacto).toMatchObject({ estado: "calculado", montoPorPeriodo: 500_000, topeMonto: 10_000_000, diasHastaTope: 20 });
    expect(a.impacto).toMatchObject({ penalidades: 1, calculadas: 1, excluidas: 0 });
    expect(a.impacto.exposicionMaximaPorUnidad).toEqual([{ unidad: "CLP", monto: 10_000_000, clausulas: 1 }]);
    expect(a.impacto.diasMinimosHastaTope).toBe(20);
    expect(a.impacto.exposicionMaximaCLPReferencial).toBe(10_000_000);
  });
  it("el riesgo queda pendiente, sin editar, con id y vínculo a la penalidad", () => {
    expect(a.riesgos[0]).toMatchObject({ id: "r1", estado: "pendiente", editado: false, impacto: { penalidadId: "p1" } });
    expect(a.riesgos[0].cita).toMatchObject({ verificada: true });
    expect(a.riesgos[0].cita.extracto).toContain("multa diaria de 5 por mil");
  });
  it("el conflicto lleva ambos lados verificados y se marca entre documentos", () => {
    expect(a.conflictos[0]).toMatchObject({ id: "c1", entreDocumentos: true, estado: "pendiente" });
    expect(a.conflictos[0].citaA.verificada && a.conflictos[0].citaB.verificada).toBe(true);
  });
  it("conserva noEncontrado y la cobertura", () => {
    expect(a.noEncontrado[0]).toMatchObject({ tema: "Subcontratación", posiblesApariciones: [] });
    expect(a.cobertura).toEqual(cobertura);
  });
  it("es serializable sin undefined (Firestore)", () => {
    expect(JSON.parse(JSON.stringify(a))).toEqual(a);
    expect(sinUndefined({ a: 1, b: undefined, c: { d: undefined, e: 2 } })).toEqual({ a: 1, c: { e: 2 } });
  });
});

describe("ensamblarAnalisis — citas no verificadas nunca se ocultan ni se promueven", () => {
  it("una cita inventada queda verificada:false pero el riesgo se conserva", () => {
    const s = salida();
    s.riesgos[0].cita = c("d1", 2, "el contratista pagara el doble de cualquier multa pactada");
    const a = ensamblarAnalisis(s, opciones());
    expect(a.riesgos).toHaveLength(1);
    expect(a.riesgos[0].cita).toMatchObject({ verificada: false, motivo: "no_aparece" });
    expect(a.resumenVerificacion.noVerificadas).toBe(1);
    expect(a.advertencias.join(" ")).toMatch(/1 de 6 citas/);
  });
  it("una penalidad con cita no verificada se calcula pero queda FUERA de los totales", () => {
    const s = salida();
    s.parametrosPenalidad[0].cita = c("d1", 2, "se aplicara una multa de cien mil pesos por hora de atraso");
    const a = ensamblarAnalisis(s, opciones());
    const p = a.penalidades[0];
    expect(p.impacto.estado).toBe("calculado");
    expect(p.incluidaEnTotales).toBe(false);
    expect(p.motivoExclusion).toBe("Cita no verificada");
    expect(a.impacto.exposicionMaximaPorUnidad).toEqual([]);
    expect(a.impacto.excluidas).toBe(1);
  });
  it("cifra que el modelo extrajo pero la cita NO contiene → excluida (pudo inventarla)", () => {
    const s = salida();
    s.parametrosPenalidad[0].tope = { porcentaje: 20, monto: null, texto: "20%" };
    const a = ensamblarAnalisis(s, opciones());
    expect(a.penalidades[0].cifrasNoRespaldadas).toEqual(["tope % (20)"]);
    expect(a.penalidades[0].incluidaEnTotales).toBe(false);
    expect(a.penalidades[0].motivoExclusion).toMatch(/tope % \(20\)/);
  });
  it("un conflicto con un lado inventado conserva ambos lados con su estado", () => {
    const s = salida();
    s.conflictos[0].citaB = c("d2", 1, "el plazo sera de 90 dias habiles");
    const a = ensamblarAnalisis(s, opciones());
    expect(a.conflictos[0].citaA.verificada).toBe(true);
    expect(a.conflictos[0].citaB.verificada).toBe(false);
  });
  it("cambiar la cifra de la cita (60 por 30) no verifica", () => {
    const s = salida();
    s.riesgos[0].cita = c("d1", 1, "El plazo de ejecucion de las obras sera de 60 dias corridos");
    expect(ensamblarAnalisis(s, opciones()).riesgos[0].cita.verificada).toBe(false);
  });
  it("documento inexistente → no verificada", () => {
    const s = salida();
    s.riesgos[0].cita = c("d9", 1, "El plazo de ejecucion de las obras sera de 180 dias corridos");
    expect(ensamblarAnalisis(s, opciones()).riesgos[0].cita).toMatchObject({ verificada: false, motivo: "documento_inexistente" });
  });
  it("cita en otra página: no verificada con la página real informada", () => {
    const s = salida();
    s.riesgos[0].cita = c("d1", 3, "multa diaria de 5 por mil del monto del contrato");
    expect(ensamblarAnalisis(s, opciones()).riesgos[0].cita).toMatchObject({ verificada: false, motivo: "otra_pagina", paginaEncontrada: 2 });
  });
});

describe("ensamblarAnalisis — datos del contrato y contexto", () => {
  it("monto del contrato con cita no verificada no se usa en los cálculos (y lo avisa)", () => {
    const s = salida();
    s.datosContrato.montoContrato!.cita = c("d1", 1, "el contrato asciende a doscientos millones de pesos");
    const a = ensamblarAnalisis(s, opciones());
    expect(a.penalidades[0].impacto.estado).toBe("parcial");
    expect(a.penalidades[0].impacto.montoPorPeriodo).toBeNull();
    expect(a.advertencias.join(" ")).toMatch(/monto del contrato extraído no se usó/);
    expect(a.datosContrato.montoContrato).not.toBeNull(); // se muestra, con su estado
  });
  it("monto cuya cifra no está en la cita tampoco se usa", () => {
    const s = salida();
    s.datosContrato.montoContrato!.valor = 900_000_000;
    const a = ensamblarAnalisis(s, opciones());
    expect(a.penalidades[0].impacto.montoPorPeriodo).toBeNull();
  });
  it("plazo contractual verificado permite expresar el tope como % del plazo", () => {
    expect(ensamblarAnalisis(salida(), opciones()).penalidades[0].impacto.topeComoPorcentajePlazo).toBe(11.1111);
  });
  it("sin plazo ni monto: el cálculo sigue en porcentaje", () => {
    const s = salida({ datosContrato: { montoContrato: null, plazoContractual: null } });
    const a = ensamblarAnalisis(s, opciones());
    expect(a.penalidades[0].impacto.estado).toBe("parcial");
    expect(a.penalidades[0].impacto.diasHastaTope).toBe(20);
  });
  it("los valores UF/UTM del día se guardan y no alteran lo calculado en CLP", () => {
    const a = ensamblarAnalisis(salida(), opciones({ valoresUnidad: { UF: 38_000, UTM: null, fecha: "2026-10-14", fuente: "test" } }));
    expect(a.valoresUnidad).toMatchObject({ UF: 38_000, fecha: "2026-10-14" });
    expect(a.penalidades[0].impacto.topeEquivalenteCLP).toBe(10_000_000);
  });
  it("contrato en UF: el equivalente CLP sale del valor de cambio entregado, marcado como referencial", () => {
    const s = salida();
    s.datosContrato.montoContrato = {
      valor: 10_000,
      unidad: "UF",
      texto: "10.000 UF",
      cita: c("d1", 1, "El monto del contrato asciende a $100.000.000"),
    };
    // 10.000 no figura en la cita → no se usa (nunca se confía en la cifra del modelo sin respaldo)
    const a = ensamblarAnalisis(s, opciones({ valoresUnidad: { UF: 38_000, UTM: null, fecha: null, fuente: null } }));
    expect(a.penalidades[0].impacto.montoPorPeriodo).toBeNull();
  });
});

describe("ensamblarAnalisis — otros", () => {
  it("elimina riesgos duplicados (misma cita y categoría)", () => {
    const s = salida();
    s.riesgos.push({ ...s.riesgos[0], titulo: "Otra redacción del mismo riesgo" });
    const a = ensamblarAnalisis(s, opciones());
    expect(a.riesgos).toHaveLength(1);
  });
  it("penalidadId desconocido se descarta; ids duplicados de penalidad se desambiguan", () => {
    const s = salida();
    s.riesgos[0].impacto.penalidadId = "pX";
    s.parametrosPenalidad.push({ ...s.parametrosPenalidad[0] });
    const a = ensamblarAnalisis(s, opciones());
    expect(a.riesgos[0].impacto.penalidadId).toBeNull();
    const ids = a.penalidades.map((p) => p.parametro.id);
    expect(new Set(ids).size).toBe(2);
  });
  it("resuelve un documentoId mal copiado con el resolvedor inyectado, sin saltarse la verificación", () => {
    const s = salida();
    s.riesgos[0].cita = { documentoId: "Bases.pdf", documento: "Bases.pdf", pagina: 2, cita: "se aplicara una multa diaria de 5 por mil del monto del contrato" };
    const a = ensamblarAnalisis(s, opciones({ resolverDocumento: (x) => (x.documento === "Bases.pdf" ? { ...x, documentoId: "d1" } : x) }));
    expect(a.riesgos[0].cita).toMatchObject({ documentoId: "d1", verificada: true });
  });
  it("noEncontrado con posibles apariciones genera advertencia", () => {
    const a = ensamblarAnalisis(
      salida(),
      opciones({ buscarApariciones: () => [{ documentoId: "d1", documento: "Bases.pdf", pagina: 3 }] }),
    );
    expect(a.noEncontrado[0].posiblesApariciones).toHaveLength(1);
    expect(a.advertencias.join(" ")).toMatch(/no está en el documento/);
  });
  it("trunca citas gigantes al guardar", () => {
    const s = salida();
    s.riesgos[0].cita = c("d1", 2, "multa diaria ".repeat(400));
    expect(ensamblarAnalisis(s, opciones()).riesgos[0].cita.cita.length).toBeLessThanOrEqual(1500);
  });
});

describe("unidad respaldada por la cita", () => {
  it("el modelo dice UF pero la cita solo habla de pesos → unidad no determinada, sin cálculo en dinero", () => {
    const s = salida();
    s.datosContrato.montoContrato!.unidad = "UF";
    const a = ensamblarAnalisis(s, opciones());
    const p = a.penalidades[0];
    expect(p.impacto.estado).toBe("unidad_no_determinada");
    expect(p.impacto.montoPorPeriodo).toBeNull();
    expect(a.advertencias.join(" ")).toMatch(/declaró UF pero la cita no lo dice/);
  });
  it("unidad del tope no respaldada por la cita se degrada y deja ajuste visible", () => {
    const s = salida();
    s.parametrosPenalidad[0].tope = { porcentaje: null, monto: { valor: 77, unidad: "UF", texto: "77 UF" }, texto: "77 UF" };
    const a = ensamblarAnalisis(s, opciones());
    expect(a.penalidades[0].ajustes.join(" ")).toMatch(/Tope en monto/);
    expect(a.penalidades[0].cifrasNoRespaldadas.join(" ")).toMatch(/tope monto/);
  });
});

describe("citaNombraUnidad", () => {
  it.each([
    ["CLP", "monto de $100.000.000", true],
    ["CLP", "cien millones de pesos", true],
    ["CLP", "equivalente a 100 UF", false],
    ["CLP", "US$ 1.000", false],
    ["UF", "una multa de 5 UF diarias", true],
    ["UF", "cinco unidades de fomento", true],
    ["UF", "5 pesos", false],
    ["UTM", "2 UTM por día", true],
    ["UTM", "unidades tributarias mensuales", true],
    ["USD", "US$ 500", true],
    ["USD", "500 dólares", true],
    ["USD", "500 pesos", false],
  ] as const)("%s en %j → %s", (u, t, ok) => {
    expect(citaNombraUnidad(u, t)).toBe(ok);
  });
});

describe("cifrasFueraDeLaCita", () => {
  it("ignora null/undefined y reporta las que faltan", () => {
    expect(cifrasFueraDeLaCita([{ nombre: "a", valor: 5 }, { nombre: "b", valor: null }, { nombre: "c", valor: undefined }, { nombre: "d", valor: 7 }], "multa de 5 por mil")).toEqual(["d (7)"]);
  });
});

describe("resumirImpacto", () => {
  const imp = (extra: Record<string, unknown>) =>
    ({
      penalidadId: "p",
      estado: "calculado",
      notas: [],
      unidad: "UF",
      periodoDias: 1,
      tipoDias: "corridos",
      porcentajePorPeriodo: null,
      montoPorPeriodo: 1,
      topeMonto: 100,
      topePorcentaje: null,
      diasHastaTope: 100,
      topeComoPorcentajePlazo: null,
      topeEquivalenteCLP: null,
      escenarios: [],
      ...extra,
    }) as never;

  it("no suma unidades distintas y lo dice", () => {
    const r = resumirImpacto([
      { impacto: imp({}), incluidaEnTotales: true },
      { impacto: imp({ unidad: "CLP", topeMonto: 5_000_000, diasHastaTope: 10 }), incluidaEnTotales: true },
    ]);
    expect(r.exposicionMaximaPorUnidad).toHaveLength(2);
    expect(r.notas.join(" ")).toMatch(/distintas unidades/);
    expect(r.diasMinimosHastaTope).toBe(10);
    expect(r.exposicionMaximaCLPReferencial).toBeNull(); // la UF no tiene valor de cambio
  });
  it("suma en CLP referencial solo si todas las unidades tienen equivalente", () => {
    const r = resumirImpacto([
      { impacto: imp({ topeEquivalenteCLP: 3_800_000 }), incluidaEnTotales: true },
      { impacto: imp({ unidad: "CLP", topeMonto: 5_000_000, topeEquivalenteCLP: 5_000_000 }), incluidaEnTotales: true },
    ]);
    expect(r.exposicionMaximaCLPReferencial).toBe(8_800_000);
  });
  it("sin tope no entra a la suma; unidad no determinada se cuenta aparte; excluidas no suman", () => {
    const r = resumirImpacto([
      { impacto: imp({ topeMonto: null, diasHastaTope: null }), incluidaEnTotales: true },
      { impacto: imp({ estado: "unidad_no_determinada", unidad: null, topeMonto: null }), incluidaEnTotales: true },
      { impacto: imp({}), incluidaEnTotales: false },
      { impacto: imp({ estado: "parcial", montoPorPeriodo: null, unidad: null, topeMonto: null }), incluidaEnTotales: true },
    ]);
    expect(r).toMatchObject({ penalidades: 4, calculadas: 2, unidadNoDeterminada: 1, incompletas: 1, excluidas: 1, sinTope: 1 });
    expect(r.exposicionMaximaPorUnidad).toEqual([]);
    expect(r.exposicionMaximaCLPReferencial).toBeNull();
  });
  it("vacío", () => {
    expect(resumirImpacto([])).toMatchObject({ penalidades: 0, exposicionMaximaPorUnidad: [], diasMinimosHastaTope: null });
  });
});
