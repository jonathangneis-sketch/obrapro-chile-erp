/**
 * Certificados del portal: se renderiza el PDF de verdad (react-pdf en Node) para
 * comprobar que sale un documento válido, con el logo de la empresa y sin
 * certificar en blanco.
 */
import { describe, expect, it } from "vitest";
import { generarCertificadoAntiguedad, generarCertificadoCotizaciones } from "../certificadoPortalPdfService";
import type { LiquidacionSueldo } from "@/lib/domain/hr/remuneracionesTypes";

const PNG_1X1 = "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==";
const ORG = { razonSocial: "Constructora Alfa SpA", rut: "76.111.222-3", representanteLegal: "Juan Pérez", cargoRL: "Gerente general" };
const TRAB = {
  nombres: "Ana",
  apellidos: "Soto Pérez",
  rut: "12.345.678-5",
  cargoId: "CAPATAZ",
  tipoContrato: "indefinido",
  fechaIngreso: { toDate: () => new Date("2024-03-04T15:00:00.000Z") },
};
const esPdf = (b: Buffer) => b.subarray(0, 5).toString() === "%PDF-";

const liq = (periodo: string, estado = "emitida") =>
  ({
    id: `t_${periodo}`,
    periodo,
    estado,
    descuentoAFP: { monto: 100000, porcentaje: 11.44, institucion: "Habitat" },
    descuentoSalud: { monto: 70000, porcentaje: 7, institucion: "Fonasa" },
    descuentoSeguroCesantia: 6000,
  }) as unknown as LiquidacionSueldo;

describe("generarCertificadoAntiguedad", () => {
  it("renderiza un PDF válido", async () => {
    const buffer = await generarCertificadoAntiguedad({ organizacion: ORG, trabajador: TRAB, ahora: new Date("2026-10-15T15:00:00Z") });
    expect(esPdf(buffer)).toBe(true);
    expect(buffer.length).toBeGreaterThan(2000);
  });

  it("incrusta el logo de la empresa cuando lo tiene", async () => {
    const sinLogo = await generarCertificadoAntiguedad({ organizacion: ORG, trabajador: TRAB });
    const conLogo = await generarCertificadoAntiguedad({ organizacion: { ...ORG, logoDocumento: PNG_1X1 }, trabajador: TRAB });
    expect(esPdf(conLogo)).toBe(true);
    expect(conLogo.length).toBeGreaterThan(sinLogo.length);
  });

  it("no se cae si la empresa o la ficha traen poco (cargo desconocido, sin organización)", async () => {
    const buffer = await generarCertificadoAntiguedad({ organizacion: null, trabajador: { ...TRAB, cargoId: "CARGO_NUEVO", tipoContrato: undefined } });
    expect(esPdf(buffer)).toBe(true);
  });
});

describe("generarCertificadoCotizaciones", () => {
  it("renderiza el PDF con las liquidaciones emitidas del rango y deja fuera borradores y otros meses", async () => {
    const { buffer, resumen } = await generarCertificadoCotizaciones({
      organizacion: { ...ORG, logoDocumento: PNG_1X1 },
      trabajador: TRAB,
      liquidaciones: [liq("2026-07"), liq("2026-08", "pagada"), liq("2026-09", "borrador"), liq("2025-01")],
      desde: "2026-01",
      hasta: "2026-09",
    });
    expect(buffer && esPdf(buffer)).toBe(true);
    expect(resumen.filas.map((f) => f.periodo)).toEqual(["2026-07", "2026-08"]);
    expect(resumen.totales.total).toBe(2 * 176000);
  });

  it("no genera nada si en el rango no hay liquidaciones emitidas: nunca un certificado en blanco", async () => {
    const { buffer, resumen } = await generarCertificadoCotizaciones({
      organizacion: ORG,
      trabajador: TRAB,
      liquidaciones: [liq("2026-09", "borrador"), liq("2024-01")],
      desde: "2026-01",
      hasta: "2026-09",
    });
    expect(buffer).toBeNull();
    expect(resumen.cantidadPeriodos).toBe(0);
  });
});
