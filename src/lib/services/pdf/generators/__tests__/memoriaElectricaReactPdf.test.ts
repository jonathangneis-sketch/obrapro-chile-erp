/**
 * Test de verificación integral de la Memoria Explicativa Eléctrica en @react-pdf/renderer:
 *   - "Pág. X de Y" presente en todas las páginas.
 *   - Aviso permanente "BORRADOR TÉCNICO · no es e-Declarador · verificar en sec.cl" en todas las páginas.
 *   - Sin valores inventados cuando faltan datos en el payload ("Sin registro" / "Por declarar").
 *   - Caso completo de vivienda de muestra 72 m² (4 circuitos).
 */
import { describe, expect, it } from "vitest";
import { ElectricalMemoGenerator, type ElectricalMemoPayload } from "../ElectricalMemoGenerator";
import { ElectricalEngine, type RICCircuitInput } from "@/lib/engines/electric";
import { AVISO_BORRADOR_CORTO } from "@/lib/electrico/avisoBorrador";
import { casoEjemploHabitacional } from "@/lib/electrico/propuestaCircuitos";
import { entradaTableroDesdeFilas } from "@/hooks/useElectricalState";
import { existsSync, writeFileSync } from "node:fs";
import { join } from "node:path";

async function parsearPdf(doc: any) {
  const buffer = Buffer.from(await doc.output("arraybuffer"));
  const pdfParse = (await import("pdf-parse")).default;
  const resultado = await pdfParse(buffer);
  return {
    resultado,
    buffer,
    numpages: resultado.numpages,
    texto: resultado.text,
    textoMayusc: resultado.text.toUpperCase(),
  };
}

describe("Memoria Explicativa Eléctrica (react-pdf) — Verificación de Marca y Honestidad", () => {
  it("incluye Pág. X de Y y aviso de borrador en todas las páginas, y no inventa datos faltantes", async () => {
    const filas = casoEjemploHabitacional().map((r) => {
      const { propuesta: _p, ...resto } = r;
      void _p;
      return resto;
    });
    const { engineInput } = entradaTableroDesdeFilas(filas);
    const audit = ElectricalEngine.auditTablero(engineInput);
    const alim = ElectricalEngine.calculateFeeder({
      tipoEdificio: "VIVIENDA",
      potenciaTotalW: audit.potenciaTotalWatts,
      potenciaFuerzaW: 1500,
      longitudM: 12,
      fases: 1,
      temperaturaAmbC: 30,
      numCondDucto: 2,
    });

    const payload: ElectricalMemoPayload = {
      projectName: "Vivienda 72 m2 — Casa de Muestra",
      clientName: "Propietario Demo",
      location: { lat: "-33.45", lng: "-70.60", address: "Av. Las Parcelas 1234" },
      date: "2026-10-31",
      auditResult: audit,
      alimentadorLargoM: 12,
      alimentadorData: {
        ...alim,
        tipoEdificio: "VIVIENDA",
        potenciaTotalW: audit.potenciaTotalWatts,
        fases: 1,
      },
      bomData: [],
      hallazgosRIC: [],
    };

    const generator = new ElectricalMemoGenerator();
    const doc = generator.generate(payload);
    const { buffer, numpages, textoMayusc } = await parsearPdf(doc);

    expect(numpages).toBeGreaterThanOrEqual(4);

    // 1. Aviso de borrador presente en todas las páginas
    const avisoUpper = AVISO_BORRADOR_CORTO.toUpperCase();
    const matchesAviso = textoMayusc.split(avisoUpper).length - 1;
    expect(matchesAviso).toBeGreaterThanOrEqual(numpages);

    // 2. Numeración de página Pág. X de Y en todas las páginas
    // Cada página incluye la expresión "PÁG. [N] DE [TOTAL]"
    const matchesPagina = textoMayusc.split("PÁG.").length - 1;
    expect(matchesPagina).toBeGreaterThanOrEqual(numpages);
    expect(textoMayusc).toContain(`DE ${numpages}`);

    // 3. Honestidad de datos: sin datos de instalador o SPT, dice "Sin registro" / "Por declarar" / "PENDIENTE"
    expect(textoMayusc).toContain("SIN REGISTRO");
    expect(textoMayusc).toContain("PENDIENTE");
    expect(textoMayusc).not.toMatch(/100 OHM/);
    expect(textoMayusc).not.toMatch(/6KA|10KA/);

    // 4. Escribir archivo de muestra para inspección visual
    const rutaMuestra = join(process.cwd(), "public", "Memoria_Explicativa_Muestra_72m2.pdf");
    try {
      if (!existsSync(rutaMuestra) || process.env.GENERAR_MUESTRA_PDF === "1") {
        writeFileSync(rutaMuestra, buffer);
      }
    } catch {
      // Si public no existe o permiso restringido, escribir en carpeta temporal
    }
  });
});

