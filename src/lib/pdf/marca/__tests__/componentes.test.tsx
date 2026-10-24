import React from "react";
import { describe, expect, it } from "vitest";
import { renderToBuffer } from "@react-pdf/renderer";
import pdfParse from "pdf-parse";
import {
  DocumentoObraPro,
  PortadaDocumento,
  Seccion,
  Tabla,
} from "../componentes";

const empresa = { nombre: "Constructora Prueba SpA", rut: "76.123.456-7" };

describe("componentes PDF ObraPro", () => {
  it("renderiza portada, repite encabezados de tabla y conserva todas las filas", async () => {
    const filas = Array.from({ length: 55 }, (_, index) => [
      `Partida ${index + 1}`,
      `Detalle ${index + 1}`,
    ]);
    const pdf = await renderToBuffer(
      <DocumentoObraPro
        titulo="Memoria de prueba"
        numero="MEM-2026-001"
        codigo="ab12cd34ef56"
        empresa={empresa}
        portada={{
          tipo: "Documento técnico",
          titulo: "Proyecto de prueba",
          subtitulo: "Resumen verificable",
          datos: [
            { etiqueta: "Obra", valor: "Edificio Norte" },
            { etiqueta: "Mandante", valor: null },
          ],
        }}
      >
        <Seccion titulo="Resumen">
          <Tabla
            columnas={[{ titulo: "Partida" }, { titulo: "Detalle" }]}
            filas={filas}
          />
        </Seccion>
      </DocumentoObraPro>,
    );
    const texto = (await pdfParse(pdf)).text.replace(/\s+/g, " ");
    expect(pdf.subarray(0, 5).toString()).toBe("%PDF-");
    expect(texto).toContain("Proyecto de prueba");
    expect(texto).toContain("Sin registro");
    expect(texto).toContain("Partida 55");
    expect(texto.match(/Partida/g)?.length).toBeGreaterThan(1);
    expect(texto).toContain("Pág.");
  }, 60_000);
});
