/**
 * RIDAA Art. 52 b.e — el cuadro por tramos declarado llega al PDF (cap. 4.1)
 * con sus pendientes; sin cuadro, el capítulo no aparece.
 */
import { describe, expect, it } from "vitest";
import type { jsPDF } from "jspdf";
import { SanitarioMemoGenerator } from "../SanitarioMemoGenerator";
import type { SanitarioMemoPayload } from "../SanitarioMemoGenerator";
import {
  calcularCuadroDesdeEstado,
  estadoCuadroInicial,
  filaCuadroVacia,
} from "@/lib/sanitario/ridaa";

async function textoDelPdf(doc: { output: (type: string) => Promise<ArrayBuffer | Blob | Buffer> | ArrayBuffer }): Promise<string> {
  const out = await doc.output("arraybuffer");
  const buffer = Buffer.isBuffer(out) ? out : Buffer.from(out as ArrayBuffer);
  const pdfParse = (await import("pdf-parse")).default;
  return (await pdfParse(buffer)).text;
}

const BASE: SanitarioMemoPayload = {
  projectName: "Proyecto de prueba",
  clientName: "Mandante",
  location: { lat: "-33.4", lng: "-70.6", address: "Calle 1" },
  date: "29-10-2026",
  bomData: [],
};

function cuadro() {
  const e = estadoCuadroInicial();
  e.origen = { nodo: "1", cotaTerrenoM: "100", presionMca: "20" };
  e.tramos = [
    { ...filaCuadroVacia("T1", "1", "2"), longitudRealM: "10", gastoDisenoLmin: "20", diametroInteriorMm: "19.94", cotaTerrenoHastaM: "100" },
  ];
  return calcularCuadroDesdeEstado(e).resultado;
}

describe("SanitarioMemoGenerator — cuadro por tramos (Art. 52 b.e)", () => {
  it("con cuadro: imprime el capítulo 4.1 y el pendiente de la NCh 2485 (matriz)", async () => {
    const texto = await textoDelPdf(new SanitarioMemoGenerator().generate({ ...BASE, cuadroTramos: cuadro() }));
    expect(texto).toContain("4.1");
    expect(texto).toContain("ART. 52 B.E");
    expect(texto).toContain("NCh 2485");
    expect(texto).toContain("VERIFICAR");
    expect(texto).not.toMatch(/Resultado: CUMPLE/);
  });

  it("sin cuadro: no aparece el capítulo 4.1", async () => {
    const texto = await textoDelPdf(new SanitarioMemoGenerator().generate({ ...BASE, cuadroTramos: null }));
    expect(texto).not.toContain("ART. 52 B.E");
  });
});
