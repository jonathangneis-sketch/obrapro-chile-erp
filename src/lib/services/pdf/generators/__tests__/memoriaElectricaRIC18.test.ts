/**
 * Memoria eléctrica (PDF) numerada según el contenido obligatorio de RIC N°18
 * 6.2 y con la caída acumulada (RIC N°03 5.1.3) y la cubicación (6.2.5)
 * calculadas desde el caso de la maqueta (vivienda 72 m², 4 circuitos).
 */
import { describe, expect, it } from "vitest";
import { ElectricalMemoGenerator } from "../ElectricalMemoGenerator";
import { ElectricalEngine, type RICCircuitInput } from "@/lib/engines/electric";

interface DocPdfSalida {
  output(tipo: string): Promise<ArrayBuffer | Blob | Buffer> | ArrayBuffer | Buffer | string;
}

async function textoDelPdf(doc: DocPdfSalida): Promise<string> {
  const out = await doc.output("arraybuffer");
  const buffer = Buffer.isBuffer(out)
    ? out
    : out instanceof ArrayBuffer
      ? Buffer.from(out)
      : Buffer.from(await (out as Blob).arrayBuffer());
  const pdfParse = (await import("pdf-parse")).default;
  // La memoria se imprime en minúsculas normales: se compara sin distinguir mayúsculas.
  return (await pdfParse(buffer)).text.toUpperCase();
}

const c = (
  id: string,
  type: RICCircuitInput["type"],
  powerWatts: number,
  lengthMeters: number,
): RICCircuitInput => ({
  id,
  name: id,
  type,
  powerWatts,
  lengthMeters,
  cantidadCentros: 1,
  location: "INTERIOR",
  phases: 1,
});

const audit = ElectricalEngine.auditTablero({
  id: "tda",
  name: "T.D.A.",
  phases: 1,
  circuits: [
    c("Alumbrado", "ALUMBRADO", 800, 18),
    c("Enchufes", "ENCHUFES", 1750, 16),
    c("Enchufes cocina", "ENCHUFES", 1500, 10),
    c("Bomba de agua", "INDUSTRIAL", 1500, 14),
  ],
});

function generar(alimentadorLargoM: number) {
  const alim = ElectricalEngine.calculateFeeder({
    tipoEdificio: "VIVIENDA",
    potenciaTotalW: 5550,
    potenciaFuerzaW: 1500,
    longitudM: alimentadorLargoM,
    fases: 1,
    temperaturaAmbC: 30,
    numCondDucto: 2,
  });
  const doc = new ElectricalMemoGenerator().generate({
    projectName: "Vivienda 72 m2",
    clientName: "Propietario",
    location: { lat: "-33.45", lng: "-70.6", address: "Sin calle" },
    date: "2026-10-29",
    auditResult: audit,
    bomData: [],
    alimentadorData: {
      ...alim,
      tipoEdificio: "VIVIENDA",
      potenciaTotalW: 5550,
      fases: 1,
    },
    hallazgosRIC: [],
  });
  return { doc, alim };
}

describe("Memoria eléctrica — numeración RIC N°18 6.2", () => {
  it("usa los numerales reales 6.2.2 a 6.2.6 y cubica desde los circuitos", async () => {
    const texto = await textoDelPdf(generar(12).doc);
    for (const numeral of [
      "6.2.2",
      "6.2.3.2.3",
      "6.2.3.2.5",
      "6.2.4",
      "6.2.5",
      "6.2.6",
    ]) {
      expect(texto).toContain(numeral);
    }
    expect(texto).not.toContain("CAPÍTULO 1");
    expect(texto).toContain("TABLA N°4.17");
    expect(texto).toContain("DISYUNTOR TERMOMAGNÉTICO 1×10 A");
    // Curva y poder de ruptura no están en el cuadro de cargas: no se suponen.
    expect(texto).not.toMatch(/6kA|10kA/);
    expect(texto).toContain("BOMBA DE AGUA");
  });

  it("caída acumulada: la conclusión sale del cálculo, no se afirma", async () => {
    const corto = generar(12);
    expect(corto.alim.voltageDropPct).toBeLessThan(3);
    const textoCorto = await textoDelPdf(corto.doc);
    // Peor circuito: Enchufes 1,0799 %; total = alimentador + 1,08 % ≤ 5 %.
    expect(textoCorto).toMatch(/PUNTO MÁS DESFAVORABLE: ENCHUFES/);
    expect(textoCorto).toMatch(/\(MÁX\. 5 %\): CUMPLE/);
  });

  it("alimentador 2,9 % + enchufes a 37 m (2,50 %) = 5,40 % → NO CUMPLE", async () => {
    const largo = ElectricalEngine.auditTablero({
      id: "tda",
      name: "T.D.A.",
      phases: 1,
      circuits: [c("Enchufes", "ENCHUFES", 1750, 37)],
    });
    // 2·37·8,8384·0,021/2,5 = 5,4939 V → 2,4972 % (tramo ≤ 3 %: cumple solo).
    expect(largo.circuitResults[0].voltageDropPercent).toBeCloseTo(2.4972, 3);
    const base = generar(12).alim;
    const doc = new ElectricalMemoGenerator().generate({
      projectName: "Caso caída acumulada",
      clientName: "Propietario",
      location: { lat: "-33.45", lng: "-70.6", address: "Sin calle" },
      date: "2026-10-29",
      auditResult: largo,
      bomData: [],
      alimentadorData: {
        ...base,
        voltageDropPct: 2.9,
        cumpleVDrop: true,
        tipoEdificio: "VIVIENDA",
        potenciaTotalW: 1750,
        fases: 1,
      },
      hallazgosRIC: [],
    });
    const texto = await textoDelPdf(doc);
    expect(texto).toMatch(/=\s*5\.40\s*%\s*\(MÁX\.\s*5\s*%\)\s*:\s*NO\s+CUMPLE/);
  });
});
