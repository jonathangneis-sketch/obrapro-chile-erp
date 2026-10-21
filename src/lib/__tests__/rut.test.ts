/**
 * Validador de RUT único (Parte A).
 *
 * Fija la propiedad que faltaba: el dígito verificador se calcula y se exige.
 * Antes el login del portal aceptaba `12.345.678-0` (DV malo). Estos casos
 * cubren los formatos que el usuario puede escribir de verdad.
 */
import { describe, expect, it } from "vitest";
import {
  calcularDv,
  esRutValido,
  formatearRut,
  limpiarRut,
  normalizarRut,
  rutCompacto,
} from "@/lib/rut";

describe("limpiarRut", () => {
  it("deja sólo dígitos y K en mayúsculas", () => {
    expect(limpiarRut("12.345.678-5")).toBe("123456785");
    expect(limpiarRut("12.345.678-k")).toBe("12345678K");
    expect(limpiarRut(" 12345678-5 ")).toBe("123456785");
  });

  it("saca ceros a la izquierda del cuerpo", () => {
    expect(limpiarRut("00123456-7")).toBe("1234567");
    expect(limpiarRut("00000000-0")).toBe("0");
  });

  it("no explota con basura ni con null", () => {
    expect(limpiarRut("")).toBe("");
    expect(limpiarRut("abc")).toBe("");
    expect(limpiarRut(null)).toBe("");
    expect(limpiarRut(undefined)).toBe("");
    expect(limpiarRut(42)).toBe("42");
  });
});

describe("calcularDv (módulo 11)", () => {
  it("calcula el DV de RUT reales", () => {
    expect(calcularDv("12345678")).toBe("5");
    expect(calcularDv("11111111")).toBe("1");
    expect(calcularDv("22222222")).toBe("2");
  });

  it("devuelve K cuando corresponde", () => {
    // 12.345.670-K: cuerpo con DV K (verificado con el algoritmo).
    expect(calcularDv("12345670")).toBe("K");
  });

  it("devuelve 0 cuando el resto es 11", () => {
    // 10.000.004-0: cuerpo con DV 0 (verificado con el algoritmo).
    expect(calcularDv("10000004")).toBe("0");
  });

  it("devuelve cadena vacía si no hay dígitos", () => {
    expect(calcularDv("")).toBe("");
    expect(calcularDv("abc")).toBe("");
  });
});

describe("esRutValido", () => {
  it("acepta RUT reales en todos los formatos", () => {
    // 12.345.678-5
    expect(esRutValido("12.345.678-5")).toBe(true);
    expect(esRutValido("12345678-5")).toBe(true);
    expect(esRutValido("123456785")).toBe(true);
    expect(esRutValido("  12.345.678-5  ")).toBe(true);
  });

  it("acepta un RUT con DV K en minúscula", () => {
    expect(esRutValido("12.345.670-k")).toBe(true);
    expect(esRutValido("12345670K")).toBe(true);
  });

  it("acepta un RUT con DV 0", () => {
    expect(esRutValido("10000004-0")).toBe(true);
  });

  it("RECHAZA un dígito verificador incorrecto (el bug que se corrige)", () => {
    expect(esRutValido("12.345.678-0")).toBe(false);
    expect(esRutValido("12.345.678-9")).toBe(false);
    expect(esRutValido("12.345.670-5")).toBe(false);
  });

  it("rechaza cuerpos con todos los dígitos iguales", () => {
    expect(esRutValido("11.111.111-1")).toBe(false);
    expect(esRutValido("22.222.222-2")).toBe(false);
    expect(esRutValido("00000000-0")).toBe(false);
  });

  it("rechaza cuerpos demasiado cortos o largos", () => {
    expect(esRutValido("123456-7")).toBe(false); // 6 dígitos
    expect(esRutValido("1234567890-1")).toBe(false); // 10 dígitos
    expect(esRutValido("1-9")).toBe(false);
  });

  it("rechaza basura y vacíos", () => {
    expect(esRutValido("")).toBe(false);
    expect(esRutValido("abc")).toBe(false);
    expect(esRutValido("sin arroba ni rut")).toBe(false);
    expect(esRutValido(null)).toBe(false);
    expect(esRutValido(undefined)).toBe(false);
    expect(esRutValido(42)).toBe(false);
    expect(esRutValido("12345678")).toBe(false); // sin DV
  });
});

describe("formatearRut", () => {
  it("formatea con puntos y guion", () => {
    expect(formatearRut("123456785")).toBe("12.345.678-5");
    expect(formatearRut("12345678-5")).toBe("12.345.678-5");
    expect(formatearRut("12.345.678-k")).toBe("12.345.678-K");
  });

  it("no inventa un DV si la entrada es inválida: sólo ordena lo que hay", () => {
    // "123" tiene 3 caracteres: cuerpo "12", DV "3" → "12-3".
    expect(formatearRut("123")).toBe("12-3");
    expect(formatearRut("")).toBe("");
  });

  it("da lo mismo que normalizar+formatear para un RUT válido", () => {
    expect(formatearRut("12345678-5")).toBe(
      formatearRut(normalizarRut("12345678-5") as string),
    );
  });
});

describe("normalizarRut", () => {
  it("devuelve la forma canónica sin puntos", () => {
    expect(normalizarRut("12.345.678-5")).toBe("12345678-5");
    expect(normalizarRut("123456785")).toBe("12345678-5");
    expect(normalizarRut("  12.345.670-k  ")).toBe("12345670-K");
  });

  it("devuelve null si no es válido", () => {
    expect(normalizarRut("12.345.678-0")).toBeNull();
    expect(normalizarRut("11.111.111-1")).toBeNull();
    expect(normalizarRut("")).toBeNull();
    expect(normalizarRut(null)).toBeNull();
  });

  it("es idempotente", () => {
    const canon = normalizarRut("12.345.678-5") as string;
    expect(normalizarRut(canon)).toBe(canon);
  });
});

describe("rutCompacto", () => {
  it("devuelve la forma sin guion", () => {
    expect(rutCompacto("12.345.678-5")).toBe("123456785");
    expect(rutCompacto("12.345.670-k")).toBe("12345670K");
  });

  it("devuelve null si no es válido", () => {
    expect(rutCompacto("12.345.678-0")).toBeNull();
  });
});
