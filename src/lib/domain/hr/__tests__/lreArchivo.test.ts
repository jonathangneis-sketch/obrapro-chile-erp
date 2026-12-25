import { describe, it, expect } from "vitest";
import {
  construirFilaLRE,
  filaLREATexto,
  resolverCodigoCausalDT,
  nombreArchivoLRE,
  formatearFechaDT,
  codificarLatin1,
  ENCABEZADO_LRE,
  CODIGO_DT_CAUSAL_TERMINO,
  type FilaLREInput,
} from "../lreArchivo";
import type { LiquidacionSueldo } from "../remuneracionesTypes";

const liquidacionBase: LiquidacionSueldo = {
  id: "liq-1",
  trabajadorId: "t-1",
  trabajadorNombre: "Juan Pérez Soto",
  trabajadorRut: "12345678-5",
  tipoContrato: "indefinido",
  periodo: "2026-08",
  diasTrabajados: 30,
  proyectoId: "proy-1",
  sueldoBase: 900_000,
  horasExtrasMonto: 20_000,
  gratificacionLegal: 100_000,
  totalImponible: 1_020_000,
  asignacionMovilizacion: 30_000,
  asignacionColacion: 40_000,
  viaticos: 0,
  totalNoImponible: 70_000,
  totalHaberes: 1_090_000,
  descuentoAFP: { porcentaje: 11.44, monto: 116_688, institucion: "Cuprum" },
  descuentoSalud: { porcentaje: 7, monto: 71_400, institucion: "fonasa" },
  descuentoSeguroCesantia: 6_120,
  impuestoUnico: 0,
  itemsDescuentosAdicionales: [],
  totalDescuentos: 194_208,
  alcanceLiquido: 895_792,
  costoEmpleador: {
    sueldoBruto: 1_090_000,
    sis: 16_524,
    mutual: 9_486,
    tasaMutualTotal: 0.0093,
    afcEmpleador: 24_480,
    ccaf: 0,
    totalLeyesSocialesEmpleador: 50_490,
    costoTotalEmpleador: 1_140_490,
    reformaPrevisional: { capitalizacionIndividual: 0, rentabilidadProtegida: 0, seguroSocial: 0, total: 0, tasaTotal: 0 },
  },
  estado: "emitida",
  organizationId: "org-1",
  generadaEn: "2026-08-31T00:00:00.000Z",
};

const inputBase: FilaLREInput = {
  liquidacion: liquidacionBase,
  rutLimpio: "12345678",
  dv: "5",
  fechaInicioContrato: "2024-01-15",
  rutObra: "76.111.222-3",
};

describe("resolverCodigoCausalDT", () => {
  it("mapea las causales del Art. 159 verificadas contra la Tabla N°1 del instructivo DT", () => {
    expect(resolverCodigoCausalDT("159_1")).toBe("3");
    expect(resolverCodigoCausalDT("159_2")).toBe("4");
    expect(resolverCodigoCausalDT("159_4")).toBe("6");
    expect(resolverCodigoCausalDT("159_5")).toBe("7");
  });

  it("Art. 160 y 161 no tienen código DT confirmado — devuelve undefined en vez de adivinar", () => {
    expect(resolverCodigoCausalDT("160")).toBeUndefined();
    expect(resolverCodigoCausalDT("161")).toBeUndefined();
  });

  it("sin causal (trabajador vigente, no finiquitado) devuelve undefined", () => {
    expect(resolverCodigoCausalDT(undefined)).toBeUndefined();
  });

  it("la tabla no tiene códigos DT duplicados entre causales distintas", () => {
    const codigos = Object.values(CODIGO_DT_CAUSAL_TERMINO);
    expect(new Set(codigos).size).toBe(codigos.length);
  });
});

describe("nombreArchivoLRE", () => {
  it("sigue la convención oficial rutempleador_aaaamm", () => {
    expect(nombreArchivoLRE("76111222", "2026-08")).toBe("76111222_202608");
  });
});

describe("formatearFechaDT", () => {
  it("formatea una fecha ISO a dd/mm/aaaa", () => {
    expect(formatearFechaDT("2024-01-15")).toBe("15/01/2024");
  });
  it("formatea un objeto con toDate() (Timestamp-like)", () => {
    expect(formatearFechaDT({ toDate: () => new Date(2026, 7, 21) })).toBe("21/08/2026");
  });
  it("sin fecha o inválida, devuelve cadena vacía en vez de 'Invalid Date'", () => {
    expect(formatearFechaDT(undefined)).toBe("");
    expect(formatearFechaDT(null)).toBe("");
    expect(formatearFechaDT("no-es-una-fecha")).toBe("");
  });

  it("no corre la fecha un día en zonas horarias detrás de UTC", () => {
    // El bug real: `new Date("2024-01-15")` se interpreta como medianoche UTC,
    // y `getDate()` la lee en la zona local. En Chile (UTC−3/−4) eso daba el
    // día 14, y el LRE que va a la DT salía con todas las fechas de contrato
    // corridas un día.
    //
    // Era invisible desde un servidor en UTC: solo fallaba en la máquina donde
    // de verdad se genera el archivo. Por eso el test fija la zona en vez de
    // confiar en la del entorno.
    const tzOriginal = process.env.TZ;
    try {
      for (const tz of ["America/Santiago", "Pacific/Kiritimati", "UTC"]) {
        process.env.TZ = tz;
        expect(formatearFechaDT("2024-01-15"), `zona ${tz}`).toBe("15/01/2024");
        expect(formatearFechaDT("2026-12-31"), `zona ${tz}`).toBe("31/12/2026");
      }
    } finally {
      process.env.TZ = tzOriginal;
    }
  });
});

describe("codificarLatin1", () => {
  it("codifica caracteres acentuados y ñ dentro del rango Latin-1 exacto", () => {
    const bytes = codificarLatin1("Peña Muñoz áéíóú");
    // "ñ" es U+00F1 = 0xF1 en Latin-1
    const idx = "Peña Muñoz áéíóú".indexOf("ñ");
    expect(bytes[idx]).toBe(0xf1);
  });
  it("un carácter fuera de Latin-1 se reemplaza por '?' en vez de romper la conversión", () => {
    const bytes = codificarLatin1("🚧");
    expect(bytes[0]).toBe(0x3f);
  });
});

describe("construirFilaLRE / filaLREATexto", () => {
  it("tiene tantas columnas como el encabezado ENCABEZADO_LRE", () => {
    const fila = construirFilaLRE(inputBase);
    expect(fila).toHaveLength(ENCABEZADO_LRE.split(";").length);
  });

  it("incluye RUT/DV, nombre y fecha de inicio de contrato en dd/mm/aaaa", () => {
    const fila = construirFilaLRE(inputBase);
    expect(fila[0]).toBe("12345678");
    expect(fila[1]).toBe("5");
    expect(fila[2]).toBe("Juan Pérez Soto");
    expect(fila[3]).toBe("15/01/2024");
  });

  it("sin causal, las columnas de causal quedan vacías (trabajador vigente)", () => {
    const fila = construirFilaLRE(inputBase);
    expect(fila[5]).toBe(""); // 1104 código
    expect(fila[6]).toBe(""); // literal
  });

  it("con causal 159_5, incluye el código DT 7 y el texto legible — antes el LRE no tenía ninguna columna de causal", () => {
    const fila = construirFilaLRE({ ...inputBase, causal: "159_5" });
    expect(fila[5]).toBe("7");
    expect(fila[6]).toContain("159 N°5");
  });

  it("incluye los días trabajados reales del periodo, no un 30 fijo cuando el dato es distinto", () => {
    const fila = construirFilaLRE({
      ...inputBase,
      liquidacion: { ...liquidacionBase, diasTrabajados: 18 },
    });
    expect(fila[8]).toBe("18");
  });

  it("liquidaciones sin diasTrabajados (legacy) caen a 30 como valor documentado, no a 0", () => {
    const { diasTrabajados, ...legacySinDias } = liquidacionBase;
    void diasTrabajados;
    const fila = construirFilaLRE({ ...inputBase, liquidacion: legacySinDias as LiquidacionSueldo });
    expect(fila[8]).toBe("30");
  });

  it("incluye el RUT de obra y el proyectoId de la liquidación", () => {
    const fila = construirFilaLRE(inputBase);
    const col = (nombre: string) => fila[ENCABEZADO_LRE.split(";").indexOf(nombre)];
    expect(col("RUT_Obra")).toBe("76.111.222-3");
    expect(col("Proyecto_Id")).toBe("proy-1");
  });

  it("declara la gratificación (2106) y el total imponible (5210)", () => {
    const fila = construirFilaLRE(inputBase);
    const enc = ENCABEZADO_LRE.split(";");
    expect(fila).toHaveLength(enc.length);
    expect(fila[enc.indexOf("2106_Gratificacion_Mensual")]).toBe(String(Math.round(liquidacionBase.gratificacionLegal ?? 0)));
    expect(fila[enc.indexOf("5210_Total_Haberes_Imponibles_Tributables")]).toBe(String(Math.round(liquidacionBase.totalImponible)));
  });

  it("filaLREATexto une las columnas con ';' y respeta el largo del encabezado", () => {
    const texto = filaLREATexto(inputBase);
    expect(texto.split(";")).toHaveLength(ENCABEZADO_LRE.split(";").length);
  });
});

describe("construirFilaLRE — total de leyes sociales sin el SIS doble (ago-dic 2026)", () => {
  const costoLegado = {
    sueldoBruto: 1_090_000,
    sis: 17_800,
    mutual: 9_300,
    tasaMutualTotal: 0.0093,
    afcEmpleador: 24_000,
    ccaf: 0,
    totalLeyesSocialesEmpleador: 17_800 + 9_300 + 24_000 + 35_000,
    costoTotalEmpleador: 1_176_100,
    reformaPrevisional: { capitalizacionIndividual: 1_000, rentabilidadProtegida: 9_000, seguroSocial: 25_000, total: 35_000, tasaTotal: 0.035 },
  };
  const fila = (periodo: string, costo: typeof costoLegado) =>
    construirFilaLRE({ ...inputBase, liquidacion: { ...liquidacionBase, periodo, costoEmpleador: costo } });

  it("una liquidación guardada de 2026-09 declara 68.300 y no 86.100", () => {
    const f = fila("2026-09", costoLegado);
    expect(f).toContain("68300");
    expect(f).not.toContain("86100");
  });

  it("antes de agosto 2026 (SIS aparte) el total se declara tal cual", () => {
    const f = fila("2026-07", { ...costoLegado, reformaPrevisional: { ...costoLegado.reformaPrevisional, total: 10_000 }, totalLeyesSocialesEmpleador: 61_100 });
    expect(f).toContain("61100");
  });

  it("el monto del SIS sigue como columna informativa", () => {
    expect(fila("2026-09", costoLegado)).toContain("17800");
  });
});
