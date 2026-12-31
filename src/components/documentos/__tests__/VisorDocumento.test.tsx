// @vitest-environment jsdom
/**
 * El visor de documentos: se abre encima de la pantalla, deja descargar, se
 * cierra y, si el documento espera firma, el botón de firmar queda al pie.
 */
import React, { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

// pdf.js no corre en jsdom (no hay Worker ni canvas): se simula que falla para
// probar el camino de respaldo, que es el que ve un teléfono sin soporte.
vi.mock("pdfjs-dist/legacy/build/pdf.mjs", () => ({
  GlobalWorkerOptions: { workerPort: {} },
  getDocument: () => ({ promise: Promise.reject(new Error("sin soporte")), destroy: () => Promise.resolve() }),
}));

import { VisorDocumentoGlobal } from "../VisorDocumento";
import { abrirDocumento, documentoEnVisor, reiniciarVisorParaPruebas } from "@/lib/documentos/visorDocumento";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let contenedor: HTMLDivElement;
let raiz: Root;

beforeEach(() => {
  contenedor = document.createElement("div");
  document.body.appendChild(contenedor);
  raiz = createRoot(contenedor);
  act(() => raiz.render(<VisorDocumentoGlobal />));
  URL.createObjectURL = vi.fn(() => "blob:prueba");
  URL.revokeObjectURL = vi.fn();
});

afterEach(() => {
  act(() => raiz.unmount());
  contenedor.remove();
  reiniciarVisorParaPruebas();
  vi.restoreAllMocks();
});

const esperar = () => act(() => new Promise((r) => setTimeout(r, 0)));

describe("VisorDocumentoGlobal", () => {
  it("sin documento no dibuja nada", () => {
    expect(document.querySelector('[role="dialog"]')).toBeNull();
  });

  it("muestra el título y, si pdf.js no puede, ofrece descargar en vez de quedar en blanco", async () => {
    act(() => abrirDocumento({ blob: new Blob(["%PDF"], { type: "application/pdf" }), nombreArchivo: "Liq.pdf", titulo: "Liquidación de noviembre 2026" }));
    await esperar();
    await esperar();
    const dialogo = document.querySelector('[role="dialog"]');
    expect(dialogo?.textContent).toContain("Liquidación de noviembre 2026");
    expect(dialogo?.textContent).toContain("No pudimos mostrar la vista previa");

    const clic = vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(() => {});
    const descargar = Array.from(document.querySelectorAll("button")).find((b) => b.textContent?.includes("Descargar"));
    act(() => descargar?.click());
    expect(clic).toHaveBeenCalledTimes(1);
  });

  it("el botón Cerrar cierra el visor", async () => {
    act(() => abrirDocumento({ blob: new Blob(["x"], { type: "application/zip" }), nombreArchivo: "a.zip", titulo: "Archivo" }));
    await esperar();
    const dialogo = document.querySelector('[role="dialog"]') as HTMLElement;
    expect(dialogo.textContent).toContain("no se puede ver aquí");
    const cerrar = document.querySelector<HTMLButtonElement>('button[aria-label="Cerrar"]');
    act(() => cerrar?.click());
    await esperar();
    expect(documentoEnVisor()).toBeNull();
  });

  it("la acción del pie cierra el visor y después la ejecuta (firmar con PIN)", async () => {
    const firmar = vi.fn();
    act(() =>
      abrirDocumento({
        blob: new Blob(["x"], { type: "image/png" }),
        nombreArchivo: "a.png",
        titulo: "Contrato",
        accion: { texto: "Firmar con mi PIN", alPulsar: firmar },
      }),
    );
    await esperar();
    const boton = Array.from(document.querySelectorAll("button")).find((b) => b.textContent === "Firmar con mi PIN");
    expect(boton).toBeTruthy();
    act(() => boton?.click());
    expect(documentoEnVisor()).toBeNull();
    expect(firmar).toHaveBeenCalledTimes(1);
  });
});
