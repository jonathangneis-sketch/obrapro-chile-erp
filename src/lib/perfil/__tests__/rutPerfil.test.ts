import { describe, expect, it } from "vitest";
import { rutParaPerfil } from "../rutPerfil";

describe("rutParaPerfil", () => {
  it("vacío: no escribe nada (no borra un RUT ya guardado)", () => {
    expect(rutParaPerfil("")).toEqual({ ok: true, rut: undefined });
    expect(rutParaPerfil("   ")).toEqual({ ok: true, rut: undefined });
    expect(rutParaPerfil(undefined)).toEqual({ ok: true, rut: undefined });
  });

  it("válido: lo guarda con puntos y guion, sin importar cómo lo escribió", () => {
    expect(rutParaPerfil("7.654.321-6")).toEqual({ ok: true, rut: "7.654.321-6" });
    expect(rutParaPerfil("12345678-5")).toEqual({ ok: true, rut: "12.345.678-5" });
    expect(rutParaPerfil(" 123456785 ")).toEqual({ ok: true, rut: "12.345.678-5" });
  });

  it("dígito verificador malo: se rechaza con mensaje y no se corrige en silencio", () => {
    const r = rutParaPerfil("12.345.678-9");
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.error).toMatch(/RUT no es válido/);
  });

  it("basura: se rechaza", () => {
    expect(rutParaPerfil("abc").ok).toBe(false);
    expect(rutParaPerfil("1").ok).toBe(false);
  });
});
