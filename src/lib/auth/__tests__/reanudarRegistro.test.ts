import { describe, it, expect, vi } from "vitest";
import {
  asegurarCuentaDeAcceso,
  debeReanudarRegistro,
  normalizarCorreoRegistro,
} from "../reanudarRegistro";

const pendiente = { correo: "ana@empresa.cl", clave: "Clave-Segura-123" };

describe("debeReanudarRegistro", () => {
  it("no reanuda si no hay registro pendiente", () => {
    expect(
      debeReanudarRegistro(null, "ana@empresa.cl", "Clave-Segura-123", "ana@empresa.cl"),
    ).toBe(false);
  });

  it("reanuda con el mismo correo, la misma clave y la sesión de esa cuenta", () => {
    expect(
      debeReanudarRegistro(pendiente, "ana@empresa.cl", "Clave-Segura-123", "ana@empresa.cl"),
    ).toBe(true);
  });

  it("ignora mayúsculas y espacios del correo", () => {
    expect(
      debeReanudarRegistro(pendiente, "  Ana@Empresa.CL ", "Clave-Segura-123", "ANA@empresa.cl"),
    ).toBe(true);
  });

  it("no reanuda si cambió el correo", () => {
    expect(
      debeReanudarRegistro(pendiente, "otra@empresa.cl", "Clave-Segura-123", "ana@empresa.cl"),
    ).toBe(false);
  });

  it("no reanuda si cambió la contraseña (la cuenta ya creada conserva la anterior)", () => {
    expect(
      debeReanudarRegistro(pendiente, "ana@empresa.cl", "Otra-Clave-456", "ana@empresa.cl"),
    ).toBe(false);
  });

  it("no reanuda si la sesión abierta es de otra cuenta o no hay sesión", () => {
    expect(
      debeReanudarRegistro(pendiente, "ana@empresa.cl", "Clave-Segura-123", "otra@x.cl"),
    ).toBe(false);
    expect(
      debeReanudarRegistro(pendiente, "ana@empresa.cl", "Clave-Segura-123", null),
    ).toBe(false);
    expect(
      debeReanudarRegistro(pendiente, "ana@empresa.cl", "Clave-Segura-123", undefined),
    ).toBe(false);
  });

  it("normalizarCorreoRegistro recorta y pasa a minúsculas", () => {
    expect(normalizarCorreoRegistro("  A@B.cl ")).toBe("a@b.cl");
  });
});

describe("asegurarCuentaDeAcceso", () => {
  it("crea la cuenta la primera vez y la reanuda en el reintento (sin crearla de nuevo)", async () => {
    const ref = { current: null as null | { correo: string; clave: string } };
    const crear = vi.fn().mockResolvedValue(undefined);
    await asegurarCuentaDeAcceso(ref, "Ana@Empresa.cl", "Clave-1", null, crear);
    expect(crear).toHaveBeenCalledTimes(1);
    expect(ref.current).toEqual({ correo: "ana@empresa.cl", clave: "Clave-1" });
    await asegurarCuentaDeAcceso(ref, "ana@empresa.cl", "Clave-1", "ana@empresa.cl", crear);
    expect(crear).toHaveBeenCalledTimes(1);
  });

  it("si crear la cuenta falla, no deja un pendiente falso", async () => {
    const ref = { current: null as null | { correo: string; clave: string } };
    const crear = vi.fn().mockRejectedValue(new Error("auth/email-already-in-use"));
    await expect(
      asegurarCuentaDeAcceso(ref, "ana@empresa.cl", "Clave-1", null, crear),
    ).rejects.toThrow("email-already-in-use");
    expect(ref.current).toBeNull();
  });

  it("si cambió la clave, vuelve a intentar crear la cuenta", async () => {
    const ref = { current: { correo: "ana@empresa.cl", clave: "Clave-1" } };
    const crear = vi.fn().mockResolvedValue(undefined);
    await asegurarCuentaDeAcceso(ref, "ana@empresa.cl", "Clave-2", "ana@empresa.cl", crear);
    expect(crear).toHaveBeenCalledTimes(1);
  });
});
