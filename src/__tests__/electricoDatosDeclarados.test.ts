/**
 * Coordenadas, resistencia de puesta a tierra y resistividad: si el
 * proyectista no las declara, ni el JSON del e-Declarador ni la memoria las
 * rellenan con 0, 20 Ω o 100 Ω·m (antes salían como si fueran mediciones).
 */
import { describe, expect, it } from "vitest";
import { casoEjemploHabitacional } from "@/lib/electrico/propuestaCircuitos";
import { ElectricalEngine } from "@/lib/engines/electric";
import { entradaTableroDesdeFilas, type CircuitRow } from "@/hooks/useElectricalState";
import { SecDeclaradorCompiler } from "@/lib/services/sec/SecDeclaradorCompiler";
import { ElectricalMemoGenerator } from "@/lib/services/pdf/generators/ElectricalMemoGenerator";
import type { ProyectoActivo } from "@/hooks/useProyectoActivo";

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
  return (await pdfParse(buffer)).text.replace(/\s+/g, " ").toUpperCase();
}

function auditoria() {
  const rows: CircuitRow[] = casoEjemploHabitacional().map((r) => {
    const { propuesta: _p, ...resto } = r;
    void _p;
    return resto;
  });
  return ElectricalEngine.auditTablero(entradaTableroDesdeFilas(rows).engineInput);
}

const proyecto = { id: "p1", nombre: "Obra", cliente: "Cliente" } as unknown as ProyectoActivo;

describe("JSON e-Declarador: sin dato declarado, sin dato inventado", () => {
  const audit = auditoria();

  it("sin coordenadas: lat/lng null y advertencia (no 0,0)", () => {
    const j = SecDeclaradorCompiler.compile(proyecto, audit, {});
    const c = j.geolocalizacion_predial.coordenadas_wgs84 as { lat: number | null; lng: number | null; observacion?: string };
    expect(c.lat).toBeNull();
    expect(c.lng).toBeNull();
    expect(c.observacion).toMatch(/sin declarar/i);
  });

  it("con coordenadas las conserva", () => {
    const j = SecDeclaradorCompiler.compile(proyecto, audit, { coordenadasWgs84: { lat: -33.45, lng: -70.66 } });
    expect(j.geolocalizacion_predial.coordenadas_wgs84).toEqual({ lat: -33.45, lng: -70.66 });
  });

  it("sin medición de tierra: resistencia, método y veredicto son null", () => {
    const t = SecDeclaradorCompiler.compile(proyecto, audit, {}).sistema_puesta_a_tierra;
    expect(t.resistencia_medida_ohms).toBeNull();
    expect(t.metodo_medicion).toBeNull();
    expect(t.cumple_normativa).toBeNull();
    expect(t.observacion).toMatch(/falta medici/i);
  });

  it("con medición declarada no dice «Conforme» y exige verificar", () => {
    const t = SecDeclaradorCompiler.compile(proyecto, audit, { puestaTierraOhms: 12 }).sistema_puesta_a_tierra;
    expect(t.resistencia_medida_ohms).toBe(12);
    expect(t.cumple_normativa).toBe(true);
    expect(t.observacion).not.toBe("Conforme");
    expect(t.observacion).toMatch(/verificar/i);
    expect(
      SecDeclaradorCompiler.compile(proyecto, audit, { puestaTierraOhms: 35 }).sistema_puesta_a_tierra.cumple_normativa,
    ).toBe(false);
  });
});

describe("memoria PDF: puesta a tierra sin valores inventados", () => {
  const base = () => ({
    projectName: "Obra",
    clientName: "Cliente",
    location: { lat: "Sin registro", lng: "Sin registro", address: "Calle 1" },
    date: "2026-10-30",
    auditResult: auditoria(),
    bomData: [],
    hallazgosRIC: [],
  });

  it("sin sptData queda PENDIENTE y no imprime resistividad ni ohmios", async () => {
    const t = await textoDelPdf(new ElectricalMemoGenerator().generate(base()));
    expect(t).toContain("PENDIENTE");
    expect(t).not.toMatch(/100 ohm/i);
    expect(t).toContain("SIN REGISTRO");
  });

  it("con resistencia declarada y sin resistividad, no inventa la resistividad", async () => {
    const t = await textoDelPdf(
      new ElectricalMemoGenerator().generate({
        ...base(),
        sptData: { tipo: "Malla", resistenciaEsperada: 12 },
      }),
    );
    expect(t).toMatch(/resistividad del terreno no se registr/i);
    expect(t).toMatch(/declarado por el proyectista: 12/i);
    expect(t).not.toMatch(/resistividad del terreno declarada/i);
  });
});
