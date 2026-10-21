/**
 * Política de contraseñas del panel de empresas (Parte C, punto 5).
 *
 * Fija el mínimo de 10 caracteres y, sobre todo, que la MISMA función sea la
 * que valide en la pantalla y en el servidor: la regla real es la de aquí.
 */
import { describe, expect, it } from "vitest";
import {
  LARGO_MINIMO_CLAVE_PANEL,
  validarClavePanel,
} from "@/lib/auth/clavePanel";

describe("validarClavePanel", () => {
  it("exige al menos 10 caracteres", () => {
    expect(LARGO_MINIMO_CLAVE_PANEL).toBe(10);
    expect(validarClavePanel("Abc12345").ok).toBe(false); // 8 caracteres
    expect(validarClavePanel("Abc1234567").ok).toBe(true); // 10 caracteres
  });

  it("acepta una clave razonable", () => {
    expect(validarClavePanel("Constructora2026").ok).toBe(true);
    expect(validarClavePanel("mi-clave-segura-7").ok).toBe(true);
  });

  it("rechaza vacíos y tipos que no son texto", () => {
    expect(validarClavePanel("").ok).toBe(false);
    expect(validarClavePanel(null).ok).toBe(false);
    expect(validarClavePanel(undefined).ok).toBe(false);
    expect(validarClavePanel(123456789012).ok).toBe(false);
  });

  it("exige al menos una letra y un número", () => {
    expect(validarClavePanel("Abcdefghij").ok).toBe(false); // sin número
    expect(validarClavePanel("1234567890").ok).toBe(false); // sin letra
  });

  it("rechaza las claves obvias aunque cumplan la longitud", () => {
    expect(validarClavePanel("qwerty12345").ok).toBe(false);
    expect(validarClavePanel("password123").ok).toBe(false);
    expect(validarClavePanel("obrapro2026").ok).toBe(false);
  });

  it("rechaza el mismo carácter repetido", () => {
    expect(validarClavePanel("aaaaaaaaaa").ok).toBe(false);
    expect(validarClavePanel("1111111111").ok).toBe(false);
  });

  it("rechaza la parte local del correo", () => {
    const ctx = { email: "constructora@empresa.cl" };
    expect(validarClavePanel("constructora2026", ctx).ok).toBe(false);
    // Un correo sin relación sigue valiendo.
    expect(validarClavePanel("otraclave2026", ctx).ok).toBe(true);
  });

  it("rechaza el RUT como contraseña", () => {
    const ctx = { rut: "76.543.210-K" };
    expect(validarClavePanel("76543210", ctx).ok).toBe(false);
    expect(validarClavePanel("76543210k2026", ctx).ok).toBe(false);
  });

  it("devuelve un mensaje de error claro en cada caso", () => {
    const r = validarClavePanel("Abc12345");
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.error).toMatch(/10 caracteres/);
  });

  it("no depende de puntos ni mayúsculas para comparar", () => {
    const ctx = { email: "Constructora@empresa.cl" };
    expect(validarClavePanel("CONSTRUCTORA2026", ctx).ok).toBe(false);
  });
});
