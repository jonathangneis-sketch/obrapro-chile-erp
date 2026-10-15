import { describe, expect, it } from "vitest";
import {
  agruparDocumentos,
  detalleDocumento,
  metaDocumento,
  periodosOrdenados,
  tieneCopiaDigital,
  tipoContratoTexto,
  tituloDocumento,
  unirDetalle,
  type DocumentoPortal,
} from "../modelo";

const doc = (parcial: Partial<DocumentoPortal>): DocumentoPortal => ({
  clave: "k",
  id: "i",
  categoria: "contrato",
  titulo: "Contrato de trabajo",
  detalle: null,
  fecha: null,
  fechaEtiqueta: "Inicio",
  estado: "disponible",
  firmadaEn: null,
  rutaFirma: null,
  rutaArchivo: null,
  enlace: null,
  nota: null,
  ...parcial,
});

describe("agruparDocumentos", () => {
  it("pone lo que espera firma solo en «Por firmar» y el resto en su sección", () => {
    const g = agruparDocumentos([
      doc({ clave: "c1", categoria: "contrato", estado: "por_firmar" }),
      doc({ clave: "c2", categoria: "contrato", estado: "firmado" }),
      doc({ clave: "f1", categoria: "finiquito", estado: "por_firmar" }),
      doc({ clave: "f2", categoria: "finiquito", estado: "firmado" }),
      doc({ clave: "s1", categoria: "seguridad" }),
      doc({ clave: "v1", categoria: "feriado" }),
      doc({ clave: "l1", categoria: "liquidacion", estado: "por_firmar" }),
    ]);
    expect(g.porFirmar.map((d) => d.clave)).toEqual(["c1", "f1", "l1"]);
    expect(g.contratos.map((d) => d.clave)).toEqual(["c2"]);
    expect(g.finiquitos.map((d) => d.clave)).toEqual(["f2"]);
    expect(g.seguridad.map((d) => d.clave)).toEqual(["s1"]);
    expect(g.feriado.map((d) => d.clave)).toEqual(["v1"]);
  });

  it("no repite en el centro de documentos una liquidación ya firmada (vive en Remuneraciones)", () => {
    const g = agruparDocumentos([doc({ categoria: "liquidacion", estado: "firmado" })]);
    expect(Object.values(g).flat()).toHaveLength(0);
  });
});

describe("textos de un documento", () => {
  it("la liquidación lleva su mes en el título y no repite el periodo como detalle", () => {
    const l = doc({ categoria: "liquidacion", titulo: "Liquidación de sueldo", detalle: "2026-09" });
    expect(tituloDocumento(l)).toBe("Liquidación de septiembre de 2026");
    expect(detalleDocumento(l)).toBeNull();
    expect(tituloDocumento(doc({ categoria: "liquidacion", titulo: "Liquidación de sueldo", detalle: "raro" }))).toBe("Liquidación de sueldo");
  });

  it("escribe las fechas en español y no escribe nada si no hay fecha válida", () => {
    expect(metaDocumento(doc({ fecha: "2026-03-03", estado: "disponible" }))).toEqual(["Inicio: 3 de marzo de 2026"]);
    expect(metaDocumento(doc({ fecha: "2026-03-03T12:00:00.000Z", estado: "firmado", firmadaEn: "2026-04-01T15:00:00.000Z" }))).toEqual([
      "Inicio: 3 de marzo de 2026",
      "Firmado el 1 de abril de 2026",
    ]);
    const roto = metaDocumento(doc({ fecha: "Invalid Date", firmadaEn: "no" , estado: "firmado" }));
    expect(roto).toEqual([]);
    expect(JSON.stringify(roto)).not.toContain("Invalid");
  });
});

describe("ayudas", () => {
  it("traduce el tipo de contrato y une detalles sin sobrantes", () => {
    expect(tipoContratoTexto("por_faena")).toBe("Por obra o faena");
    expect(tipoContratoTexto("otro_tipo")).toBe("otro tipo");
    expect(tipoContratoTexto("")).toBeNull();
    expect(unirDetalle("Indefinido", null, "Maestro", "")).toBe("Indefinido · Maestro");
    expect(unirDetalle(null, undefined, false)).toBeNull();
  });

  it("reconoce la copia digital de un contrato o finiquito", () => {
    expect(tieneCopiaDigital({ pdfStoragePath: "organizaciones/o/contratos/c.pdf" })).toBe(true);
    expect(tieneCopiaDigital({ urlDocumento: "https://x" })).toBe(true);
    expect(tieneCopiaDigital({ documentoUrl: "  " })).toBe(false);
    expect(tieneCopiaDigital({})).toBe(false);
  });

  it("ordena los periodos del más reciente al más antiguo, sin repetir ni aceptar basura", () => {
    expect(periodosOrdenados(["2026-01", "2026-09", "2026-09", "2025-12", "2026-13", "x", null, 5])).toEqual(["2026-09", "2026-01", "2025-12"]);
  });
});
