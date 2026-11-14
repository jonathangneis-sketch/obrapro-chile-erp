import { describe, it, expect } from "vitest";
import {
  CARPETAS_CDE,
  CARPETA_CDE_POR_DEFECTO,
  MAX_BYTES_ARCHIVO_CDE,
  ESTADOS_DOCUMENTO_CDE,
  esCarpetaCDE,
  nombreCarpetaCDE,
  validarArchivoCDE,
  resumirDocumentosCDE,
  fechaCorta,
} from "../carpetasCDE";

describe("carpetas", () => {
  it("ids únicos y seguros para usarse en una ruta de Storage", () => {
    const ids = CARPETAS_CDE.map((c) => c.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const id of ids) expect(id).toMatch(/^[a-z]+$/);
  });

  it("la carpeta por defecto existe", () => {
    expect(esCarpetaCDE(CARPETA_CDE_POR_DEFECTO)).toBe(true);
    expect(esCarpetaCDE("../x")).toBe(false);
    expect(esCarpetaCDE("")).toBe(false);
  });

  it("nombre legible; id desconocido devuelve el mismo id", () => {
    expect(nombreCarpetaCDE("planos")).toBe("Planos");
    expect(nombreCarpetaCDE("zzz")).toBe("zzz");
  });
});

describe("validarArchivoCDE", () => {
  it("acepta un archivo normal y el límite exacto", () => {
    expect(validarArchivoCDE({ name: "plano.pdf", size: 1000 })).toBeNull();
    expect(validarArchivoCDE({ name: "plano.dwg", size: MAX_BYTES_ARCHIVO_CDE })).toBeNull();
  });

  it("rechaza vacío, sin nombre y sobre el límite, diciendo cuál es el problema", () => {
    expect(validarArchivoCDE({ name: "a.pdf", size: 0 })).toMatch(/vacío/);
    expect(validarArchivoCDE({ name: "  ", size: 10 })).toMatch(/no tiene nombre/);
    const m = validarArchivoCDE({ name: "grande.pdf", size: MAX_BYTES_ARCHIVO_CDE + 1024 * 1024 });
    expect(m).toContain("grande.pdf");
    expect(m).toContain("26.0 MB");
    expect(m).toContain("25 MB");
  });
});

describe("resumirDocumentosCDE", () => {
  it("cuenta por estado", () => {
    expect(
      resumirDocumentosCDE([
        { estado: "Aprobado" },
        { estado: "Pendiente" },
        { estado: "Pendiente" },
        { estado: "Rechazado" },
      ]),
    ).toEqual({ total: 4, aprobados: 1, pendientes: 2, rechazados: 1 });
    expect(resumirDocumentosCDE([])).toEqual({ total: 0, aprobados: 0, pendientes: 0, rechazados: 0 });
  });

  it("los estados ofrecidos coinciden con los del servicio", () => {
    expect([...ESTADOS_DOCUMENTO_CDE].sort()).toEqual(["Aprobado", "Pendiente", "Rechazado"]);
  });
});

describe("fechaCorta", () => {
  it("YYYY-MM-DD → DD-MM-YYYY; lo que no calza se devuelve igual", () => {
    expect(fechaCorta("2026-11-14")).toBe("14-11-2026");
    expect(fechaCorta("2026-11-14T10:00:00Z")).toBe("14-11-2026");
    expect(fechaCorta("ayer")).toBe("ayer");
    expect(fechaCorta("")).toBe("");
  });
});
