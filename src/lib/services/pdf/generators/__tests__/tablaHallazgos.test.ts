/**
 * Parte D — los hallazgos normativos llegan al PDF que se firma.
 *
 * El punto de este test no es la maquetación: es que el documento que va al
 * ITO, a la DOM o a la SEC diga lo mismo que la pantalla. Si el proyecto NO
 * cumple, el PDF lo dice; y si no hay verificación registrada, el PDF no
 * afirma cumplimiento.
 */
import { describe, expect, it } from "vitest";
import { jsPDF } from "jspdf";
import { renderTablaHallazgos } from "../tablaHallazgos";
import { ElectricalMemoGenerator } from "../ElectricalMemoGenerator";
import type { HallazgoRIC } from "@/lib/electrico/pliegos/verificador";

interface DocPdfSalida {
  output(tipo: string): Promise<ArrayBuffer | Blob | Buffer> | ArrayBuffer | Buffer | string;
}

/** Extrae el texto de un PDF generado con jsPDF o react-pdf. */
async function textoDelPdf(doc: DocPdfSalida): Promise<string> {
  const out = await doc.output("arraybuffer");
  const buffer = Buffer.isBuffer(out)
    ? out
    : out instanceof ArrayBuffer
      ? Buffer.from(out)
      : Buffer.from(await (out as Blob).arrayBuffer());
  const pdfParse = (await import("pdf-parse")).default;
  const resultado = await pdfParse(buffer);
  return resultado.text;
}

const HALLAZGOS: HallazgoRIC[] = [
  {
    id: "ric-03-demo",
    pliego: "RIC N°03",
    numeral: "3.1.2",
    severidad: "bloqueante",
    estado: "incumple",
    exigencia: "Demanda de alimentador",
    detalle: "La demanda instalada supera la admitida por el empalme.",
  },
  {
    id: "ric-06-demo",
    pliego: "RIC N°06",
    numeral: "6.2.1",
    severidad: "advertencia",
    estado: "cumple",
    exigencia: "Puesta a tierra de servicio",
    detalle: "Resistencia dentro del limite.",
  },
];

describe("renderTablaHallazgos", () => {
  it("imprime las filas y devuelve la posicion vertical final", () => {
    const doc = new jsPDF();
    const y = renderTablaHallazgos(doc, {
      titulo: "Detalle",
      headers: ["Pliego", "Estado"],
      filas: [
        ["RIC N°03", "NO CUMPLE"],
        ["RIC N°06", "CUMPLE"],
      ],
      columnaEstado: 1,
      y: 40,
    });
    expect(y).toBeGreaterThan(40);
  });

  it("con cero filas no inventa resultados: lo dice y no rompe", () => {
    const doc = new jsPDF();
    const y = renderTablaHallazgos(doc, {
      titulo: "Detalle",
      headers: ["Pliego", "Estado"],
      filas: [],
      y: 40,
    });
    // Sin hallazgos, la tabla no se dibuja: el helper deja el cursor avance
    // para que la seccion siga. El texto "Sin hallazgos registrados" se
    // comprueba en el PDF completo (generador electrico).
    expect(y).toBeGreaterThan(40);
  });
});

describe("ElectricalMemoGenerator — seccion de verificacion RIC", () => {
  it("lleva al PDF las filas que NO CUMPLEN, con pliego y numeral", async () => {
    const generator = new ElectricalMemoGenerator();
    const doc = generator.generate({
      projectName: "Obra de prueba",
      clientName: "Cliente",
      location: { lat: "-33.4", lng: "-70.6", address: "Sin calle" },
      date: "2026-10-22",
      auditResult: null,
      bomData: [],
      hallazgosRIC: HALLAZGOS,
    });

    const texto = await textoDelPdf(doc);
    expect(texto).toMatch(/verificaci[oó]n contra los pliegos/i);
    expect(texto).toContain("RIC N°03");
    expect(texto).toContain("3.1.2");
    expect(texto).toContain("NO CUMPLE");
  });

  it("sin verificacion registrada, el PDF NO afirma cumplimiento", async () => {
    const generator = new ElectricalMemoGenerator();
    const doc = generator.generate({
      projectName: "Obra de prueba",
      clientName: "Cliente",
      location: { lat: "-33.4", lng: "-70.6", address: "Sin calle" },
      date: "2026-10-22",
      auditResult: null,
      bomData: [],
      hallazgosRIC: [],
    });

    const texto = await textoDelPdf(doc);
    expect(texto).toMatch(/no\s+se\s+registr[oó]\s+una\s+verificaci[oó]n/i);
    expect(texto).toMatch(/no\s+afirma\s+cumplimiento\s+normativo/i);
  });
});
