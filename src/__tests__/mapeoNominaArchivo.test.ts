/**
 * Detección de columnas de un archivo de nómina.
 *
 * Un mapeo equivocado no produce un error: produce trabajadores con el sueldo
 * en el campo del cargo. Por eso lo que se fija acá es que cada encabezado
 * razonable del mercado chileno caiga en el campo correcto, y que lo que no se
 * reconoce quede vacío en vez de adivinarse.
 */

import { describe, expect, it } from "vitest";
import {
  columnasFaltantes,
  detectarMapeo,
  normalizarEncabezado,
  parsearNominaCsv,
  plantillaNominaCsv,
} from "@/lib/rrhh/mapeoNominaArchivo";

describe("normalizarEncabezado", () => {
  it("quita tildes, mayúsculas y puntuación", () => {
    expect(normalizarEncabezado("  Remuneración Base ")).toBe(
      "remuneracion base",
    );
    expect(normalizarEncabezado("FECHA_DE_INGRESO")).toBe("fecha de ingreso");
    expect(normalizarEncabezado("RUT (sin puntos)")).toBe("rut sin puntos");
  });
});

describe("detectarMapeo", () => {
  it("reconoce el set estándar de la plantilla", () => {
    const mapeo = detectarMapeo([
      "RUT",
      "Nombres",
      "Apellidos",
      "Cargo",
      "Tipo de contrato",
      "Fecha de ingreso",
      "Sueldo base",
      "AFP",
      "Previsión de salud",
      "Mutualidad",
    ]);
    expect(mapeo).toEqual({
      rut: "RUT",
      nombres: "Nombres",
      apellidos: "Apellidos",
      cargo: "Cargo",
      tipoContrato: "Tipo de contrato",
      fechaIngreso: "Fecha de ingreso",
      sueldoBase: "Sueldo base",
      afp: "AFP",
      prevision: "Previsión de salud",
      mutual: "Mutualidad",
    });
  });

  it("reconoce los encabezados que exporta un sistema de remuneraciones", () => {
    const mapeo = detectarMapeo([
      "RUT Trabajador",
      "Nombre",
      "Apellido Paterno",
      "Puesto",
      "Contrato",
      "Fecha Contratación",
      "Remuneración Base",
      "Administradora de Fondos",
      "Sistema de Salud",
      "Organismo Administrador",
    ]);
    expect(mapeo.rut).toBe("RUT Trabajador");
    expect(mapeo.nombres).toBe("Nombre");
    expect(mapeo.apellidos).toBe("Apellido Paterno");
    expect(mapeo.cargo).toBe("Puesto");
    expect(mapeo.fechaIngreso).toBe("Fecha Contratación");
    expect(mapeo.sueldoBase).toBe("Remuneración Base");
    expect(mapeo.prevision).toBe("Sistema de Salud");
    expect(mapeo.mutual).toBe("Organismo Administrador");
  });

  it("prefiere «sueldo base» por sobre «sueldo»", () => {
    const mapeo = detectarMapeo([
      "RUT",
      "Nombres",
      "Apellidos",
      "Sueldo",
      "Sueldo base",
    ]);
    expect(mapeo.sueldoBase).toBe("Sueldo base");
  });

  it("no asigna la misma columna a dos campos", () => {
    const mapeo = detectarMapeo([
      "RUT",
      "Nombres",
      "Apellidos",
      "Sueldo base",
      "Sueldo",
    ]);
    expect(mapeo.sueldoBase).toBe("Sueldo base");
  });

  it("ignora columnas de la empresa, no del trabajador", () => {
    const mapeo = detectarMapeo([
      "RUT Empresa",
      "Razón Social",
      "RUT",
      "Nombres",
      "Apellidos",
      "Sueldo base",
    ]);
    expect(mapeo.rut).toBe("RUT");
  });

  it("deja vacío lo que no reconoce, sin inventar", () => {
    const mapeo = detectarMapeo(["RUT", "Nombres", "Apellidos", "Sueldo base"]);
    expect(mapeo.cargo).toBe("");
    expect(mapeo.afp).toBe("");
    expect(mapeo.prevision).toBe("");
  });

  it("tolera encabezados con BOM y espacios", () => {
    const mapeo = detectarMapeo([
      "\uFEFFRUT",
      " Nombres ",
      "Apellidos",
      "Sueldo base",
    ]);
    expect(mapeo.rut).toBe("\uFEFFRUT");
    expect(mapeo.nombres).toBe(" Nombres ");
  });
});

describe("columnasFaltantes", () => {
  it("reporta las obligatorias que no se encontraron", () => {
    const faltantes = columnasFaltantes({
      rut: "RUT",
      nombres: "",
      apellidos: "Apellidos",
      cargo: "",
      tipoContrato: "",
      fechaIngreso: "",
      sueldoBase: "",
      afp: "",
      prevision: "",
      mutual: "",
    });
    expect(faltantes).toEqual(["Nombres", "Sueldo base"]);
  });

  it("no exige las columnas opcionales", () => {
    const faltantes = columnasFaltantes({
      rut: "RUT",
      nombres: "Nombres",
      apellidos: "Apellidos",
      cargo: "",
      tipoContrato: "",
      fechaIngreso: "",
      sueldoBase: "Sueldo",
      afp: "",
      prevision: "",
      mutual: "",
    });
    expect(faltantes).toEqual([]);
  });
});

describe("parsearNominaCsv", () => {
  it("parsea CSV con punto y coma (Excel en español)", () => {
    const { encabezados, filas } = parsearNominaCsv(
      "RUT;Nombres;Apellidos;Sueldo base\n12.345.678-5;Juan;Pérez;850.000\n",
    );
    expect(encabezados).toEqual(["RUT", "Nombres", "Apellidos", "Sueldo base"]);
    expect(filas).toHaveLength(1);
    expect(filas[0]["Sueldo base"]).toBe("850.000");
  });

  it("parsea CSV con coma", () => {
    const { filas } = parsearNominaCsv(
      "RUT,Nombres,Apellidos\n12.345.678-5,Juan,Pérez\n",
    );
    expect(filas[0].Nombres).toBe("Juan");
  });

  it("respeta comas y punto y coma dentro de comillas", () => {
    const { filas } = parsearNominaCsv(
      'RUT;Nombres;Apellidos;Sueldo base\n12.345.678-5;"Pérez, Juan";Soto;850.000\n',
    );
    expect(filas[0].Nombres).toBe("Pérez, Juan");
  });

  it("quita el BOM del primer encabezado", () => {
    const { encabezados } = parsearNominaCsv(
      "\uFEFFRUT;Nombres\n12.345.678-5;Juan\n",
    );
    expect(encabezados[0]).toBe("RUT");
  });

  it("descarta filas en blanco", () => {
    const { filas } = parsearNominaCsv(
      "RUT;Nombres\n12.345.678-5;Juan\n;;\n\n11.111.111-1;Ana\n",
    );
    expect(filas).toHaveLength(2);
  });

  it("falla si no hay encabezados", () => {
    expect(() => parsearNominaCsv("\n\n")).toThrow(/encabezados/i);
  });
});

describe("plantillaNominaCsv", () => {
  it("usa punto y coma, BOM y una fila de ejemplo coherente", () => {
    const csv = plantillaNominaCsv();
    expect(csv.charCodeAt(0)).toBe(0xfeff);
    const lineas = csv
      .replace(/^\uFEFF/, "")
      .trim()
      .split("\n");
    expect(lineas).toHaveLength(2);
    expect(lineas[0].split(";")).toHaveLength(10);
    expect(lineas[1].split(";")).toHaveLength(10);
  });

  it("la plantilla se puede volver a leer y mapear sin intervención", () => {
    const { encabezados } = parsearNominaCsv(plantillaNominaCsv());
    const mapeo = detectarMapeo(encabezados);
    expect(columnasFaltantes(mapeo)).toEqual([]);
  });
});
