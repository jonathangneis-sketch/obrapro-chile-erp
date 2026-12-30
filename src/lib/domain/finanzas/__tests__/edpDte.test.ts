import { describe, it, expect } from "vitest";
import { edpCobraIva, errorTipoFacturaEdp, generarBorradorDteDesdeEdp } from "../edpDte";
import type { EstadoDePago } from "@/types/finanzas";

describe("generarBorradorDteDesdeEdp", () => {
  const edpAfecto: EstadoDePago = {
    id: "edp-101",
    organizationId: "org-demo",
    projectId: "proy-01",
    numeroEdp: 3,
    nombreCorto: "Obra Gruesa y Hormigones",
    fechaCorte: "2026-11-01",
    fechaEmision: "2026-11-02",
    porcentajeAvanceAcumulado: 45,
    montoNetoCobrado: 10_000_000,
    montoIvaCobrado: 1_900_000,
    montoTotalCobrado: 11_900_000,
    porcentajeRetencionGarantia: 5,
    montoRetencionGarantia: 500_000,
    montoLiquidoAPagar: 11_400_000,
    facturado: false,
    estadoPago: "pendiente",
    flujoEstado: "aprobado_mandante",
    creadoPor: "usr-01",
  };

  const mandanteValido = {
    rut: "76.123.456-7",
    razonSocial: "Inmobiliaria y Constructora Norte SpA",
    giro: "Construcción de edificios y obras de ingeniería",
    direccion: "Av. Providencia 1234, Of. 501",
    comuna: "Providencia",
    ciudad: "Santiago",
    email: "facturacion@inmobnorte.cl",
  };

  it("genera un borrador de DTE 33 (Factura Afecta) con IVA 19% y montos correctos", () => {
    const dte = generarBorradorDteDesdeEdp({
      edp: edpAfecto,
      mandante: mandanteValido,
      afecta: true,
      fechaEmision: "2026-11-05",
    });

    expect(dte.tipoDocumento).toBe(33);
    expect(dte.afecta).toBe(true);
    expect(dte.montoNeto).toBe(10_000_000);
    expect(dte.montoIva).toBe(1_900_000);
    expect(dte.montoTotal).toBe(11_900_000);
    expect(dte.montoRetencionGarantia).toBe(500_000);
    expect(dte.montoLiquidoCobro).toBe(11_400_000);
    expect(dte.fechaEmision).toBe("2026-11-05");
    // Vencimiento legal a 30 días
    expect(dte.fechaVencimiento).toBe("2026-12-05");
    expect(dte.claveIdempotencia).toBe("edp_proy-01_edp-101");
    expect(dte.receptor.rut).toBe("76.123.456-7");
    expect(dte.receptor.razonSocial).toBe("Inmobiliaria y Constructora Norte SpA");
  });

  it("genera un borrador de DTE 34 (Factura Exenta) cuando afecta es false", () => {
    const dte = generarBorradorDteDesdeEdp({
      edp: edpAfecto,
      mandante: mandanteValido,
      afecta: false,
    });

    expect(dte.tipoDocumento).toBe(34);
    expect(dte.afecta).toBe(false);
    expect(dte.montoNeto).toBe(0);
    expect(dte.montoExento).toBe(10_000_000);
    expect(dte.montoIva).toBe(0);
    expect(dte.montoTotal).toBe(10_000_000);
  });

  it("lanza error si falta el RUT o razón social del mandante", () => {
    expect(() =>
      generarBorradorDteDesdeEdp({
        edp: edpAfecto,
        mandante: { ...mandanteValido, rut: "" },
      }),
    ).toThrow("El RUT del mandante es obligatorio");

    expect(() =>
      generarBorradorDteDesdeEdp({
        edp: edpAfecto,
        mandante: { ...mandanteValido, razonSocial: "" },
      }),
    ).toThrow("La razón social del mandante es obligatoria");
  });

  it("desglosa líneas si el EDP contiene detalle de partidas", () => {
    const edpConLineas: EstadoDePago = {
      ...edpAfecto,
      lineas: [
        {
          partidaId: "p-01",
          codigoPartida: "1.1",
          descripcionPartida: "Excavación masiva",
          unidad: "m3",
          cantidadEjecutadaPeriodo: 50,
          cantidadEjecutadaAnterior: 0,
          cantidadAcumulada: 50,
          cantidadTotal: 100,
          precioUnitario: 20_000,
          montoCobrarPeriodo: 1_000_000,
        },
        {
          partidaId: "p-02",
          codigoPartida: "1.2",
          descripcionPartida: "Hormigón H25 fundaciones",
          unidad: "m3",
          cantidadEjecutadaPeriodo: 90,
          cantidadEjecutadaAnterior: 0,
          cantidadAcumulada: 90,
          cantidadTotal: 200,
          precioUnitario: 100_000,
          montoCobrarPeriodo: 9_000_000,
        },
      ],
    };

    const dte = generarBorradorDteDesdeEdp({
      edp: edpConLineas,
      mandante: mandanteValido,
    });

    expect(dte.lineas).toHaveLength(2);
    expect(dte.lineas[0].nombre).toBe("Excavación masiva");
    expect(dte.lineas[0].total).toBe(1_000_000);
    expect(dte.lineas[1].nombre).toBe("Hormigón H25 fundaciones");
    expect(dte.lineas[1].total).toBe(9_000_000);
  });

  it("con valorización a precio, las líneas de partidas + recargos suman el neto facturado", () => {
    const dte = generarBorradorDteDesdeEdp({
      edp: {
        ...edpAfecto,
        montoNetoCobrado: 13_400_000,
        lineas: [
          {
            partidaId: "p1",
            codigoPartida: "1.1",
            descripcionPartida: "Hormigón",
            unidad: "m3",
            precioUnitario: 100_000,
            cantidadTotal: 200,
            cantidadEjecutadaAnterior: 0,
            cantidadEjecutadaPeriodo: 100,
            cantidadAcumulada: 100,
            montoCobrarPeriodo: 10_000_000,
          },
        ],
        valorizacion: {
          costoDirecto: 10_000_000,
          costosIndirectos: 2_000_000,
          gastosGenerales: 300_000,
          imprevistos: 300_000,
          utilidad: 800_000,
          neto: 13_400_000,
          factorVenta: 1.34,
          configuracion: { version: 2, ambito: "proyecto" },
        },
      },
      mandante: mandanteValido,
      afecta: true,
    });
    expect(dte.montoNeto).toBe(13_400_000);
    expect(dte.lineas.map((l) => l.nombre)).toEqual([
      "Hormigón",
      "Costos indirectos de obra",
      "Gastos generales",
      "Imprevistos",
      "Utilidad",
    ]);
    expect(dte.lineas.reduce((s, l) => s + l.total, 0)).toBe(dte.montoNeto);
  });

  it("el líquido de una factura exenta de un EDP con IVA nunca supera el total facturado", () => {
    // Caso del bug: neto 10.000.000, IVA 19 %, retención 5 %, facturado exento.
    const dte = generarBorradorDteDesdeEdp({ edp: edpAfecto, mandante: mandanteValido, afecta: false });
    expect(dte.montoTotal).toBe(10_000_000);
    expect(dte.montoLiquidoCobro).toBe(9_500_000);
    expect(dte.montoLiquidoCobro).toBeLessThanOrEqual(dte.montoTotal);
  });
});

describe("tipo de factura según el IVA del EDP", () => {
  it("edpCobraIva: >0 afecto, 0 exento, sin campo = sin dato", () => {
    expect(edpCobraIva({ montoIvaCobrado: 1_900_000 })).toBe(true);
    expect(edpCobraIva({ montoIvaCobrado: 0 })).toBe(false);
    expect(edpCobraIva({} as { montoIvaCobrado: number })).toBeNull();
  });

  it("errorTipoFacturaEdp rechaza facturar exento un EDP cobrado con IVA, y al revés", () => {
    expect(errorTipoFacturaEdp({ montoIvaCobrado: 1_900_000 }, false)).toMatch(/Factura Afecta \(DTE 33\)/);
    expect(errorTipoFacturaEdp({ montoIvaCobrado: 0 }, true)).toMatch(/Factura Exenta \(DTE 34\)/);
    expect(errorTipoFacturaEdp({ montoIvaCobrado: 1_900_000 }, true)).toBeNull();
    expect(errorTipoFacturaEdp({ montoIvaCobrado: 0 }, false)).toBeNull();
    // EDP antiguo sin IVA guardado: no hay con qué comparar.
    expect(errorTipoFacturaEdp({} as { montoIvaCobrado: number }, false)).toBeNull();
  });
});
