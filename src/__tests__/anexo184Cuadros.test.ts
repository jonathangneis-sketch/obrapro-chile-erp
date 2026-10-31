/**
 * Cuadros del Anexo 18.4 (RIC N°18) cotejados contra las figuras del pliego.
 *
 * Fuente: Pliego Técnico Normativo RIC N°18, Anexo 18.4, figuras 18.4.1 a
 * 18.4.5 (puntos 6.3.16, 6.3.17 y 6.3.18). Estas pruebas fijan las columnas y
 * sus rótulos, la figura en que se presenta cada circuito, las filas TOTAL y
 * que ningún dato sin declarar salga relleno.
 */

import { describe, expect, it } from "vitest";
import {
  columnasDeFigura,
  cuadrosAnexo184,
  DEFINICION_FIGURA,
  figuraDeCircuito,
  POR_DECLARAR,
  SIN_REGISTRO,
  type Encabezado,
} from "@/lib/electrico/cuadroAnexo184";
import { ElectricalEngine, type RICCircuitInput } from "@/lib/engines/electric";
import { ElectricalMemoGenerator } from "@/lib/services/pdf/generators/ElectricalMemoGenerator";

interface DocPdfSalida {
  output(tipo: string): Promise<ArrayBuffer | Blob | Buffer> | ArrayBuffer | Buffer | string;
}

const circuito = (
  id: string,
  type: RICCircuitInput["type"],
  extra: Partial<RICCircuitInput> = {},
): RICCircuitInput => ({
  id,
  name: id,
  type,
  powerWatts: 1000,
  lengthMeters: 10,
  cantidadCentros: 1,
  location: "INTERIOR",
  phases: 1,
  ...extra,
});

const auditar = (circuits: RICCircuitInput[], phases: 1 | 3 = 1) =>
  ElectricalEngine.auditTablero({ id: "t", name: "T", phases, circuits });

/** Rótulos de las columnas en orden de lectura, grupos incluidos. */
const rotulos = (encabezados: Encabezado[]): string[] =>
  encabezados.flatMap((e) =>
    e.tipo === "simple" ? [e.titulo] : [e.titulo, ...e.hijos.map((h) => h.titulo)],
  );

async function textoDelPdf(doc: DocPdfSalida): Promise<string> {
  const out = await doc.output("arraybuffer");
  const buffer = Buffer.isBuffer(out)
    ? out
    : out instanceof ArrayBuffer
      ? Buffer.from(out)
      : Buffer.from(await (out as Blob).arrayBuffer());
  const pdfParse = (await import("pdf-parse")).default;
  return (await pdfParse(buffer)).text.replace(/\s+/g, " ");
}

describe("columnas: las de las figuras del Anexo 18.4, con sus rótulos", () => {
  it("figura 18.4.1 — cuadro de cargas de alumbrado", () => {
    const d = DEFINICION_FIGURA["18.4.1"];
    expect(d.titulo).toBe("CUADRO DE CARGAS DE ALUMBRADO");
    expect(d.columnaTablero).toBe("TDA");
    expect(rotulos(d.encabezados)).toEqual([
      "CTO N°",
      "PORT.",
      "ENCH",
      "OTROS",
      "TOTAL CENTROS",
      "POTENCIA W",
      "FASE",
      "PROTECCIONES",
      "DIF.",
      "DISY.",
      "CANALIZACION",
      "COND. mm",
      "DUCTO Ø",
      "UBICACION",
    ]);
  });

  it("figura 18.4.2 — cuadro de cargas de fuerza", () => {
    const d = DEFINICION_FIGURA["18.4.2"];
    expect(d.titulo).toBe("CUADRO DE CARGAS DE FUERZA");
    expect(d.columnaTablero).toBe("TDF");
    expect(rotulos(d.encabezados)).toEqual([
      "CTO N°",
      "CANALIZACION",
      "COND. mm",
      "DUCTO Ø",
      "TAB. DE COMANDOS PROTEC.",
      "DIF.",
      "DISY.",
      "TERM.",
      "MOTOR N°",
      "In A",
      "FASE",
      "POTENCIA",
      "H.P.",
      "KW.",
      "PARTIDA",
      "DIRECTA",
      "INDIRECTA",
      "TOTAL",
      "UBICACION",
    ]);
  });

  it("figura 18.4.3 — cuadro de cargas de calefacción", () => {
    const d = DEFINICION_FIGURA["18.4.3"];
    expect(d.titulo).toBe("CUADRO DE CARGAS DE CALEFACCION");
    // El pliego imprime «TDA» en esta figura, aunque el resumen use «T.D.C.».
    expect(d.columnaTablero).toBe("TDA");
    expect(rotulos(d.encabezados)).toEqual([
      "CIRCUITO N°",
      "ARTEFACTOS",
      "ENCH.",
      "TOTAL CENTROS",
      "POTENCIA W",
      "FASE",
      "PROTECCIONES",
      "DIF.",
      "DISY.",
      "CANALIZACION",
      "COND. mm",
      "DUCTO Ø",
      "UBICACION",
    ]);
  });

  it("cada fila trae un valor por columna de su figura", () => {
    const { cuadros } = cuadrosAnexo184({
      audit: auditar([
        circuito("Luz", "ALUMBRADO", { centrosPort: 6 }),
        circuito("Bomba", "FUERZA", { motorHp: 2 }),
        circuito("Estufa", "CLIMATIZACION", { centrosEnch: 1 }),
      ]),
    });
    for (const c of cuadros) {
      expect(c.filas.length).toBeGreaterThan(0);
      for (const f of c.filas) {
        for (const id of columnasDeFigura(c.figura)) {
          expect(typeof f.celdas[id]).toBe("string");
        }
      }
    }
  });
});

describe("clasificación por figura", () => {
  it("enchufes de cocina no son fuerza motriz: van al cuadro 18.4.1", () => {
    // Antes todo «Circuito Especial» llegaba al motor como INDUSTRIAL y se
    // presentaba en el cuadro de fuerza, con MOTOR N° y PARTIDA en blanco.
    const { cuadros } = cuadrosAnexo184({
      audit: auditar([circuito("Enchufes cocina", "INDUSTRIAL")]),
    });
    const en = (f: string) => cuadros.find((c) => c.figura === f)!.filas.length;
    expect(en("18.4.1")).toBe(1);
    expect(en("18.4.2")).toBe(0);
  });

  it("el proyectista puede corregir el cuadro de un circuito", () => {
    const { cuadros } = cuadrosAnexo184({
      audit: auditar([
        circuito("Secadora", "ENCHUFES", { figuraAnexo: "18.4.3" }),
      ]),
    });
    expect(cuadros.find((c) => c.figura === "18.4.3")!.filas).toHaveLength(1);
    expect(cuadros.find((c) => c.figura === "18.4.1")!.filas).toHaveLength(0);
  });

  it("climatización → 18.4.3; fuerza e IRVE → 18.4.2", () => {
    expect(figuraDeCircuito({ type: "CLIMATIZACION" })).toBe("18.4.3");
    expect(figuraDeCircuito({ type: "FUERZA" })).toBe("18.4.2");
    expect(figuraDeCircuito({ type: "IRVE" })).toBe("18.4.2");
    expect(figuraDeCircuito({ type: "ALUMBRADO" })).toBe("18.4.1");
    expect(figuraDeCircuito({ type: "ENCHUFES" })).toBe("18.4.1");
    expect(figuraDeCircuito({ type: "EMERGENCIA" })).toBe("18.4.1");
  });
});

describe("nada se rellena con supuestos", () => {
  const audit = auditar([circuito("Bomba", "FUERZA")]);

  it("sin designación declarada, el tablero dice «Sin registro»", () => {
    const { cuadros } = cuadrosAnexo184({ audit });
    expect(cuadros.find((c) => c.figura === "18.4.2")!.designacion).toBe(
      SIN_REGISTRO,
    );
  });

  it("con designación declarada, la usa", () => {
    const { cuadros } = cuadrosAnexo184({
      audit,
      tableros: { tdf: "TDF-1" },
    });
    expect(cuadros.find((c) => c.figura === "18.4.2")!.designacion).toBe(
      "TDF-1",
    );
  });

  it("motor N°, térmico, In, H.P. y partida sin declarar quedan por declarar", () => {
    const fila = cuadrosAnexo184({ audit }).cuadros.find(
      (c) => c.figura === "18.4.2",
    )!.filas[0];
    expect(fila.celdas.motorN).toBe(POR_DECLARAR);
    expect(fila.celdas.term).toBe(POR_DECLARAR);
    expect(fila.celdas.inA).toBe(POR_DECLARAR);
    expect(fila.celdas.hp).toBe(POR_DECLARAR);
    expect(fila.celdas.directa).toBe("");
    expect(fila.celdas.indirecta).toBe("");
  });

  it("la fase de un circuito monofásico se declara; el trifásico es R-S-T", () => {
    const mono = cuadrosAnexo184({ audit }).cuadros.find(
      (c) => c.figura === "18.4.2",
    )!.filas[0];
    expect(mono.celdas.fase).toBe(POR_DECLARAR);

    const declarada = cuadrosAnexo184({
      audit: auditar([circuito("Bomba", "FUERZA", { faseAsignada: "S" })]),
    }).cuadros.find((c) => c.figura === "18.4.2")!.filas[0];
    expect(declarada.celdas.fase).toBe("S");

    const tri = cuadrosAnexo184({
      audit: auditar(
        [circuito("Motor", "FUERZA", { phases: 3, powerWatts: 3000 })],
        3,
      ),
    }).cuadros.find((c) => c.figura === "18.4.2")!.filas[0];
    expect(tri.celdas.fase).toBe("R-S-T");
  });

  it("sin alimentador declarado, la figura 18.4.5 va sin filas", () => {
    expect(cuadrosAnexo184({ audit }).resumenAlimentadores.filas).toEqual([]);
  });
});

describe("totales y resumen", () => {
  it("la fila TOTAL del 18.4.1 suma centros y potencia", () => {
    const { cuadros } = cuadrosAnexo184({
      audit: auditar([
        circuito("Luz", "ALUMBRADO", { centrosPort: 6, powerWatts: 800 }),
        circuito("Ench", "ENCHUFES", { centrosEnch: 7, powerWatts: 1750 }),
      ]),
    });
    expect(cuadros.find((c) => c.figura === "18.4.1")!.total).toEqual({
      totalCentros: "13",
      potenciaW: "2550",
    });
  });

  it("el resumen 18.4.4 es exigible solo con más de un cuadro (6.3.17)", () => {
    const uno = cuadrosAnexo184({
      audit: auditar([circuito("Luz", "ALUMBRADO")]),
    });
    expect(uno.resumenCargas.exigible).toBe(false);

    const dos = cuadrosAnexo184({
      audit: auditar([
        circuito("Luz", "ALUMBRADO"),
        circuito("Bomba", "FUERZA"),
      ]),
    });
    expect(dos.resumenCargas.exigible).toBe(true);
    expect(dos.resumenCargas.bloques.map((b) => b.tablero)).toEqual([
      "T.D.A.",
      "T.D.F.",
      "T.D.C.",
    ]);
    expect(dos.resumenCargas.bloques[1].etiquetaCantidad).toBe(
      "CANTIDAD MOTORES U OTROS",
    );
    expect(dos.resumenCargas.potenciaTotalKw).toBeCloseTo(2, 6);
  });

  it("con alimentador declarado, la figura 18.4.5 trae su fila", () => {
    const { resumenAlimentadores } = cuadrosAnexo184({
      audit: auditar([circuito("Luz", "ALUMBRADO")]),
      alimentador: {
        desde: "Empalme",
        hasta: "TDA-1",
        seccionFaseMm2: 4,
        seccionNeutroMm2: 4,
        seccionPEMm2: 4,
        tipoAislacion: "H07Z1-K",
        largoM: 12,
        potenciaKw: 1,
        proteccionA: 25,
        caidaV: 1.2,
      },
    });
    expect(resumenAlimentadores.filas).toHaveLength(1);
    const f = resumenAlimentadores.filas[0];
    expect(f).toMatchObject({ hasta: "TDA-1", largo: "12.0", vp: "1.20" });
    // El ducto no se declaró: no se inventa.
    expect(f.ducto).toBe(POR_DECLARAR);
  });
});

describe("memoria PDF: dibuja los cuadros desde la misma función", () => {
  const generar = (circuits: RICCircuitInput[]) =>
    new ElectricalMemoGenerator().generate({
      projectName: "Obra",
      clientName: "Cliente",
      location: { lat: "Sin registro", lng: "Sin registro", address: "Calle 1" },
      date: "2026-10-31",
      auditResult: auditar(circuits),
      bomData: [],
      hallazgosRIC: [],
      tablerosAnexo184: { tda: "TDA-1" },
    });

  it("imprime los rótulos del anexo y la designación declarada", async () => {
    const texto = await textoDelPdf(
      generar([
        circuito("Luz", "ALUMBRADO", { centrosPort: 6 }),
        circuito("Bomba", "FUERZA", { motorHp: 2 }),
      ]),
    );
    expect(texto).toContain("CUADRO DE CARGAS DE ALUMBRADO (FIGURA 18.4.1)");
    expect(texto).toContain("CUADRO DE CARGAS DE FUERZA (FIGURA 18.4.2)");
    expect(texto).toContain("CUADRO RESUMEN DE CARGAS (FIGURA 18.4.4)");
    expect(texto).toContain("TOTAL CENTROS");
    expect(texto).toContain("MOTOR N°");
    expect(texto).toContain("TDA-1");
  });

  it("no imprime un «Motor N° 1» que nadie declaró", async () => {
    const texto = await textoDelPdf(generar([circuito("Bomba", "FUERZA")]));
    expect(texto).toContain("Por declarar");
  });

  it("sin circuitos lo dice, en vez de dibujar cuadros vacíos", async () => {
    const texto = await textoDelPdf(generar([]));
    expect(texto).toMatch(/no se ha definido el cuadro de cargas/i);
  });

  it("encabezados de 2 filas: cada rótulo aparece sin repeticiones ni concatenaciones pegadas", async () => {
    const alim = ElectricalEngine.calculateFeeder({
      tipoEdificio: "VIVIENDA",
      potenciaTotalW: 4000,
      potenciaFuerzaW: 1500,
      longitudM: 15,
      fases: 1,
      temperaturaAmbC: 30,
      numCondDucto: 2,
    });
    const memo = new ElectricalMemoGenerator().generate({
      projectName: "Obra Completa Anexo 18.4",
      clientName: "Mandante Demo",
      location: { lat: "-33.45", lng: "-70.60", address: "Av. Industrial 100" },
      date: "2026-10-31",
      auditResult: auditar([
        circuito("Luz 1", "ALUMBRADO", { centrosPort: 6, powerWatts: 800 }),
        circuito("Bomba 1", "FUERZA", { motorHp: 2, powerWatts: 1500 }),
        circuito("Clima 1", "CLIMATIZACION", { centrosEnch: 2, powerWatts: 1700 }),
      ]),
      alimentadorLargoM: 15,
      alimentadorData: {
        ...alim,
        tipoEdificio: "VIVIENDA",
        potenciaTotalW: 4000,
        fases: 1,
      },
      bomData: [],
      hallazgosRIC: [],
      tablerosAnexo184: { tda: "TDA-P", tdf: "TDF-P", tdc: "TDC-P" },
    });

    const texto = await textoDelPdf(memo);

    // 1. Cero concatenaciones pegadas o duplicadas en el texto
    expect(texto).not.toMatch(/CANALIZACI[OÓ]NCANALIZACI[OÓ]N/i);
    expect(texto).not.toMatch(/PROTECCIONESPROTECCIONES/i);
    expect(texto).not.toMatch(/POTENCIAPOTENCIA/i);
    expect(texto).not.toMatch(/PARTIDAPARTIDA/i);
    expect(texto).not.toMatch(/CONDUCTORESCONDUCTORES/i);

    // 2. Títulos de figuras presentes
    expect(texto).toContain("CUADRO DE CARGAS DE ALUMBRADO (FIGURA 18.4.1)");
    expect(texto).toContain("CUADRO DE CARGAS DE FUERZA (FIGURA 18.4.2)");
    expect(texto).toContain("CUADRO DE CARGAS DE CALEFACCION (FIGURA 18.4.3)");
    expect(texto).toContain("CUADRO RESUMEN DE CARGAS (FIGURA 18.4.4)");
    expect(texto).toContain("CUADRO DE RESUMEN DE ALIMENTADORES (FIGURA 18.4.5)");

    // 3. Rótulos de columnas específicas en 18.4.2
    expect(texto).toContain("TAB. DE COMANDOS PROTEC.");
    expect(texto).toContain("MOTOR N°");
    expect(texto).toContain("IN A");
    expect(texto).toContain("DIRECTA");
    expect(texto).toContain("INDIRECTA");

    // 4. Rótulos de columnas en 18.4.5
    expect(texto).toContain("ALIMENTADOR O SUB ALIMENTADOR");
    expect(texto).toContain("CONDUCTORES");
    expect(texto).toContain("TIPO AISLACION");
    expect(texto).toContain("LONG. (MTS)");
    expect(texto).toContain("POTENCIA (KW)");
    expect(texto).toContain("PROTECCION ASIGNADA (A)");
    expect(texto).toContain("Vp (V)".toUpperCase());

    // 5. Rótulos de 18.4.4
    expect(texto).toContain("T.D.A.");
    expect(texto).toContain("T.D.F.");
    expect(texto).toContain("T.D.C.");
    expect(texto).toContain("CANTIDAD CTOS.");
    expect(texto).toContain("CANTIDAD MOTORES U OTROS");
  });
});
