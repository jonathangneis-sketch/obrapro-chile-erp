import { describe, expect, it } from "vitest";
import { localizarExtracto, razonNoVerificada, textoParaMostrar } from "../presentacion";

describe("razonNoVerificada", () => {
  it("null si está verificada", () => {
    expect(razonNoVerificada({ verificada: true })).toBeNull();
  });
  it("explica cada motivo", () => {
    expect(razonNoVerificada({ verificada: false, motivo: "no_aparece" })).toMatch(/no aparece/i);
    expect(razonNoVerificada({ verificada: false, motivo: "trivial" })).toMatch(/demasiado corta/);
    expect(razonNoVerificada({ verificada: false, motivo: "negacion_omitida" })).toMatch(/negación/);
    expect(razonNoVerificada({ verificada: false, motivo: "documento_inexistente" })).toMatch(/no está entre los consultados/);
  });
  it("indica la página real cuando la cita está en otra", () => {
    expect(razonNoVerificada({ verificada: false, motivo: "otra_pagina", paginaEncontrada: 7 })).toContain("página 7");
  });
  it("sin motivo, usa «no aparece»", () => {
    expect(razonNoVerificada({ verificada: false })).toMatch(/no aparece/i);
  });
});

describe("textoParaMostrar", () => {
  it("verificada: el texto real del documento", () => {
    expect(textoParaMostrar({ verificada: true, extracto: "texto real", cita: "lo que dijo el asistente" })).toBe("texto real");
  });
  it("no verificada: lo que dijo el asistente (nunca el extracto de otra cosa)", () => {
    expect(textoParaMostrar({ verificada: false, extracto: "otra parte", cita: "lo que dijo el asistente" })).toBe("lo que dijo el asistente");
  });
});

describe("localizarExtracto", () => {
  const pagina = "ARTICULO 3\nEl hormigón de fundaciones\nserá de grado H25 con (cono) máximo.";
  it("encuentra el extracto aunque el texto tenga saltos de línea", () => {
    const r = localizarExtracto(pagina, "El hormigón de fundaciones será de grado H25");
    expect(r).not.toBeNull();
    expect(pagina.slice(r!.inicio, r!.fin)).toBe("El hormigón de fundaciones\nserá de grado H25");
  });
  it("tolera caracteres especiales de regex y la elipsis final", () => {
    const r = localizarExtracto(pagina, "H25 con (cono) máximo…");
    expect(r).not.toBeNull();
    expect(pagina.slice(r!.inicio, r!.fin)).toBe("H25 con (cono) máximo");
  });
  it("null si no está o está vacío", () => {
    expect(localizarExtracto(pagina, "algo que no está")).toBeNull();
    expect(localizarExtracto(pagina, "   ")).toBeNull();
  });
});
