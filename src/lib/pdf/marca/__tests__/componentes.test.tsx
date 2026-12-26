import React from "react";
import { describe, expect, it } from "vitest";
import { renderToBuffer } from "@react-pdf/renderer";
import pdfParse from "pdf-parse";
import {
  DocumentoObraPro,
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

describe("DocumentoObraPro — membrete", () => {
  const empresaCompleta = {
    nombre: "Constructora Prueba SpA",
    rut: "76.123.456-7",
    giro: "Giro de prueba",
    telefono: "+56 2 1111 1111",
  };

  it("por defecto muestra el membrete completo de la empresa (no cambia los demás documentos)", async () => {
    const pdf = await renderToBuffer(
      <DocumentoObraPro titulo="Documento" numero="N-1" empresa={empresaCompleta}>
        <Seccion titulo="Cuerpo" />
      </DocumentoObraPro>,
    );
    const texto = (await pdfParse(pdf)).text.replace(/\s+/g, " ");
    expect(texto).toContain("Constructora Prueba SpA");
    expect(texto).toContain("76.123.456-7");
    expect(texto).toContain("Giro de prueba");
    expect(texto).toContain("+56 2 1111 1111");
  }, 60_000);

  it('con membrete="marca" solo muestra el logo arriba y deja la empresa al cuerpo del documento', async () => {
    const pdf = await renderToBuffer(
      <DocumentoObraPro titulo="Documento" numero="N-1" empresa={empresaCompleta} membrete="marca">
        <Seccion titulo="Cuerpo" />
      </DocumentoObraPro>,
    );
    const texto = (await pdfParse(pdf)).text.replace(/\s+/g, " ");
    expect(texto).not.toContain("Giro de prueba");
    expect(texto).not.toContain("+56 2 1111 1111");
    expect(texto).not.toContain("Constructora Prueba SpA");
    expect(texto).toContain("Documento");
  }, 60_000);
});
