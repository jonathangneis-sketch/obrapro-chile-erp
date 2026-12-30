import { describe, expect, it } from "vitest";
import {
  validarPerfilEmpresa,
  sinRut,
  type PerfilEmpresaValidable,
} from "@/lib/domain/empresa/validacionPerfil";

const vacio: PerfilEmpresaValidable = {
  razonSocial: "",
  rut: "",
  codigoActividadSII: "",
  email: "",
  emailRrhh: "",
  website: "",
  logo: "",
  rutRepresentanteLegal: "",
  tasaCotizacionAdicional: "",
};

// 76.086.428-5: RUT con dígito verificador correcto (módulo 11).
const RUT_VALIDO = "76.086.428-5";

describe("sinRut", () => {
  it("trata vacío y N/A como sin RUT", () => {
    expect(sinRut("")).toBe(true);
    expect(sinRut("  ")).toBe(true);
    expect(sinRut("N/A")).toBe(true);
    expect(sinRut(undefined)).toBe(true);
    expect(sinRut(RUT_VALIDO)).toBe(false);
  });
});

describe("validarPerfilEmpresa — empresa nueva sin RUT", () => {
  it("deja guardar solo el correo de RR.HH. y marca la identificación pendiente", () => {
    const r = validarPerfilEmpresa({ ...vacio, emailRrhh: "rrhh@constructora.cl" }, "");
    expect(r).toEqual({ error: null, identificacionPendiente: true });
  });

  it("funciona igual con la organización personal que nace con rut N/A", () => {
    const r = validarPerfilEmpresa({ ...vacio, rut: "N/A", emailRrhh: "rrhh@constructora.cl" }, "N/A");
    expect(r.error).toBeNull();
    expect(r.identificacionPendiente).toBe(true);
  });

  it("valida el formato del correo de RR.HH. aunque falte la identificación", () => {
    const r = validarPerfilEmpresa({ ...vacio, emailRrhh: "rrhh@constructora" }, "");
    expect(r.error).toBe("El correo de RR.HH. no es válido.");
  });

  it("valida también los demás datos de contacto", () => {
    expect(validarPerfilEmpresa({ ...vacio, email: "sin-arroba" }, "").error).toBe("El correo comercial no es válido.");
    expect(validarPerfilEmpresa({ ...vacio, website: "javascript:alert(1)" }, "").error).toMatch(/sitio web/);
  });

  it("deja guardar la razón social sola, sin RUT", () => {
    const r = validarPerfilEmpresa({ ...vacio, razonSocial: "Constructora Uno SpA" }, "");
    expect(r).toEqual({ error: null, identificacionPendiente: true });
  });
});

describe("validarPerfilEmpresa — la validación del RUT no se relaja", () => {
  it("un RUT escrito con dígito verificador malo no pasa", () => {
    const r = validarPerfilEmpresa({ ...vacio, razonSocial: "Uno SpA", rut: "76.086.428-1" }, "");
    expect(r.error).toMatch(/RUT de la empresa no es válido/);
  });

  it("un RUT escrito exige la razón social", () => {
    const r = validarPerfilEmpresa({ ...vacio, rut: RUT_VALIDO }, "");
    expect(r.error).toBe("La razón social es obligatoria.");
  });

  it("texto sin dígitos en el RUT no se guarda como RUT", () => {
    const r = validarPerfilEmpresa({ ...vacio, rut: "pendiente" }, "");
    expect(r.error).toMatch(/RUT de la empresa no es válido/);
  });

  it("con RUT guardado, no se puede borrar el RUT", () => {
    const r = validarPerfilEmpresa({ ...vacio, razonSocial: "Uno SpA", rut: "" }, RUT_VALIDO);
    expect(r.error).toMatch(/RUT de la empresa no es válido/);
  });

  it("con RUT guardado, no se puede borrar la razón social", () => {
    const r = validarPerfilEmpresa({ ...vacio, rut: RUT_VALIDO }, RUT_VALIDO);
    expect(r.error).toBe("La razón social es obligatoria.");
  });

  it("perfil completo y válido: sin pendientes", () => {
    const r = validarPerfilEmpresa(
      { ...vacio, razonSocial: "Uno SpA", rut: RUT_VALIDO, emailRrhh: "rrhh@uno.cl" },
      RUT_VALIDO,
    );
    expect(r).toEqual({ error: null, identificacionPendiente: false });
  });
});
