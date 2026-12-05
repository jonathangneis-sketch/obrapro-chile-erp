import { describe, expect, it } from "vitest";
import { nombreArchivoSeguro } from "../nombreArchivo";

describe("nombreArchivoSeguro", () => {
  it("deja solo [A-Za-z0-9._-]", () => {
    expect(nombreArchivoSeguro('Obra "Ñuñoa"\r\nSet-Cookie: x=1')).toMatch(/^[A-Za-z0-9._-]+$/);
    expect(nombreArchivoSeguro("Edificio Peñalolén 2")).toBe("Edificio_Penalolen_2");
  });
  it("no deja separadores de ruta ni puntos encadenados", () => {
    expect(nombreArchivoSeguro("../../etc/passwd")).not.toMatch(/[/\\]|\.\./);
  });
  it("vacío o solo símbolos usa el valor por defecto", () => {
    expect(nombreArchivoSeguro("???", "obra")).toBe("obra");
  });
});
