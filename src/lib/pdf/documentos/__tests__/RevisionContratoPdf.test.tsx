import { describe, expect, it } from "vitest";
import React from "react";
import { renderToBuffer } from "@react-pdf/renderer";
import { extraerPaginasPdf } from "@/lib/ai/asistentes/documentos";
import { revisionDePrueba as revision } from "@/lib/domain/asistentes/contratos/__tests__/fixtureRevision";
import type { RevisionContrato } from "@/lib/domain/asistentes/contratos/tipos";
import { RevisionContratoPdf } from "../RevisionContratoPdf";

const empresa = { nombre: "Constructora Demo SpA", rut: "76.123.456-7" };

const textoDe = async (rev: RevisionContrato) => {
  const buf = await renderToBuffer(<RevisionContratoPdf empresa={empresa} obraNombre="Hospital Regional" revision={rev} />);
  const paginas = await extraerPaginasPdf(buf);
  return { buf, texto: paginas.map((p) => p.texto).join("\n").replace(/\s+/g, " ") };
};

describe("RevisionContratoPdf", () => {
  it("renderiza un PDF válido con la marca, los avisos y las citas marcadas", async () => {
    const { buf, texto } = await textoDe(revision());
    expect(buf.subarray(0, 5).toString()).toBe("%PDF-");
    expect(buf.length).toBeGreaterThan(8_000);
    expect(texto).toContain("Constructora Demo SpA");
    expect(texto.toLowerCase()).toContain("informe de revisión de contrato");
    expect(texto).toContain("no es asesoría legal");
    expect(texto).toContain("Generado con ayuda de IA");
    expect(texto).toContain("Documento emitido con ObraPro");
    expect(texto).toContain("NO VERIFICADA");
    expect(texto).toContain("VERIFICADA");
    expect(texto).toContain("Documento no emitido");
    // El impacto sale del cálculo del código: 5 por mil de $100.000.000 = $500.000 por día; tope $10.000.000.
    expect(texto).toContain("$500.000");
    expect(texto).toContain("$10.000.000");
    // Documento escaneado excluido y declarado.
    expect(texto).toContain("NO analizado");
    expect(texto.toLowerCase()).toContain("no está en los documentos");
    // Conflicto con ambos lados.
    expect(texto).toContain("LADO A");
    expect(texto).toContain("LADO B");
    // El producto no nombra al proveedor del modelo.
    expect(texto).not.toMatch(/gemini|claude|gpt|modelo-x/i);
  }, 90_000);

  it("los riesgos descartados no se imprimen y se declara cuántos", async () => {
    const rev = revision();
    rev.riesgos = rev.riesgos!.map((r) => (r.titulo.includes("inventada") ? { ...r, estado: "descartado" as const } : r));
    const { texto } = await textoDe(rev);
    expect(texto).not.toContain("Cláusula de cita inventada");
    expect(texto).toContain("1 riesgo(s) descartado(s)");
  }, 90_000);

  it("una revisión sin analizar solo lista documentos y lo dice", async () => {
    const { texto } = await textoDe({
      id: "rev_2", proyectoId: "p1", titulo: "Sin analizar", estado: "borrador", analizada: false,
      documentos: revision().documentos.slice(0, 1), creadoPor: "u1", creadoEn: "2026-10-14T10:00:00.000Z", actualizadoEn: "2026-10-14T10:00:00.000Z",
    });
    expect(texto).toContain("Sin análisis");
    expect(texto.toLowerCase()).not.toContain("riesgos para el contratista");
  }, 90_000);

  it("emitido no lleva el aviso de documento no emitido", async () => {
    const { texto } = await textoDe(revision({ estado: "emitido" }));
    expect(texto).not.toContain("Documento no emitido");
    expect(texto).toContain("Emitido");
  }, 90_000);
});
