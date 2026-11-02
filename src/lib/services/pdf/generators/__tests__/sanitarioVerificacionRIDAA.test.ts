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

  it("vuelca los tramos de agua potable, alcantarillado y cámaras cuando se entregan los resultados", async () => {
    const doc = new SanitarioMemoGenerator().generate({
      ...BASE,
      redAPResult: {
        method: "EQUIVALENT_LENGTH",
        qmpResult: {
          qmp: 24.5,
          sumQI: 42,
          formulaQMP: 24.5,
          top2QI: 20,
          excepcion: "FORMULA",
        },
        medidorJmapMm: 19,
        tramoResults: [
          {
            tramo: {
              id: "t1",
              nombre: "Tramo AP-1",
              longitudM: 8.5,
              diametroInteriorMm: 16.2,
              material: "PPR",
              qmpLmin: 24.5,
              cotaOrigen: 0,
              cotaDestino: 0,
              esInterior: true,
              fittings: [],
            },
            headLoss: {
              velocidadMs: 1.25,
              longitudEfectiva: 12.75,
              jTuberiaMcaM: 0.045,
              jTuberia: 0.573,
              jSingular: 0,
              hfTotal: 0.573,
            },
            presionFinalMca: 14.42,
            isVelocidadOk: true,
            isPresionOk: true,
            isValid: true,
            warnings: [],
          },
        ],
        isValid: true,
        warnings: [],
      },
      sewerResults: [
        {
          tramo: {
            id: "st1",
            nombre: "CI-1 - CI-2",
            longitudM: 12.0,
            pendientePercent: 3.0,
            diametroMm: 110,
            uehAcumuladas: 10,
            cotaTerrenoOrigen: 100,
            cotaTerrenoDestino: 99.5,
          },
          capacidadUEH: 180,
          velocidadEstimadaMs: 0.95,
          isCapacidadOk: true,
          isVelocidadOk: true,
          isValid: true,
          warnings: [],
        },
      ],
      camaraResults: [
        {
          camara: {
            id: "ci1",
            nombre: "CI-1",
            cotaTerreno: 100,
            pendientePercent: 3.0,
            longitudM: 12.0,
            diametroColectorMm: 110,
          },
          cotaRadierEntrada: 99.2,
          cotaRadierSalida: 99.18,
          alturaMm: 820,
          isValid: true,
          warnings: [],
        },
      ],
    });

    const texto = await textoDelPdf(doc);
    expect(texto).toContain("AP-1");
    expect(texto).toContain("CI-1");
    expect(texto).toContain("CI-2");
    expect(texto).not.toContain("Sin tramos de agua potable registrados.");
    expect(texto).not.toContain("Sin tramos de alcantarillado registrados.");
    expect(texto).not.toContain("Sin cámaras de inspección registradas.");
  });
});
