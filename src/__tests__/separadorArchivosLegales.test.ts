/**
 * Previred y LRE son archivos separados por «;» sin comillas: un «;» o un salto
 * de línea dentro de un texto corre las columnas o agrega filas.
 */
import { describe, expect, it } from "vitest";
import { sinSeparadores } from "@/lib/export/celdaSegura";
import { filaPrevired105ATexto, type FilaPreviredInput } from "@/lib/domain/hr/previredArchivo";
import { ENCABEZADO_LRE, filaLREATexto } from "@/lib/domain/hr/lreArchivo";
import { ExportService } from "@/lib/services/ExportService";
import { generarLRE } from "@/lib/services/lreService";
import type { LiquidacionSueldo } from "@/lib/domain/hr/remuneracionesTypes";

const MALO = "Juan;=1+1\r\nPerez";

const previred = (periodo: string): FilaPreviredInput => ({
  rut: "12.345.678-5",
  apellidoPaterno: MALO,
  apellidoMaterno: MALO,
  nombres: MALO,
  periodo,
  diasTrabajados: 30,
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
  centroCostosObra: "Obra;A\nB",
});

const liq = {
  trabajadorId: "t1",
  trabajadorNombre: MALO,
  trabajadorRut: "12.345.678-5",
  periodo: "2026-10",
  estado: "emitida",
  tipoContrato: "indefinido",
  proyectoId: "p;1",
  sueldoBase: 800_000,
  totalImponible: 800_000,
  totalHaberes: 800_000,
  alcanceLiquido: 650_000,
  descuentoAFP: { institucion: "Habitat;x", monto: 90_000 },
  descuentoSalud: { institucion: "Fonasa\nx", monto: 56_000 },
  impuestoUnico: -1,
} as unknown as LiquidacionSueldo;

describe("separadores dentro de textos en archivos legales", () => {
  it("sinSeparadores cambia «;» y saltos por un espacio y no toca números", () => {
    expect(sinSeparadores("a;b\r\nc\nd\re")).toBe("a b c d e");
    expect(sinSeparadores(-1500)).toBe(-1500);
  });

  it.each(["2026-10", "2026-07"])("Previred %s mantiene 105 columnas en una línea", (periodo) => {
    const linea = filaPrevired105ATexto(previred(periodo));
    expect(linea).not.toMatch(/[\r\n]/);
    expect(linea.split(";")).toHaveLength(105);
    expect(linea.split(";")[26]).toBe("900000");
  });

  const columnas = ENCABEZADO_LRE.split(";").length;

  it("LRE (fila y archivo completo) mantiene las columnas", () => {
    const fila = filaLREATexto({ liquidacion: liq, rutLimpio: "12345678", dv: "5", rutObra: "1;2" });
    expect(fila).not.toMatch(/[\r\n]/);
    expect(fila.split(";")).toHaveLength(columnas);

    const archivo = ExportService.generateLREFile([liq], "76123456-7").split("\r\n");
    expect(archivo).toHaveLength(2);
    expect(archivo[1]).not.toMatch(/[\r\n]/);
    expect(archivo[1].split(";")).toHaveLength(columnas);
    expect(archivo[1].split(";")[2]).toBe("Juan =1+1 Perez");
  });

  it("el LRE de lreService mantiene las columnas", () => {
    const [cabecera, ...filas] = generarLRE("2026-10", [liq], new Map(), {
      rut: "76123456-7",
      razonSocial: "X",
    }).csv.split("\r\n");
    expect(filas).toHaveLength(1);
    expect(filas[0]).not.toMatch(/[\r\n]/);
    expect(filas[0].split(";")).toHaveLength(cabecera.split(";").length);
  });
});
