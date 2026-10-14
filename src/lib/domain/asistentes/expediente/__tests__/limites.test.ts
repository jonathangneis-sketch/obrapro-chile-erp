import { describe, expect, it } from "vitest";
import {
  LIMITES_POR_DEFECTO,
  MAX_BYTES_ABSOLUTO,
  politicaDesdeEntorno,
  recortarTexto,
  tieneFirmaPdf,
  validarPaginas,
  validarSubida,
} from "../limites";

const ok = { nombreArchivo: "ET.pdf", mime: "application/pdf", bytes: 1_000_000, documentosActuales: 0 };

describe("validarSubida", () => {
  it("acepta un PDF dentro de los límites", () => {
    expect(validarSubida(ok)).toEqual({ ok: true });
  });
  it("acepta por extensión aunque el MIME venga genérico, y por MIME aunque no tenga extensión", () => {
    expect(validarSubida({ ...ok, mime: "application/octet-stream" }).ok).toBe(true);
    expect(validarSubida({ ...ok, nombreArchivo: "plano", mime: "application/pdf" }).ok).toBe(true);
  });
  it("rechaza lo que no es PDF", () => {
    const r = validarSubida({ ...ok, nombreArchivo: "x.docx", mime: "application/msword" });
    expect(r).toMatchObject({ ok: false, codigo: "solicitud_invalida" });
  });
  it("rechaza archivo vacío", () => {
    expect(validarSubida({ ...ok, bytes: 0 })).toMatchObject({ ok: false });
  });
  it("rechaza sobre el tamaño máximo con 413 y mensaje con MB", () => {
    const r = validarSubida({ ...ok, bytes: LIMITES_POR_DEFECTO.maxBytesArchivo + 1 });
    expect(r).toMatchObject({ ok: false, codigo: "entrada_muy_grande" });
    expect((r as { mensaje: string }).mensaje).toMatch(/MB/);
  });
  it("rechaza cuando la obra llegó al máximo de documentos", () => {
    const r = validarSubida({ ...ok, documentosActuales: LIMITES_POR_DEFECTO.maxDocumentosPorObra });
    expect(r).toMatchObject({ ok: false, codigo: "solicitud_invalida" });
  });
  it("usa la política recibida", () => {
    const p = { ...LIMITES_POR_DEFECTO, maxBytesArchivo: 500 };
    expect(validarSubida({ ...ok, bytes: 501 }, p).ok).toBe(false);
    expect(validarSubida({ ...ok, bytes: 500 }, p).ok).toBe(true);
  });
});

describe("validarPaginas", () => {
  it("rechaza documentos con demasiadas páginas", () => {
    expect(validarPaginas(301, 0, 301)).toMatchObject({ ok: false, codigo: "entrada_muy_grande" });
    expect(validarPaginas(300, 0, 300).ok).toBe(true);
  });
  it("rechaza si la obra superaría el tope de páginas y dice cuántas quedan", () => {
    const r = validarPaginas(100, 1_950, 100);
    expect(r).toMatchObject({ ok: false, codigo: "solicitud_invalida" });
    expect((r as { mensaje: string }).mensaje).toContain("quedan 50");
  });
  it("el tope exacto es válido", () => {
    expect(validarPaginas(50, 1_950, 50).ok).toBe(true);
  });
});

describe("politicaDesdeEntorno", () => {
  it("sin variable, usa los valores por defecto (4 MB por el límite de Vercel)", () => {
    expect(politicaDesdeEntorno({}).maxBytesArchivo).toBe(4_000_000);
  });
  it("respeta EXPEDIENTE_MAX_BYTES pero nunca pasa de 15 MB", () => {
    expect(politicaDesdeEntorno({ EXPEDIENTE_MAX_BYTES: "8000000" }).maxBytesArchivo).toBe(8_000_000);
    expect(politicaDesdeEntorno({ EXPEDIENTE_MAX_BYTES: "999999999" }).maxBytesArchivo).toBe(MAX_BYTES_ABSOLUTO);
  });
  it("ignora valores inválidos", () => {
    expect(politicaDesdeEntorno({ EXPEDIENTE_MAX_BYTES: "abc" }).maxBytesArchivo).toBe(4_000_000);
    expect(politicaDesdeEntorno({ EXPEDIENTE_MAX_BYTES: "10" }).maxBytesArchivo).toBe(4_000_000);
  });
});

describe("tieneFirmaPdf", () => {
  it("detecta %PDF- y rechaza otras cosas", () => {
    expect(tieneFirmaPdf(new TextEncoder().encode("%PDF-1.4\n..."))).toBe(true);
    expect(tieneFirmaPdf(new TextEncoder().encode("MZ\x90\x00 ejecutable"))).toBe(false);
    expect(tieneFirmaPdf(new Uint8Array())).toBe(false);
  });
});

describe("recortarTexto", () => {
  it("no toca un texto que cabe", () => {
    expect(recortarTexto("hola mundo", 100)).toEqual({ texto: "hola mundo", recortado: false, bytesOriginales: 10 });
  });
  it("recorta por BYTES UTF-8, no por caracteres", () => {
    const texto = "ñ".repeat(100); // 200 bytes
    const r = recortarTexto(texto, 50);
    expect(r.recortado).toBe(true);
    expect(new TextEncoder().encode(r.texto).length).toBeLessThanOrEqual(50);
    expect(r.bytesOriginales).toBe(200);
  });
  it("prefiere cortar en un espacio cercano al final", () => {
    const r = recortarTexto("uno dos tres cuatro cinco", 20);
    expect(r.texto).toBe("uno dos tres cuatro");
  });
  it("no deja un emoji partido por la mitad", () => {
    const r = recortarTexto("😀😀😀😀", 6); // cada emoji = 4 bytes
    expect(r.recortado).toBe(true);
    expect(() => encodeURIComponent(r.texto)).not.toThrow();
    expect(r.texto).toBe("😀");
  });
  it("un texto enorme queda bajo el tope de Firestore", () => {
    const r = recortarTexto("a".repeat(2_000_000), LIMITES_POR_DEFECTO.maxBytesTextoPagina);
    expect(new TextEncoder().encode(r.texto).length).toBeLessThanOrEqual(LIMITES_POR_DEFECTO.maxBytesTextoPagina);
    expect(r.recortado).toBe(true);
  });
});
