import { describe, expect, it } from "vitest";
import {
  calcularVigentes,
  compararVersiones,
  decidirVersionado,
  grupoIdDe,
  idDocumentoDesdeHash,
  limpiarTitulo,
  siguienteVersion,
  tituloDesdeArchivo,
} from "../versionado";

const doc = (id: string, grupoId: string, version: string, creadoEn = "2026-01-01T00:00:00Z", hash = `h-${id}`) => ({
  id,
  grupoId,
  version,
  creadoEn,
  hash,
});

describe("identidad", () => {
  it("el id sale del hash", () => {
    expect(idDocumentoDesdeHash("abcdef0123456789abcdef0123456789")).toBe("doc_abcdef0123456789abcd");
  });
  it("el grupo ignora tildes, mayúsculas y signos", () => {
    expect(grupoIdDe("especificacion", "Especificación Técnica — Obra Gruesa")).toBe(
      grupoIdDe("especificacion", "especificacion tecnica obra gruesa"),
    );
    expect(grupoIdDe("plano", "Arquitectura")).not.toBe(grupoIdDe("especificacion", "Arquitectura"));
    expect(grupoIdDe("otro", "???")).toBe("otro:sin-titulo");
  });
  it("limpia títulos y deriva uno del nombre de archivo", () => {
    expect(limpiarTitulo("  ET\u0000  Obra   Gruesa \n", 50)).toBe("ET Obra Gruesa");
    expect(limpiarTitulo("x".repeat(500), 10)).toHaveLength(10);
    expect(tituloDesdeArchivo("ET_Obra_Gruesa.PDF", 50)).toBe("ET Obra Gruesa");
    expect(tituloDesdeArchivo(".pdf", 50)).toBe("Documento");
  });
});

describe("compararVersiones", () => {
  it("numéricas, con decimales", () => {
    expect(compararVersiones("2", "10")).toBeLessThan(0);
    expect(compararVersiones("v1.3", "1.10")).toBeLessThan(0);
    expect(compararVersiones("1.0", "1")).toBe(0);
    expect(compararVersiones("Rev 3", "rev 2")).toBeGreaterThan(0);
  });
  it("por letra", () => {
    expect(compararVersiones("Rev. B", "Rev. A")).toBeGreaterThan(0);
    expect(compararVersiones("C", "b")).toBeGreaterThan(0);
  });
  it("incomparables → null", () => {
    expect(compararVersiones("final", "borrador")).toBeNull();
    expect(compararVersiones("2", "B")).toBeNull();
  });
});

describe("siguienteVersion", () => {
  it("1 si no hay", () => expect(siguienteVersion([])).toBe("1"));
  it("incrementa el mayor número", () => {
    expect(siguienteVersion(["1", "2"])).toBe("3");
    expect(siguienteVersion(["1.2"])).toBe("1.3");
    expect(siguienteVersion(["9", "10"])).toBe("11");
  });
  it("pasa a la letra siguiente", () => expect(siguienteVersion(["Rev. A", "Rev. B"])).toBe("C"));
  it("sin criterio comparable, cuenta", () => expect(siguienteVersion(["final", "borrador"])).toBe("3"));
});

describe("decidirVersionado", () => {
  const existentes = [doc("d1", "especificacion:et", "1"), doc("d2", "plano:arq", "A")];

  it("mismo hash = duplicado (aunque cambie el título)", () => {
    expect(decidirVersionado(existentes, { hash: "h-d1", grupoId: "especificacion:otro" })).toEqual({
      accion: "duplicado",
      existenteId: "d1",
    });
  });
  it("grupo nuevo → versión 1 por defecto", () => {
    expect(decidirVersionado(existentes, { hash: "nuevo", grupoId: "memoria:calculo" })).toEqual({
      accion: "crear",
      version: "1",
      nuevaVersionDeGrupo: false,
    });
  });
  it("mismo grupo, otro contenido → versión siguiente", () => {
    expect(decidirVersionado(existentes, { hash: "nuevo", grupoId: "especificacion:et" })).toEqual({
      accion: "crear",
      version: "2",
      nuevaVersionDeGrupo: true,
    });
  });
  it("respeta la versión declarada", () => {
    expect(decidirVersionado(existentes, { hash: "n", grupoId: "plano:arq", versionDeclarada: " B " })).toMatchObject({
      accion: "crear",
      version: "B",
    });
  });
  it("declarar una versión que ya existe con otro contenido es conflicto", () => {
    expect(decidirVersionado(existentes, { hash: "n", grupoId: "plano:arq", versionDeclarada: "a" })).toEqual({
      accion: "conflicto_version",
      version: "a",
    });
  });
  it("la misma etiqueta en otro grupo no choca", () => {
    expect(decidirVersionado(existentes, { hash: "n", grupoId: "memoria:m", versionDeclarada: "1" }).accion).toBe("crear");
  });
});

describe("calcularVigentes", () => {
  it("una vigente por grupo: la versión más alta", () => {
    const v = calcularVigentes([doc("a1", "g1", "1"), doc("a2", "g1", "2"), doc("b1", "g2", "A")]);
    expect([...v].sort()).toEqual(["a2", "b1"]);
  });
  it("si se sube una versión menor después, no desplaza a la mayor", () => {
    const v = calcularVigentes([
      doc("a2", "g1", "2", "2026-01-01T00:00:00Z"),
      doc("a1", "g1", "1", "2026-02-01T00:00:00Z"),
    ]);
    expect([...v]).toEqual(["a2"]);
  });
  it("versiones incomparables: gana la subida más reciente", () => {
    const v = calcularVigentes([
      doc("x", "g", "borrador", "2026-01-01T00:00:00Z"),
      doc("y", "g", "final", "2026-03-01T00:00:00Z"),
    ]);
    expect([...v]).toEqual(["y"]);
  });
  it("al borrar la vigente, la anterior vuelve a serlo", () => {
    const todas = [doc("a1", "g1", "1"), doc("a2", "g1", "2")];
    expect([...calcularVigentes(todas.filter((d) => d.id !== "a2"))]).toEqual(["a1"]);
  });
  it("sin documentos, vacío", () => expect(calcularVigentes([]).size).toBe(0));
});
