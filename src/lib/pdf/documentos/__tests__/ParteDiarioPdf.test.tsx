import React from "react";
import { describe, expect, it } from "vitest";
import { renderToBuffer } from "@react-pdf/renderer";
import pdfParse from "pdf-parse";
import { ParteDiarioPdf, type ParteDiarioPdfSnapshot } from "../ParteDiarioPdf";
import { normalizarIdPdf } from "@/lib/domain/obra/pdfDeterminista";

const empresa = { nombre: "Constructora de Prueba SpA", rut: "76.123.456-7" };
const base: ParteDiarioPdfSnapshot = {
  numero: 17,
  fecha: "2026-10-22",
  proyecto: { nombre: "Obra de prueba" },
  asistencia: [],
  avance: [],
  clima: { condicion: null, novedades: [], fotos: [] },
};

describe("ParteDiarioPdf", () => {
  it("marca el borrador y muestra Sin registro en las secciones vacías", async () => {
    const pdf = await renderToBuffer(
      <ParteDiarioPdf parte={{ ...base, borrador: true }} empresa={empresa} />,
    );
    const texto = (await pdfParse(pdf)).text.replace(/\s+/g, " ");
    expect(texto).toContain("BORRADOR");
    expect(texto.match(/Sin registro/g)?.length).toBeGreaterThanOrEqual(4);
    expect(pdf.subarray(0, 5).toString()).toBe("%PDF-");
  }, 60_000);

  it("incluye firma real, RUT, cargo y hash en un parte cerrado", async () => {
    const parte: ParteDiarioPdfSnapshot = {
      ...base,
      cerradoPor: {
        nombre: "Rosa Test",
        rut: "12.345.678-5",
        cargo: "ITO",
        cerradoEn: "2026-10-22T21:00:00.000Z",
      },
      contenidoSha256: "a".repeat(64),
    };
    const texto = (
      await pdfParse(
        await renderToBuffer(
          <ParteDiarioPdf parte={parte} empresa={empresa} />,
        ),
      )
    ).text.replace(/\s+/g, " ");
    expect(texto).toContain("Rosa Test");
    expect(texto).toContain("12.345.678-5");
    expect(texto).toContain("ITO");
    expect(texto).toContain("a".repeat(64));
  }, 60_000);

  it("produce bytes idénticos para un mismo snapshot cerrado", async () => {
    const parte: ParteDiarioPdfSnapshot = {
      ...base,
      cerradoPor: {
        nombre: "Rosa Test",
        rut: "12.345.678-5",
        cargo: "ITO",
        cerradoEn: "2026-10-22T21:00:00.000Z",
      },
      contenidoSha256: "b".repeat(64),
    };
    const primero = normalizarIdPdf(
      await renderToBuffer(<ParteDiarioPdf parte={parte} empresa={empresa} />),
    );
    const segundo = normalizarIdPdf(
      await renderToBuffer(<ParteDiarioPdf parte={parte} empresa={empresa} />),
    );
    expect(segundo.equals(primero)).toBe(true);
  }, 60_000);

  it("imprime la hora de cierre en hora de Chile y no el ISO en UTC", async () => {
    const parte: ParteDiarioPdfSnapshot = {
      ...base,
      cerradoPor: {
        nombre: "Rosa Test",
        rut: "12.345.678-5",
        cargo: "ITO",
        // 22:15 del 22-oct en Chile (UTC-3)
        cerradoEn: "2026-10-23T01:15:00.000Z",
      },
      contenidoSha256: "c".repeat(64),
    };
    const texto = (
      await pdfParse(await renderToBuffer(<ParteDiarioPdf parte={parte} empresa={empresa} />))
    ).text.replace(/\s+/g, " ");
    expect(texto).not.toContain("2026-10-23T01:15");
    // Día 22 (Chile) y no 23 (UTC); la hora con el formato del producto.
    expect(texto).toMatch(/Fecha y hora: 22-10-26, 10:15/);
  }, 60_000);
});
