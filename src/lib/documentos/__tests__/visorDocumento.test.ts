// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  abrirDocumento,
  cerrarDocumento,
  documentoEnVisor,
  registrarVisorMontado,
  reiniciarVisorParaPruebas,
  suscribirVisor,
  tipoVista,
} from "../visorDocumento";
import { tituloDesdeArchivo } from "@/lib/pdf/descargarPdf";

const pdf = () => new Blob(["%PDF-1.7"], { type: "application/pdf" });

afterEach(() => {
  reiniciarVisorParaPruebas();
  vi.restoreAllMocks();
});

describe("visor de documentos", () => {
  it("con el visor montado, abrir muestra el documento y no descarga nada", () => {
    registrarVisorMontado();
    const clic = vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(() => {});
    const oyente = vi.fn();
    suscribirVisor(oyente);

    abrirDocumento({ blob: pdf(), nombreArchivo: "Liquidacion_2026-11.pdf", titulo: "Liquidación de noviembre 2026" });

    expect(documentoEnVisor()?.titulo).toBe("Liquidación de noviembre 2026");
    expect(oyente).toHaveBeenCalledTimes(1);
    expect(clic).not.toHaveBeenCalled();

    cerrarDocumento();
    expect(documentoEnVisor()).toBeNull();
    expect(oyente).toHaveBeenCalledTimes(2);
  });

  it("sin visor montado, el documento se descarga para que nunca quede en nada", () => {
    URL.createObjectURL = vi.fn(() => "blob:prueba");
    URL.revokeObjectURL = vi.fn();
    const clic = vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(() => {});

    abrirDocumento({ blob: pdf(), nombreArchivo: "Contrato.pdf", titulo: "Contrato" });

    expect(clic).toHaveBeenCalledTimes(1);
    expect(documentoEnVisor()).toBeNull();
  });

  it("al desmontar el visor se vuelve a descargar", () => {
    const desmontar = registrarVisorMontado();
    desmontar();
    URL.createObjectURL = vi.fn(() => "blob:prueba");
    URL.revokeObjectURL = vi.fn();
    const clic = vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(() => {});
    abrirDocumento({ blob: pdf(), nombreArchivo: "a.pdf", titulo: "a" });
    expect(clic).toHaveBeenCalledTimes(1);
  });

  it("reconoce PDF e imágenes por tipo o por extensión", () => {
    expect(tipoVista("application/pdf")).toBe("pdf");
    expect(tipoVista("application/pdf; charset=binary")).toBe("pdf");
    expect(tipoVista("", "contrato.PDF")).toBe("pdf");
    expect(tipoVista("image/jpeg")).toBe("imagen");
    expect(tipoVista(null, "foto.png")).toBe("imagen");
    // SVG puede traer código: no se muestra, se descarga.
    expect(tipoVista("image/svg+xml")).toBe("otro");
    expect(tipoVista("application/vnd.ms-excel", "libro.xlsx")).toBe("otro");
  });

  it("arma un título legible desde el nombre del archivo", () => {
    expect(tituloDesdeArchivo("Certificado_de_antiguedad.pdf")).toBe("Certificado de antiguedad");
    expect(tituloDesdeArchivo("OC-2026-0045.pdf")).toBe("OC 2026 0045");
    expect(tituloDesdeArchivo(".pdf")).toBe("Documento");
  });
});
