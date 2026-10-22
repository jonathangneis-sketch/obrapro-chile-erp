/**
 * Parte D, tramo sanitario — la verificación contra el RIDAA llega al PDF.
 *
 * Una memoria sanitaria firmada no puede callar un incumplimiento que la
 * pantalla sí muestra, ni afirmar cumplimiento si la verificación no se
 * ejecutó.
 */
import { describe, expect, it } from "vitest";
import type { jsPDF } from "jspdf";
import { SanitarioMemoGenerator } from "../SanitarioMemoGenerator";
import type { SanitarioMemoPayload } from "../SanitarioMemoGenerator";
import {
  verificarProyectoRIDAA,
  type ChequeoRIDAA,
} from "@/lib/sanitario/ridaa";

async function textoDelPdf(doc: jsPDF): Promise<string> {
  const buffer = Buffer.from(doc.output("arraybuffer"));
  const pdfParse = (await import("pdf-parse")).default;
  return (await pdfParse(buffer)).text;
}

const BASE: SanitarioMemoPayload = {
  projectName: "Proyecto de prueba",
  clientName: "Mandante",
  location: { lat: "-33.4", lng: "-70.6", address: "Calle 1" },
  date: "22-10-2026",
  bomData: [],
};

describe("SanitarioMemoGenerator — verificación RIDAA en el PDF", () => {
  it("vuelca los chequeos y deja visibles los «NO CUMPLE»", async () => {
    const chequeos: ChequeoRIDAA[] = verificarProyectoRIDAA({
      clase: 1,
      pisos: 1,
      abastecimiento: "MATRIZ",
      artefactos: [{ id: "inodoro", cantidad: 1 }],
      consumoMaxDiarioM3: 1,
      // Pendiente de 0,5 %: bajo el mínimo de 1 % del Art. 88.
      tramosAlcantarillado: [
        { nombre: "T1", diametroMm: 110, pendientePct: 0.5, uehAcumuladas: 4 },
      ],
    });
    expect(chequeos.some((c) => c.estado === "NO_CUMPLE")).toBe(true);

    const doc = new SanitarioMemoGenerator().generate({
      ...BASE,
      chequeosRIDAA: chequeos,
    });
    const texto = await textoDelPdf(doc);

    expect(texto).toContain("VERIFICACI");
    expect(texto).toContain("NO CUMPLE");
    expect(texto).toContain("Art. 88");
  });

  it("sin verificación NO afirma cumplimiento del RIDAA", async () => {
    const doc = new SanitarioMemoGenerator().generate({ ...BASE });
    const texto = await textoDelPdf(doc);

    expect(texto).toContain("no se ejecut");
    expect(texto).toContain("no acredita cumplimiento");
  });
});
