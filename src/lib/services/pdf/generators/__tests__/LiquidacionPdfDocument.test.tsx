/**
 * Liquidación de sueldo (PDF): estructura del diseño operativo.
 * Todos los datos son inventados; no hay personas ni empresas reales.
 */
import React from "react";
import { describe, expect, it } from "vitest";
import { renderToBuffer } from "@react-pdf/renderer";
import pdfParse from "pdf-parse";
import type { LiquidacionSueldo } from "@/lib/domain/hr/remuneracionesTypes";
import { generarMatrizQR } from "@/lib/utils/qrMatrix";
import {
  LiquidacionPdfDocument,
  detalleImpuestoUnico,
  lineaEmpresa,
  type LiquidacionPdfProps,
} from "../LiquidacionPdfDocument";

const URL_VERIFICACION = "https://ejemplo.test/portal/verificar/liq_demo?c=ABCD-1234-EFGH-5678";

function liquidacionBase(extra: Partial<LiquidacionSueldo> = {}): LiquidacionSueldo {
  return {
    id: "liq_demo",
    trabajadorId: "t1",
    trabajadorNombre: "Juan Perez Soto",
    trabajadorRut: "12.345.678-5",
    tipoContrato: "indefinido",
    periodo: "2026-11",
    diasTrabajados: 30,
    sueldoBase: 645000,
    horasExtrasMonto: 50167,
    horasExtrasHoras: 7,
    valorHoraExtra: 7167,
    gratificacionLegal: 219115,
    itemsHaberesImponibles: [{ id: "b1", concepto: "Bono compensación", tipo: "haber_imponible", monto: 664833 }],
    totalImponible: 1579115,
    asignacionMovilizacion: 0,
    asignacionColacion: 0,
    totalNoImponible: 0,
    totalHaberes: 1579115,
    descuentoAFP: { institucion: "Modelo", porcentaje: 10.58, monto: 167070 },
    descuentoSalud: { institucion: "Fonasa", porcentaje: 7, monto: 110538 },
    descuentoSeguroCesantia: 9475,
    impuestoUnico: 12564,
    totalDescuentos: 299647,
    alcanceLiquido: 1279468,
    estado: "emitida",
    organizationId: "org1",
    generadaEn: "2026-12-01T00:00:00.000Z",
    ...extra,
  } as unknown as LiquidacionSueldo;
}

const completa = () =>
  liquidacionBase({
    asignacionMovilizacion: 25000,
    asignacionColacion: 30000,
    totalNoImponible: 55000,
    totalHaberes: 1634115,
    itemsDescuentosAdicionales: [{ id: "d1", concepto: "Anticipo de sueldo", tipo: "descuento", monto: 50000 }],
    totalDescuentos: 349647,
    alcanceLiquido: 1284468,
  });

async function textoDe(liquidacion: LiquidacionSueldo, extra: Partial<LiquidacionPdfProps> = {}) {
  const props: LiquidacionPdfProps = {
    liquidacion,
    trabajador: {
      nombres: "Juan",
      apellidos: "Perez Soto",
      rut: "12.345.678-5",
      cargo: "Técnico",
      proyectoNombre: "Inspección terreno",
      fechaIngreso: "2024-03-01",
    },
    empresa: { nombre: "Constructora Demo SpA", rut: "76.123.456-7", direccion: "Av. Ejemplo 123", comuna: "Santiago" },
    qrMatriz: generarMatrizQR(URL_VERIFICACION, { nivel: "M" }),
    verificationUrl: URL_VERIFICACION,
    codigoVerificacion: "ABCD-1234-EFGH-5678",
    numeroDocumento: "2026-11-A1B2C3",
    ...extra,
  };
  const pdf = await renderToBuffer(React.createElement(LiquidacionPdfDocument, props) as Parameters<typeof renderToBuffer>[0]);
  const parsed = await pdfParse(pdf);
  return { texto: parsed.text.replace(/\s+/g, " "), paginas: parsed.numpages, pdf };
}

describe("LiquidacionPdfDocument — diseño operativo", () => {
  it("trae título, período, ficha del trabajador con la empresa y una sola hoja", async () => {
    const { texto, paginas, pdf } = await textoDe(completa());
    expect(pdf.subarray(0, 5).toString()).toBe("%PDF-");
    expect(paginas).toBe(1);
    expect(texto.toUpperCase()).toContain("LIQUIDACIÓN DE SUELDO");
    expect(texto).toContain("Noviembre 2026");
    // La línea superior va con letras espaciadas: se compara sin espacios.
    expect(texto.toUpperCase().replace(/\s/g, "")).toContain("REMUNERACIONES·ART.54CÓDIGODELTRABAJO");
    for (const dato of ["Juan Perez Soto", "12.345.678-5", "Indefinido", "Técnico", "Inspección terreno", "01-03-2024"]) {
      expect(texto).toContain(dato);
    }
    // La empresa va en la ficha, con su RUT y domicilio (antes iba solo arriba).
    expect(texto).toContain("Constructora Demo SpA · RUT 76.123.456-7 · Av. Ejemplo 123, Santiago");
    expect(texto).toContain("Pág. 1 de 1");
  }, 60_000);

  it("ordena los haberes como el diseño: sueldo, gratificación, horas extras y demás", async () => {
    const { texto } = await textoDe(completa());
    const orden = ["Sueldo base", "Gratificación legal", "Horas extras", "Bono compensación"].map((t) => texto.indexOf(t));
    expect(orden.every((i) => i >= 0)).toBe(true);
    expect([...orden].sort((a, b) => a - b)).toEqual(orden);
  }, 60_000);

  it("muestra totales por columna, el líquido a ancho completo y la cifra en letras", async () => {
    const { texto } = await textoDe(completa());
    for (const t of ["TOTAL IMPONIBLE", "TOTAL NO IMPONIBLE", "TOTAL HABERES", "TOTAL DESCUENTOS"]) {
      expect(texto.toUpperCase()).toContain(t);
    }
    expect(texto).toContain("$1.579.115");
    expect(texto).toContain("$1.634.115");
    expect(texto).toContain("-$349.647");
    expect(texto).toContain("$1.284.468");
    expect(texto).toContain("Son un millón doscientos ochenta y cuatro mil cuatrocientos sesenta y ocho pesos.");
    // Los descuentos legales y los otros descuentos van en una sola tabla.
    expect(texto).toContain("Anticipo de sueldo");
    expect(texto.toUpperCase()).not.toContain("OTROS DESCUENTOS");
  }, 60_000);

  it("no imprime el QR ni el código de verificación (son internos) y conserva la firma de recibo", async () => {
    const { texto } = await textoDe(completa());
    const mayus = texto.toUpperCase();
    expect(mayus).not.toContain("VERIFICACIÓN");
    expect(mayus).not.toContain("ESCANEE");
    expect(texto).not.toContain("ABCD-1234-EFGH-5678");
    expect(texto).not.toContain("ejemplo.test");
    expect(texto).toContain("Recibí conforme el líquido indicado");
    expect(texto).toContain("Documento emitido con ObraPro");
    expect(texto).toContain("Pág. 1 de 1");
  }, 60_000);

  it("si el trabajador ya firmó, lo dice bajo la firma", async () => {
    const firmada = await textoDe(liquidacionBase({ firmadaEn: "2026-12-05T15:00:00.000Z" }));
    expect(firmada.texto).toContain("Firmada electrónicamente por el trabajador el 05-12-2026");
    const sinFirmar = await textoDe(liquidacionBase());
    expect(sinFirmar.texto).not.toContain("Firmada electrónicamente");
  }, 60_000);

  it("sin haberes no imponibles: un solo total de haberes y sin la sección", async () => {
    const { texto } = await textoDe(liquidacionBase());
    expect(texto.toUpperCase()).not.toContain("NO IMPONIBLES");
    expect(texto.toUpperCase()).not.toContain("TOTAL IMPONIBLE");
    expect((texto.toUpperCase().match(/TOTAL HABERES/g) ?? []).length).toBe(1);
    expect(texto).toContain("$1.279.468");
  }, 60_000);

  it("una isapre escrita con su nombre propio (sin la palabra Isapre) tampoco imprime una base exacta", async () => {
    const colmena = await textoDe(
      liquidacionBase({ descuentoSalud: { institucion: "Colmena", porcentaje: 7, monto: 150000 } as LiquidacionSueldo["descuentoSalud"] }),
    );
    expect(colmena.texto).not.toContain("sobre total tributable");
    expect(colmena.texto).toContain("Art. 42 N°1 LIR");
  }, 60_000);

  it("con Fonasa informa la base tributable exacta; con Isapre no inventa una", async () => {
    const fonasa = await textoDe(liquidacionBase());
    expect(fonasa.texto).toContain("sobre total tributable $1.292.032");
    const isapre = await textoDe(
      liquidacionBase({ descuentoSalud: { institucion: "Isapre", porcentaje: 7, monto: 150000 } as LiquidacionSueldo["descuentoSalud"] }),
    );
    expect(isapre.texto).not.toContain("sobre total tributable");
    expect(isapre.texto).toContain("Art. 42 N°1 LIR");
  }, 60_000);

  it("arriba solo va el logo: no repite el giro ni el teléfono del membrete", async () => {
    const sinLogo = await textoDe(liquidacionBase(), {
      empresa: { nombre: "Constructora Demo SpA", rut: "76.123.456-7", giro: "Giro Demo Obras", telefono: "+56 2 0000 0000" },
    });
    // Arriba solo va el logo: giro y teléfono del membrete completo no aparecen.
    expect(sinLogo.texto).not.toContain("Giro Demo Obras");
    expect(sinLogo.texto).not.toContain("+56 2 0000 0000");
  }, 60_000);
});

describe("helpers de la liquidación", () => {
  it("lineaEmpresa une razón social, RUT y domicilio y omite lo que falta", () => {
    expect(lineaEmpresa({ nombre: "Demo SpA", rut: "76.123.456-7", direccion: "Calle 1", comuna: "Ñuñoa" })).toBe(
      "Demo SpA · RUT 76.123.456-7 · Calle 1, Ñuñoa",
    );
    expect(lineaEmpresa({ nombre: "Demo SpA", rut: "" })).toBe("Demo SpA");
  });

  it("detalleImpuestoUnico: base = imponible − AFP − salud − cesantía solo con Fonasa", () => {
    const liq = liquidacionBase();
    expect(detalleImpuestoUnico(liq, false)).toBe("Art. 42 N°1 LIR · sobre total tributable $1.292.032");
    expect(detalleImpuestoUnico(liq, true)).toBe("Art. 42 N°1 LIR · tabla del período");
  });
});
