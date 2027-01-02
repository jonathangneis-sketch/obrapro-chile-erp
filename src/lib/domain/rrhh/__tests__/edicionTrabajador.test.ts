import { describe, it, expect } from "vitest";
import {
  filtrarCamposEditables,
  validarCambiosTrabajador,
  CAMPOS_EDITABLES_TRABAJADOR,
  fechaCalendarioDe,
  prepararCambiosParaGuardar,
} from "../edicionTrabajador";

describe("filtrarCamposEditables", () => {
  it("deja pasar los campos de la ficha", () => {
    const cambios = filtrarCamposEditables({
      nombres: "Jonathan Andrés",
      sueldoBase: 850000,
      afp: "habitat",
    });
    expect(cambios).toEqual({
      nombres: "Jonathan Andrés",
      sueldoBase: 850000,
      afp: "habitat",
    });
  });

  it("descarta el intento de mover la ficha a otra organización", () => {
    // El caso que más importa: el Admin SDK salta las Firestore Rules, así que
    // si `organizationId` llegara al `update` la ficha cambiaría de empresa.
    const cambios = filtrarCamposEditables({
      nombres: "Ana",
      organizationId: "otra-empresa",
      id: "otro-id",
    });
    expect(cambios).toEqual({ nombres: "Ana" });
  });

  it("descarta el estado del portal y el PIN de firma", () => {
    const cambios = filtrarCamposEditables({
      direccion: "Av. Siempreviva 742",
      portalUid: "uid-falso",
      portalEmail: "atacante@ejemplo.cl",
      pinFirmaHash: "hash-falso",
      pinFirmaSalt: "sal-falsa",
    });
    expect(cambios).toEqual({ direccion: "Av. Siempreviva 742" });
  });

  it("descarta las marcas del sistema", () => {
    const cambios = filtrarCamposEditables({
      comuna: "Providencia",
      creadoEn: "2020-01-01",
      actualizadoEn: "2020-01-01",
    });
    expect(cambios).toEqual({ comuna: "Providencia" });
  });

  it("ignora un campo ausente en vez de escribirlo como undefined", () => {
    // Firestore rechaza `undefined`; además un campo no enviado significa
    // "no lo toques", no "bórralo".
    expect(filtrarCamposEditables({ nombres: undefined })).toEqual({});
  });

  it("devuelve vacío cuando el cuerpo no trae nada editable", () => {
    expect(filtrarCamposEditables({ campoInventado: 1 })).toEqual({});
  });

  it("permite corregir el RUT — el motivo original de este endpoint", () => {
    expect(CAMPOS_EDITABLES_TRABAJADOR).toContain("rut");
  });
});

describe("validarCambiosTrabajador — RUT", () => {
  it("acepta un RUT válido con formato", () => {
    expect(validarCambiosTrabajador({ rut: "12.345.678-5" })).toBeNull();
  });

  it("acepta un RUT válido sin formato", () => {
    expect(validarCambiosTrabajador({ rut: "123456785" })).toBeNull();
  });

  it("acepta un RUT con dígito verificador K", () => {
    expect(validarCambiosTrabajador({ rut: "12.345.670-K" })).toBeNull();
  });

  it("rechaza un dígito verificador equivocado", () => {
    // Es el caso real: alguien teclea el RUT mal al crear la ficha, y ese RUT
    // termina en el contrato, en cada liquidación y en el archivo Previred.
    expect(validarCambiosTrabajador({ rut: "12.345.678-9" })).toMatch(/dígito verificador/i);
  });

  it("rechaza un RUT que no es texto", () => {
    expect(validarCambiosTrabajador({ rut: 12345678 })).toMatch(/RUT/i);
  });

  it("no exige RUT si no se está cambiando", () => {
    expect(validarCambiosTrabajador({ nombres: "Ana" })).toBeNull();
  });
});

describe("validarCambiosTrabajador — montos", () => {
  it("acepta un sueldo base válido", () => {
    expect(validarCambiosTrabajador({ sueldoBase: 650000 })).toBeNull();
  });

  it("acepta cero", () => {
    expect(validarCambiosTrabajador({ colacion: 0 })).toBeNull();
  });

  it("rechaza un sueldo negativo", () => {
    // Sin esto entraba tal cual y contaminaba la liquidación, el costo de obra
    // y el archivo Previred.
    expect(validarCambiosTrabajador({ sueldoBase: -100000 })).toMatch(/mayor o igual a cero/i);
  });

  it("rechaza un monto que llega como texto", () => {
    expect(validarCambiosTrabajador({ movilizacion: "50000" })).toMatch(/número/i);
  });

  it("rechaza NaN e Infinity", () => {
    expect(validarCambiosTrabajador({ sueldoBase: NaN })).not.toBeNull();
    expect(validarCambiosTrabajador({ sueldoBase: Infinity })).not.toBeNull();
  });

  it("acepta null como 'sin dato' en un monto opcional", () => {
    expect(validarCambiosTrabajador({ valorPlanSalud: null })).toBeNull();
  });
});

describe("validarCambiosTrabajador — texto obligatorio", () => {
  it("rechaza nombres vacío", () => {
    expect(validarCambiosTrabajador({ nombres: "" })).toMatch(/no puede quedar vacío/i);
  });

  it("rechaza nombres con solo espacios", () => {
    expect(validarCambiosTrabajador({ apellidos: "   " })).toMatch(/no puede quedar vacío/i);
  });

  it("acepta un cambio de nombre normal", () => {
    expect(validarCambiosTrabajador({ nombres: "María José" })).toBeNull();
  });
});

describe("validarCambiosTrabajador — sueldo base", () => {
  it("rechaza dejar el sueldo base en null", () => {
    expect(validarCambiosTrabajador({ sueldoBase: null })).toMatch(/sueldoBase.*no puede quedar vacío/i);
  });

  it("los demás montos opcionales sí aceptan null para quitar el valor", () => {
    expect(validarCambiosTrabajador({ colacion: null, movilizacion: null, valorPlanSalud: null })).toBeNull();
  });

  it("acepta un sueldo base válido", () => {
    expect(validarCambiosTrabajador({ sueldoBase: 850000 })).toBeNull();
  });
});

describe("fechas de la ficha (ene-2027: ya no se guardan como texto)", () => {
  it("convierte la fecha que manda el formulario a una fecha real a mediodía UTC", () => {
    const listos = prepararCambiosParaGuardar({
      fechaIngreso: "2024-03-01T00:00:00",
      fechaNacimiento: "1990-07-15",
      nombres: "Ana",
    });
    expect(listos.fechaIngreso).toBeInstanceOf(Date);
    expect((listos.fechaIngreso as Date).toISOString()).toBe("2024-03-01T12:00:00.000Z");
    expect((listos.fechaNacimiento as Date).toISOString()).toBe("1990-07-15T12:00:00.000Z");
    expect(listos.nombres).toBe("Ana");
  });

  it("rechaza fechas que no existen o con otro formato", () => {
    expect(validarCambiosTrabajador({ fechaIngreso: "2026-02-30" })).toMatch(/fecha válida/);
    expect(validarCambiosTrabajador({ fechaIngreso: "01-03-2024" })).toMatch(/fecha válida/);
    expect(validarCambiosTrabajador({ fechaNacimiento: 20240301 })).toMatch(/fecha válida/);
    expect(validarCambiosTrabajador({ fechaIngreso: "2024-03-01T00:00:00" })).toBeNull();
    expect(fechaCalendarioDe("2024-02-29")).not.toBeNull();
    expect(fechaCalendarioDe("2023-02-29")).toBeNull();
  });
});
