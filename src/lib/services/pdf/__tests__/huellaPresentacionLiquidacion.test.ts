/**
 * Huella de presentación de la liquidación: decide cuándo un PDF ya emitido se
 * vuelve a generar (logo nuevo, domicilio nuevo, firma, diseño nuevo) sin tocar
 * sus cifras. Datos inventados.
 */
import { describe, expect, it, vi } from "vitest";

vi.mock("@/lib/firebaseAdmin", () => ({ adminStorage: {}, adminDb: {} }));

import { huellaPresentacionLiquidacion, contenidoHashLiquidacion } from "../liquidacionPdfService";
import type { LiquidacionSueldo } from "@/lib/domain/hr/remuneracionesTypes";

const empresa = { nombre: "Constructora Demo SpA", rut: "76.123.456-7", direccion: "Av. Ejemplo 123", comuna: "Santiago" };

describe("huellaPresentacionLiquidacion", () => {
  it("es estable con los mismos datos", () => {
    expect(huellaPresentacionLiquidacion({}, empresa)).toBe(huellaPresentacionLiquidacion({}, { ...empresa }));
  });

  it("cambia cuando la empresa sube o cambia su logo", () => {
    const sinLogo = huellaPresentacionLiquidacion({}, empresa);
    const conLogo = huellaPresentacionLiquidacion({}, { ...empresa, logo: "data:image/png;base64,AAAA" });
    const otroLogo = huellaPresentacionLiquidacion({}, { ...empresa, logo: "data:image/png;base64,BBBB" });
    expect(conLogo).not.toBe(sinLogo);
    expect(otroLogo).not.toBe(conLogo);
  });

  it("cambia con el domicilio de la empresa y con la firma del trabajador", () => {
    const base = huellaPresentacionLiquidacion({}, empresa);
    expect(huellaPresentacionLiquidacion({}, { ...empresa, direccion: "Calle Nueva 456" })).not.toBe(base);
    expect(huellaPresentacionLiquidacion({ firmadaEn: "2026-12-05T15:00:00.000Z" }, empresa)).not.toBe(base);
  });

  it("no cambia con datos que el PDF de la liquidación no imprime", () => {
    const base = huellaPresentacionLiquidacion({}, empresa);
    expect(huellaPresentacionLiquidacion({}, { ...empresa, giro: "Obras", telefono: "+56 2 0000 0000" })).toBe(base);
  });
});

describe("contenidoHashLiquidacion", () => {
  it("cambia si cambia una cifra y no por cambiar la presentación", () => {
    const liq = {
      id: "liq1",
      organizationId: "org1",
      trabajadorId: "t1",
      trabajadorRut: "12.345.678-5",
      trabajadorNombre: "Juan Perez",
      periodo: "2026-11",
      tipoContrato: "indefinido",
      sueldoBase: 645000,
      totalImponible: 645000,
      totalNoImponible: 0,
      totalHaberes: 645000,
      descuentoAFP: { institucion: "Modelo", porcentaje: 10.58, monto: 68241 },
      descuentoSalud: { institucion: "Fonasa", porcentaje: 7, monto: 45150 },
      descuentoSeguroCesantia: 3870,
      totalDescuentos: 117261,
      alcanceLiquido: 527739,
      generadaEn: "2026-12-01T00:00:00.000Z",
    } as unknown as LiquidacionSueldo;
    const base = contenidoHashLiquidacion(liq);
    expect(contenidoHashLiquidacion({ ...liq, pdfPresentacion: "x", firmadaEn: "2026-12-05" })).toBe(base);
    expect(contenidoHashLiquidacion({ ...liq, alcanceLiquido: 527740 })).not.toBe(base);
  });
});
