import { describe, expect, it } from "vitest";
import { contarPendientes, contarPorFirmar, estadoJornada, marcasDeHoy, pluralizar, type MarcaDTO } from "./inicio";

// 14-oct-2026 12:00 hora de Chile (UTC-3) = 15:00 UTC.
const AHORA = Date.UTC(2026, 9, 14, 15, 0, 0);
const hace = (horas: number) => AHORA - horas * 3_600_000;

describe("marcasDeHoy", () => {
  it("deja solo las marcas de hoy, ordenadas de la más antigua a la más reciente", () => {
    const marcas: MarcaDTO[] = [
      { id: "c", tipo: "inicio_colacion", timestamp: hace(0.5) },
      { id: "a", tipo: "entrada", timestamp: hace(4) },
      { id: "ayer", tipo: "salida", timestamp: hace(20) },
    ];
    expect(marcasDeHoy(marcas, AHORA).map((m) => m.id)).toEqual(["a", "c"]);
  });

  it("usa la fecha de Chile, no la de UTC (21:30 en Chile ya es el día siguiente en UTC)", () => {
    const noche = Date.UTC(2026, 9, 15, 0, 30, 0); // 14-oct 21:30 en Chile
    const marcas: MarcaDTO[] = [{ id: "x", tipo: "salida", timestamp: noche }];
    expect(marcasDeHoy(marcas, noche)).toHaveLength(1);
    expect(marcasDeHoy(marcas, AHORA)).toHaveLength(1);
  });

  it("entiende ms, ISO y Timestamp serializado; ignora fechas inválidas sin romper", () => {
    const marcas: MarcaDTO[] = [
      { id: "ms", tipo: "entrada", timestamp: hace(3) },
      { id: "iso", tipo: "inicio_colacion", timestamp: new Date(hace(2)).toISOString() },
      { id: "ts", tipo: "fin_colacion", timestamp: { _seconds: Math.floor(hace(1) / 1000), _nanoseconds: 0 } },
      { id: "malo", tipo: "salida", timestamp: "no es fecha" },
      { id: "nulo", tipo: "salida", timestamp: null },
    ];
    expect(marcasDeHoy(marcas, AHORA).map((m) => m.id)).toEqual(["ms", "iso", "ts"]);
  });

  it("si falta el timestamp usa fechaISO de respaldo", () => {
    const marcas: MarcaDTO[] = [{ id: "r", tipo: "entrada", fechaISO: "2026-10-14" }];
    expect(marcasDeHoy(marcas, AHORA)).toHaveLength(1);
  });

  it("entrega la hora legible y la etiqueta de cada marca", () => {
    const [m] = marcasDeHoy([{ id: "e", tipo: "entrada", timestamp: Date.UTC(2026, 9, 14, 11, 5, 0) }], AHORA);
    expect(m.hora).toBe("08:05");
    expect(m.etiqueta).toBe("Entrada");
  });

  it("ignora tipos desconocidos", () => {
    const marcas = [{ id: "z", tipo: "otro", timestamp: hace(1) }] as unknown as MarcaDTO[];
    expect(marcasDeHoy(marcas, AHORA)).toEqual([]);
  });
});

describe("estadoJornada", () => {
  const con = (...tipos: MarcaDTO["tipo"][]) =>
    marcasDeHoy(tipos.map((tipo, i) => ({ id: String(i), tipo, timestamp: hace(6 - i) })), AHORA);

  it("sigue la última marca del día", () => {
    expect(estadoJornada([])).toBe("sin_marcas");
    expect(estadoJornada(con("entrada"))).toBe("en_jornada");
    expect(estadoJornada(con("entrada", "inicio_colacion"))).toBe("en_colacion");
    expect(estadoJornada(con("entrada", "inicio_colacion", "fin_colacion"))).toBe("en_jornada");
    expect(estadoJornada(con("entrada", "inicio_colacion", "fin_colacion", "salida"))).toBe("terminada");
  });
});

describe("contarPorFirmar", () => {
  it("cuenta liquidaciones con PDF sin firmar, contratos no borrador y finiquitos sin firmar", () => {
    const r = contarPorFirmar({
      liquidaciones: [
        { firmadaEn: null, tienePdf: true },
        { firmadaEn: "2026-09-30T10:00:00Z", tienePdf: true },
        { firmadaEn: null, tienePdf: false },
      ],
      contratos: [
        { firmado: false, estadoContrato: "vigente" },
        { firmado: false, estadoContrato: "borrador" },
        { firmado: true, estadoContrato: "vigente" },
        { firmadaEn: { _seconds: 1 }, estadoContrato: "vigente" },
      ],
      finiquitos: [{ firmado: false }, { firmadaEn: "2026-10-01" }],
    });
    expect(r).toEqual({ liquidaciones: 1, documentos: 2, total: 3 });
  });

  it("sin nada pendiente da cero", () => {
    expect(contarPorFirmar({ liquidaciones: [], contratos: [], finiquitos: [] }).total).toBe(0);
  });
});

describe("contarPendientes y pluralizar", () => {
  it("el estado «Pendiente» se reconoce con cualquier mayúscula", () => {
    expect(contarPendientes([{ estado: "Pendiente" }, { estado: "pendiente " }, { estado: "Aprobado" }, {}])).toBe(2);
  });
  it("pluraliza", () => {
    expect(pluralizar(1, "documento", "documentos")).toBe("1 documento");
    expect(pluralizar(3, "documento", "documentos")).toBe("3 documentos");
  });
});
