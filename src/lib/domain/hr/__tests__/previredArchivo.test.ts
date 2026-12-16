import { describe, it, expect } from "vitest";
import {
  construirFilaPrevired105,
  splitRutPrevired,
  resolverCodigoNacionalidad,
  periodoAMMYYYY,
  filaPrevired105ATexto,
  resolverTipoJornadaPrevired,
  REFORMA_SIN_CAMPO_EN_LAYOUT,
  type FilaPreviredInput,
} from "../previredArchivo";

const inputBase: FilaPreviredInput = {
  rut: "12.345.678-5",
  apellidoPaterno: "Pérez",
  apellidoMaterno: "Soto",
  nombres: "Juan Andrés",
  sexo: "masculino",
  nacionalidad: "Chilena",
  periodo: "2026-08",
  tipoPagoCodigo: "01",
  diasTrabajados: 30,
  tramoAsignacionFamiliar: "B",
  numeroCargas: 2,
  codigoAFP: "05",
  rentaImponibleAFP: 900_000,
  cotizacionAFP: 101_500,
  cotizacionSIS: 14_580,
  codigoInstitucionSalud: "07",
  rentaImponibleSalud: 900_000,
  cotizacionSalud: 63_000,
  codigoMutual: "01",
  rentaImponibleMutual: 900_000,
  cotizacionMutual: 8_370,
  rentaImponibleCesantia: 900_000,
  cotizacionCesantiaTrabajador: 5_400,
  cotizacionCesantiaEmpleador: 21_600,
  centroCostosObra: "76.111.222-3",
};

describe("splitRutPrevired", () => {
  it("separa cuerpo y DV, tolerando puntos y guion", () => {
    expect(splitRutPrevired("12.345.678-5")).toEqual({ rutLimpio: "12345678", dv: "5" });
  });
  it("normaliza el DV 'k' a mayúscula", () => {
    expect(splitRutPrevired("9.876.543-k")).toEqual({ rutLimpio: "9876543", dv: "K" });
  });
  it("RUT vacío o inválido no revienta, devuelve vacío", () => {
    expect(splitRutPrevired("")).toEqual({ rutLimpio: "", dv: "" });
  });
});

describe("resolverCodigoNacionalidad", () => {
  it("sin dato asume chilena ('0')", () => {
    expect(resolverCodigoNacionalidad(undefined)).toBe("0");
    expect(resolverCodigoNacionalidad("")).toBe("0");
  });
  it("detecta 'chile' en el texto libre, sin distinguir mayúsculas", () => {
    expect(resolverCodigoNacionalidad("Chilena")).toBe("0");
    expect(resolverCodigoNacionalidad("CHILE")).toBe("0");
  });
  it("cualquier otra nacionalidad informada es '1' (extranjera)", () => {
    expect(resolverCodigoNacionalidad("Peruana")).toBe("1");
    expect(resolverCodigoNacionalidad("Venezolana")).toBe("1");
  });
});

describe("periodoAMMYYYY", () => {
  it("convierte YYYY-MM a mmyyyy", () => {
    expect(periodoAMMYYYY("2026-08")).toBe("082026");
    expect(periodoAMMYYYY("2026-01")).toBe("012026");
  });
  it("formato inválido devuelve vacío en vez de un valor corrupto", () => {
    expect(periodoAMMYYYY("2026/08")).toBe("");
    expect(periodoAMMYYYY("")).toBe("");
  });
});

describe("construirFilaPrevired105", () => {
  it("produce exactamente 105 columnas", () => {
    expect(construirFilaPrevired105(inputBase)).toHaveLength(105);
  });

  it("ubica RUT/DV/nombres en las columnas 1-5 (índices 0-4)", () => {
    const col = construirFilaPrevired105(inputBase);
    expect(col[0]).toBe("12345678");
    expect(col[1]).toBe("5");
    expect(col[2]).toBe("Pérez");
    expect(col[3]).toBe("Soto");
    expect(col[4]).toBe("Juan Andrés");
  });

  it("ubica el bloque AFP en las columnas 26-29 (índices 25-28)", () => {
    const col = construirFilaPrevired105(inputBase);
    expect(col[25]).toBe("05");
    expect(col[26]).toBe("900000");
    expect(col[27]).toBe("101500");
    expect(col[28]).toBe("14580");
  });

  it("ubica el bloque de salud en las columnas 75/77/80 (índices 74/76/79)", () => {
    const col = construirFilaPrevired105(inputBase);
    expect(col[74]).toBe("07");
    expect(col[76]).toBe("900000");
    expect(col[79]).toBe("63000");
    // las columnas intermedias del bloque (FUN, moneda, cotización pactada) no se completan
    expect(col[75]).toBe("");
    expect(col[77]).toBe("");
    expect(col[78]).toBe("");
  });

  it("ubica el bloque mutual en las columnas 96-98 (índices 95-97)", () => {
    const col = construirFilaPrevired105(inputBase);
    expect(col[95]).toBe("01");
    expect(col[96]).toBe("900000");
    expect(col[97]).toBe("8370");
  });

  it("ubica el bloque de cesantía en las columnas 100-102 (índices 99-101)", () => {
    const col = construirFilaPrevired105(inputBase);
    expect(col[99]).toBe("900000");
    expect(col[100]).toBe("5400");
    expect(col[101]).toBe("21600");
  });

  it("ubica el centro de costos/obra en la columna 105 (índice 104), truncado a 20 caracteres", () => {
    const col = construirFilaPrevired105({ ...inputBase, centroCostosObra: "X".repeat(30) });
    expect(col[104]).toHaveLength(20);
  });

  it("días trabajados van en la columna 13 (índice 12), acotados a 0-30", () => {
    expect(construirFilaPrevired105({ ...inputBase, diasTrabajados: 45 })[12]).toBe("30");
    expect(construirFilaPrevired105({ ...inputBase, diasTrabajados: -5 })[12]).toBe("0");
    expect(construirFilaPrevired105({ ...inputBase, diasTrabajados: 22 })[12]).toBe("22");
  });

  it("sexo se traduce a M/F, u vacío si no se conoce (nunca inventa un default)", () => {
    expect(construirFilaPrevired105({ ...inputBase, sexo: "femenino" })[5]).toBe("F");
    expect(construirFilaPrevired105({ ...inputBase, sexo: undefined })[5]).toBe("");
    expect(construirFilaPrevired105({ ...inputBase, sexo: "otro" })[5]).toBe("");
  });

  it("tramo 'NO' (sin cargas) deja las columnas de asignación familiar en blanco", () => {
    const col = construirFilaPrevired105({ ...inputBase, tramoAsignacionFamiliar: "NO", numeroCargas: 0 });
    expect(col[17]).toBe("");
    expect(col[18]).toBe("");
  });

  it("código de institución de salud vacío (Isapre sin identificar) se respeta tal cual, no se rellena con un valor inventado", () => {
    const col = construirFilaPrevired105({ ...inputBase, codigoInstitucionSalud: "" });
    expect(col[74]).toBe("");
  });

  it("tipo de pago usa el código del contrato o '01' por defecto, siempre a 2 dígitos", () => {
    expect(construirFilaPrevired105({ ...inputBase, tipoPagoCodigo: undefined })[7]).toBe("01");
    expect(construirFilaPrevired105({ ...inputBase, tipoPagoCodigo: "2" })[7]).toBe("02");
  });

  it("período desde/hasta (columnas 9-10) usan el mismo periodo mmyyyy", () => {
    const col = construirFilaPrevired105({ ...inputBase, periodo: "2026-03" });
    expect(col[8]).toBe("032026");
    expect(col[9]).toBe("032026");
  });

  it("las columnas 103-104 (RUT/DV pagadora de subsidio, layout v58) quedan en blanco", () => {
    // Antes se escribía ahí la cotización Ley 21.735: el layout oficial
    // reserva esas columnas para el RUT de la entidad pagadora del subsidio.
    const col = construirFilaPrevired105({ ...inputBase });
    expect(col[102]).toBe("");
    expect(col[103]).toBe("");
  });
});

describe("filaPrevired105ATexto", () => {
  it("une las 105 columnas con ';' (formato exigido por Previred)", () => {
    const texto = filaPrevired105ATexto(inputBase);
    expect(texto.split(";")).toHaveLength(105);
    expect(texto.startsWith("12345678;5;Pérez;Soto;")).toBe(true);
  });
});

describe("Previred layout v101 — campo 93 Tipo de Jornada (Tabla 22)", () => {
  it("traduce la jornada del contrato: completa=1, parcial=2", () => {
    expect(resolverTipoJornadaPrevired("ordinaria")).toBe("1");
    expect(resolverTipoJornadaPrevired("exenta")).toBe("1");
    expect(resolverTipoJornadaPrevired("parcial")).toBe("2");
    expect(resolverTipoJornadaPrevired(" PARCIAL ")).toBe("2");
  });

  it("sin dato o valor desconocido queda VACÍO (no se inventa)", () => {
    expect(resolverTipoJornadaPrevired(undefined)).toBe("");
    expect(resolverTipoJornadaPrevired(null)).toBe("");
    expect(resolverTipoJornadaPrevired("")).toBe("");
    expect(resolverTipoJornadaPrevired("por_turnos")).toBe("");
  });

  it("escribe el tipo de jornada en la columna 93 (índice 92) y mantiene 105 columnas", () => {
    const col = construirFilaPrevired105({ ...inputBase, tipoJornada: "2" });
    expect(col).toHaveLength(105);
    expect(col[92]).toBe("2");
    expect(construirFilaPrevired105({ ...inputBase, tipoJornada: "1" })[92]).toBe("1");
  });

  it("sin tipo de jornada deja la columna 93 vacía", () => {
    expect(construirFilaPrevired105(inputBase)[92]).toBe("");
  });

  it("no genera campos adivinados: 92, 94 y 95 (reforma) quedan vacíos mientras falte la especificación", () => {
    expect(REFORMA_SIN_CAMPO_EN_LAYOUT).toBe(true);
    const col = construirFilaPrevired105({ ...inputBase, tipoJornada: "1" });
    expect(col[91]).toBe("");
    expect(col[93]).toBe("");
    expect(col[94]).toBe("");
  });
});
