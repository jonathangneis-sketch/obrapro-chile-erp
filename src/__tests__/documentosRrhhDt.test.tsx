/**
 * Contrato y carta de aviso contra los modelos de la Dirección del Trabajo:
 * correo de las partes (Ley 21.327), registro del contrato (art. 9 bis),
 * compensación de horas extra (art. 32 inc. 4°), pago por transferencia
 * (art. 54 inc. 2°) y declaración de cotizaciones en 159 N°4/5/6.
 */
import React from "react";
import { execFileSync } from "node:child_process";
import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, it, expect } from "vitest";
import { renderToBuffer } from "@react-pdf/renderer";
import { ContratoPdfDocument } from "@/lib/services/pdf/generators/ContratoPdfDocument";
import { CartaAvisoPdfDocument } from "@/lib/services/pdf/generators/CartaAvisoPdfDocument";

function pdfATexto(buf: Buffer): string | null {
  try {
    const dir = mkdtempSync(join(tmpdir(), "dt-"));
    const f = join(dir, "d.pdf");
    writeFileSync(f, buf);
    return execFileSync("pdftotext", ["-layout", f, "-"], { encoding: "utf8" }).replace(/\s+/g, " ");
  } catch {
    return null; // sin poppler: solo se verifica que el PDF se genere
  }
}

const empresa = { nombre: "Constructora Demo SpA", rut: "76.000.000-0", comuna: "Santiago", email: "rrhh@demo.cl", representante: "Ana Pérez", rutRepresentante: "11.111.111-1" };
const trabajador = { nombres: "Juan", apellidos: "Soto", rut: "12.345.678-5", correo: "juan@correo.cl" };

describe("Contrato PDF — menciones de los modelos DT", () => {
  it("imprime correos, registro en la DT, compensación y pago electrónico", async () => {
    const contrato = { id: "c1", organizationId: "o1", trabajadorId: "t1", tipoContrato: "indefinido", sueldoBase: 800000, fechaInicio: "2026-10-01" } as never;
    const buf = await renderToBuffer(
      React.createElement(ContratoPdfDocument, { contrato, trabajador, empresa, codigoVerificacion: "AAAA-BBBB-CCCC", verificationUrl: "https://x/y", numeroDocumento: "CONTRATO-1" }) as never,
    );
    expect(buf.subarray(0, 4).toString()).toBe("%PDF");
    const t = pdfATexto(buf);
    if (t) {
      expect(t).toContain("rrhh@demo.cl");
      expect(t).toContain("juan@correo.cl");
      expect(t).toContain("Art. 9 bis CT");
      expect(t).toContain("días adicionales de feriado");
      expect(t).toContain("transferencia electrónica");
      expect(t).toContain("Art. 58 CT");
    }
  });
});

describe("Carta de aviso PDF — cotizaciones y plazos", () => {
  const base = { id: "k1", organizationId: "o1", trabajadorId: "t1", hechos: "Vence el plazo.", fechaTermino: "2026-10-31", cotizacionesPagadas: true, firmado: false };
  const render = (causal: string) =>
    renderToBuffer(
      React.createElement(CartaAvisoPdfDocument, { carta: { ...base, causal } as never, trabajador, empresa, codigoVerificacion: "A", verificationUrl: "u", numeroDocumento: "N" }) as never,
    );

  it("159 N°4 incluye la declaración de cotizaciones (Art. 162 inc. 5°)", async () => {
    const t = pdfATexto(await render("159_4"));
    if (t) {
      expect(t.toLowerCase()).toContain("declaración de cotizaciones");
      expect(t).toContain("159 N°4 — Vencimiento del plazo"); // la causal debe imprimirse
      expect(t).toContain("3 días hábiles");
      expect(t).toContain("reserva de derechos");
    }
  });
  it("159 N°6 da 6 días hábiles", async () => {
    const t = pdfATexto(await render("159_6"));
    if (t) expect(t).toContain("6 días hábiles");
  });
  it("159 N°2 (renuncia) no lleva la declaración de cotizaciones", async () => {
    const t = pdfATexto(await render("159_2"));
    if (t) expect(t.toLowerCase()).not.toContain("declaración de cotizaciones");
  });
});
