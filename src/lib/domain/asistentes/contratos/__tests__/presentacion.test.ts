import { describe, expect, it } from "vitest";
import { calcularImpactoPenalidad, type ParametroPenalidad } from "../penalidades";
import {
  describirImpacto,
  describirParametros,
  formatearMonto,
  formatearPorcentaje,
  localizarExtracto,
  nombreArchivoInforme,
  razonNoVerificada,
  textoDeCitaParaMostrar,
  ubicacionCita,
} from "../presentacion";

const base: ParametroPenalidad = {
  id: "p1",
  descripcion: "Multa diaria",
  modalidad: "tasa_sobre_base",
  base: "monto_contrato",
  montoBase: null,
  tasa: { valor: 5, expresadaEn: "por_mil", texto: "5 por mil" },
  montoPeriodo: null,
  periodicidad: "diaria",
  tipoDias: "corridos",
  fraccion: "no_determinada",
  tope: { porcentaje: 10, monto: null, texto: "10 % del monto del contrato" },
};

describe("formatearMonto", () => {
  it("siempre lleva su unidad", () => {
    expect(formatearMonto(1234567, "CLP")).toBe("$1.234.567");
    expect(formatearMonto(1500, "UF")).toBe("1.500 UF");
    expect(formatearMonto(12.5, "UTM")).toBe("12,5 UTM");
    expect(formatearMonto(1200, "USD")).toBe("US$ 1.200");
  });
  it("unidad no determinada se dice, no se supone pesos", () => {
    expect(formatearMonto(500, "no_determinada")).toContain("unidad no determinada");
    expect(formatearMonto(500, null)).toContain("unidad no determinada");
  });
  it("sin valor o no finito → raya", () => {
    expect(formatearMonto(null, "CLP")).toBe("—");
    expect(formatearMonto(undefined, "UF")).toBe("—");
    expect(formatearMonto(Number.NaN, "UF")).toBe("—");
    expect(formatearPorcentaje(null)).toBe("—");
    expect(formatearPorcentaje(0.5)).toBe("0,5 %");
  });
});

describe("describirParametros", () => {
  it("tasa sobre el monto del contrato con tope", () => {
    const t = describirParametros(base);
    expect(t).toContain("5 por mil del monto del contrato");
    expect(t).toContain("por cada día de atraso");
    expect(t).toContain("días corridos");
    expect(t).toContain("tope: 10 % del monto del contrato");
  });
  it("sin tope lo declara", () => {
    expect(describirParametros({ ...base, tope: null })).toContain("sin tope declarado");
  });
  it("monto fijo por período y multa única", () => {
    const fija = describirParametros({
      ...base,
      modalidad: "monto_fijo_por_periodo",
      tasa: null,
      montoPeriodo: { valor: 5, unidad: "UF", texto: "5 UF" },
      periodicidad: "semanal",
      tipoDias: "no_determinado",
    });
    expect(fija).toContain("5 UF");
    expect(fija).toContain("por cada semana de atraso");
    expect(fija).not.toContain("días");
    const unica = describirParametros({ ...base, modalidad: "monto_unico", tope: null });
    expect(unica).toContain("multa única");
    expect(unica).not.toContain("por cada día");
  });
});

describe("describirImpacto", () => {
  it("unidad no determinada: no inventa dinero", () => {
    const i = calcularImpactoPenalidad(
      { ...base, modalidad: "monto_fijo_por_periodo", tasa: null, montoPeriodo: { valor: 100, unidad: "no_determinada", texto: "100" } },
      { montoContrato: null, plazoContractual: null },
    );
    const l = describirImpacto(i).join("\n");
    expect(l).toContain("Unidad no determinada");
    expect(l).not.toMatch(/\$100|100 UF/);
  });
  it("calculado: multa por período, tope y días hasta el tope", () => {
    const i = calcularImpactoPenalidad(base, {
      montoContrato: { valor: 100_000_000, unidad: "CLP", texto: "$100.000.000" },
      plazoContractual: { dias: 200, tipoDias: "corridos" },
    });
    const l = describirImpacto(i).join("\n");
    expect(l).toContain("Multa por período: $500.000 (0,5 % de la base)");
    expect(l).toContain("Tope: $10.000.000");
    expect(l).toContain("20 días corridos");
    expect(l).toContain("10 % del plazo contractual");
  });
  it("sin monto del contrato informa solo porcentaje y la nota de lo que falta", () => {
    const i = calcularImpactoPenalidad(base, { montoContrato: null, plazoContractual: null });
    const l = describirImpacto(i).join("\n");
    expect(l).toContain("0,5 % de la base");
    expect(l).toContain("Falta el monto del contrato");
  });
  it("tope en UF muestra el equivalente CLP como referencial", () => {
    const i = calcularImpactoPenalidad(
      { ...base, tope: { porcentaje: 10, monto: null, texto: "10 %" } },
      { montoContrato: { valor: 1000, unidad: "UF", texto: "1.000 UF" }, plazoContractual: null, valoresUnidad: { UF: 40_000 } },
    );
    expect(describirImpacto(i).join("\n")).toContain("referencial");
  });
});

describe("razonNoVerificada / texto de cita", () => {
  it("verificada → sin razón", () => {
    expect(razonNoVerificada({ verificada: true })).toBeNull();
  });
  it("cada motivo tiene una explicación distinta", () => {
    const motivos = ["vacia", "trivial", "documento_inexistente", "pagina_inexistente", "otra_pagina", "negacion_omitida", "no_aparece", undefined];
    const razones = motivos.map((motivo) => razonNoVerificada({ verificada: false, motivo }));
    expect(razones.every((r) => typeof r === "string" && r.length > 10)).toBe(true);
    expect(new Set(razones).size).toBe(motivos.length);
  });
  it("otra_pagina nombra la página real", () => {
    expect(razonNoVerificada({ verificada: false, motivo: "otra_pagina", paginaEncontrada: 7 })).toContain("página 7");
  });
  it("muestra el extracto REAL solo si está verificada", () => {
    expect(textoDeCitaParaMostrar({ verificada: true, extracto: "texto real", cita: "lo que dijo el modelo" })).toBe("texto real");
    expect(textoDeCitaParaMostrar({ verificada: false, extracto: "texto real", cita: "lo que dijo el modelo" })).toBe("lo que dijo el modelo");
    expect(textoDeCitaParaMostrar({ verificada: true, cita: "solo cita" })).toBe("solo cita");
  });
});

describe("ubicacionCita / nombreArchivoInforme", () => {
  const docs = [
    { id: "d1", origen: "pdf" as const, rol: "bases" as const },
    { id: "d2", origen: "texto" as const, rol: "adenda" as const },
  ];
  it("PDF → página; texto → sección; con rol del documento", () => {
    expect(ubicacionCita({ documentoId: "d1", documento: "Bases.pdf", pagina: 12 }, docs)).toBe("Bases · Bases.pdf, p. 12");
    expect(ubicacionCita({ documentoId: "d2", documento: "Adenda 1", pagina: 2 }, docs)).toBe("Adenda · Adenda 1, sección 2");
  });
  it("documento desconocido: no falla", () => {
    expect(ubicacionCita({ documentoId: "zz", documento: "X", pagina: 1 }, docs)).toBe("X, p. 1");
    expect(ubicacionCita({ documentoId: "zz", documento: "X", pagina: 1 })).toBe("X, p. 1");
  });
  it("nombre de archivo sin tildes ni símbolos", () => {
    expect(nombreArchivoInforme("Licitación «Hospital» / 2026", new Date("2026-10-14T12:00:00Z"))).toBe("Revision_contrato_2026-10-14_Licitacion_Hospital_2026.pdf");
    expect(nombreArchivoInforme("///", new Date("2026-10-14T12:00:00Z"))).toBe("Revision_contrato_2026-10-14.pdf");
  });
});

describe("localizarExtracto", () => {
  const texto = "ARTICULO 9. Por cada dia corrido\nde atraso se aplicara una multa diaria de 5 por mil.";
  it("encuentra el extracto aunque cambien saltos de línea y mayúsculas", () => {
    const r = localizarExtracto(texto, "por cada día corrido de atraso".replace("día", "dia"));
    expect(r).not.toBeNull();
    expect(texto.slice(r!.inicio, r!.fin)).toBe("Por cada dia corrido\nde atraso");
  });
  it("no inventa: sin coincidencia exacta devuelve null", () => {
    expect(localizarExtracto(texto, "multa diaria de 6 por mil")).toBeNull();
    expect(localizarExtracto(texto, "   ")).toBeNull();
  });
  it("caracteres especiales de regex no rompen la búsqueda", () => {
    expect(localizarExtracto("monto $100.000 (aprox.)", "$100.000 (aprox.)")).not.toBeNull();
  });
});
