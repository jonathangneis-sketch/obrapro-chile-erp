import { describe, expect, it } from "vitest";
import {
  esCuentaDePortalPorRut,
  requiereCambioClave,
  validarClavePortal,
} from "./clave";

/**
 * Reglas de la contraseña del Portal del Trabajador.
 *
 * Estas reglas existen porque la clave inicial era derivada del RUT: el RUT
 * está en la ficha, en el contrato y en la credencial de la obra, así que no
 * era un secreto. Ahora la clave inicial es aleatoria y el trabajador tiene
 * que elegir una nueva; estas funciones son las que la validan (en la
 * pantalla y, por sobre todo, en el servidor).
 */

describe("es CuentaDePortalPorRut", () => {
  it("reconoce el correo sintético de las cuentas creadas por RUT", () => {
    expect(esCuentaDePortalPorRut("123456785@portal.obrapro.cl")).toBe(true);
    expect(esCuentaDePortalPorRut("123456785@PORTAL.OBRAPRO.CL")).toBe(true);
  });

  it("no confunde un correo personal con una cuenta por RUT", () => {
    expect(esCuentaDePortalPorRut("ana.soto@constructora.cl")).toBe(false);
    expect(esCuentaDePortalPorRut(null)).toBe(false);
    expect(esCuentaDePortalPorRut(undefined)).toBe(false);
  });
});

describe("requiereCambioClave", () => {
  it("exige el cambio cuando el claim lo dice", () => {
    expect(
      requiereCambioClave(
        { portal: true, debeCambiarClave: true },
        "123456785@portal.obrapro.cl",
      ),
    ).toBe(true);
  });

  it("no exige el cambio cuando el claim lo dice explícitamente", () => {
    expect(
      requiereCambioClave(
        { portal: true, debeCambiarClave: false },
        "123456785@portal.obrapro.cl",
      ),
    ).toBe(false);
  });

  /**
   * Las cuentas anteriores a esta versión no tienen el claim. Si además son
   * cuentas por RUT, su clave pudo haber sido derivada del RUT: se bloquean
   * hasta que el trabajador la cambie.
   */
  it("trata como pendiente las cuentas por RUT sin claim", () => {
    expect(
      requiereCambioClave({ portal: true }, "123456785@portal.obrapro.cl"),
    ).toBe(true);
  });

  it("no bloquea a quien entró con su correo personal", () => {
    expect(
      requiereCambioClave({ portal: true }, "ana.soto@constructora.cl"),
    ).toBe(false);
  });

  it("no hace nada con tokens que no son del portal", () => {
    expect(
      requiereCambioClave({ organizationId: "orgA" }, "jefe@empresa.cl"),
    ).toBe(false);
    expect(requiereCambioClave(null, "123456785@portal.obrapro.cl")).toBe(
      false,
    );
  });
});

describe("validarClavePortal", () => {
  it("acepta una contraseña normal con letras y números", () => {
    expect(validarClavePortal("faena2026").ok).toBe(true);
    expect(validarClavePortal("mi-clave-secreta-9").ok).toBe(true);
  });

  it("exige el largo mínimo", () => {
    const r = validarClavePortal("abc123");
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.error).toContain("8");
  });

  it("exige una letra y un número", () => {
    expect(validarClavePortal("abcdefghij").ok).toBe(false);
    expect(validarClavePortal("12345678").ok).toBe(false);
  });

  it("rechaza una contraseña que no es texto", () => {
    for (const valor of [undefined, null, 12345678, {}, ["abc12345"]]) {
      expect(validarClavePortal(valor).ok, String(valor)).toBe(false);
    }
  });

  it("rechaza el RUT y los primeros dígitos del RUT", () => {
    // La clave inicial histórica: los primeros 6 dígitos del RUT.
    expect(validarClavePortal("123456", "12.345.678-5").ok).toBe(false);
    expect(validarClavePortal("12345678", "12.345.678-5").ok).toBe(false);
    expect(validarClavePortal("123456785", "12.345.678-5").ok).toBe(false);
  });

  it("rechaza contraseñas obvias", () => {
    for (const clave of [
      "password",
      "Password1",
      "12345678",
      "qwerty123",
      "obrapro123",
    ]) {
      expect(validarClavePortal(clave).ok, clave).toBe(false);
    }
  });

  it("rechaza el mismo carácter repetido", () => {
    expect(validarClavePortal("11111111").ok).toBe(false);
  });

  it("acepta una contraseña que no tiene nada que ver con el RUT", () => {
    expect(validarClavePortal("faena2026", "12.345.678-5").ok).toBe(true);
  });
});
