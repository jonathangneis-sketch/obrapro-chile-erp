import { describe, it, expect, vi, beforeEach } from "vitest";

/**
 * F29 (IVA, PPM y retención de honorarios): se prueba la MECÁNICA del cálculo.
 * La tasa de retención se simula con valores de prueba (no son cifras legales):
 * la tabla real vive en `kernel/constants/tributario` y tiene su propio test.
 */
const h = vi.hoisted(() => ({ tasa: vi.fn() }));
vi.mock("@/lib/kernel/constants/tributario", () => ({
  getRetencionHonorariosTasa: (d: Date) => h.tasa(d),
}));

import { F29Calculator } from "../f29Calculator";
import type { EstadoDePago, Gasto } from "@/types/finanzas";

const TASA_2026 = 0.1;
const TASA_2027 = 0.2;

const gasto = (over: Partial<Gasto> = {}): Gasto => ({
  id: "g1",
  organizationId: "org1",
  projectId: "p1",
  tipoDocumento: "factura_electronica",
  numeroDocumento: 1,
  rutProveedor: "76.000.000-0",
  razonSocial: "Proveedor",
  fechaEmision: "2026-11-10",
  montoNeto: 0,
  montoIva: 0,
  montoTotal: 0,
  categoria: "materiales",
  descripcion: "x",
  estadoPago: "pendiente",
  creadoPor: "u1",
  ...over,
});

const edp = (over: Partial<EstadoDePago> = {}): EstadoDePago => ({
  id: "e1",
  organizationId: "org1",
  projectId: "p1",
  numeroEdp: 1,
  nombreCorto: "EDP 1",
  fechaCorte: "2026-11-05",
  fechaEmision: "2026-11-10",
  porcentajeAvanceAcumulado: 10,
  montoNetoCobrado: 0,
  montoIvaCobrado: 0,
  montoTotalCobrado: 0,
  porcentajeRetencionGarantia: 0,
  montoRetencionGarantia: 0,
  montoLiquidoAPagar: 0,
  facturado: true,
  estadoPago: "pendiente",
  creadoPor: "u1",
  ...over,
});

const params = { tasaPPM: 1.5, remanenteMesAnterior: 0 };

beforeEach(() => {
  h.tasa.mockReset();
  h.tasa.mockImplementation((d: Date) => (d.getUTCFullYear() >= 2027 ? TASA_2027 : TASA_2026));
});

describe("F29Calculator.calcular — filtro por mes de corte", () => {
  it("solo suma los gastos y los EDP cuya fecha empieza con el mes (borde de mes incluido)", () => {
    const r = F29Calculator.calcular(
      "2026-11",
      [
        gasto({ id: "a", fechaEmision: "2026-11-01", montoIva: 100 }),
        gasto({ id: "b", fechaEmision: "2026-11-30", montoIva: 200 }),
        gasto({ id: "c", fechaEmision: "2026-10-31", montoIva: 9_999 }),
        gasto({ id: "d", fechaEmision: "2026-12-01", montoIva: 9_999 }),
        gasto({ id: "e", fechaEmision: "2025-11-15", montoIva: 9_999 }),
      ],
      [
        edp({ id: "x", fechaEmision: "2026-11-30", montoIvaCobrado: 500, montoNetoCobrado: 2_000 }),
        edp({ id: "y", fechaEmision: "2026-12-01", montoIvaCobrado: 9_999, montoNetoCobrado: 9_999 }),
      ],
      params,
    );
    expect(r.totalIvaCredito).toBe(300);
    expect(r.totalIvaDebito).toBe(500);
    expect(r.mesCorte).toBe("2026-11");
  });

  it("no muta las listas de entrada", () => {
    const gastos = [gasto({ montoIva: 10 }), gasto({ id: "g2", fechaEmision: "2026-10-01" })];
    const edps = [edp({ montoIvaCobrado: 5 })];
    const antes = JSON.stringify([gastos, edps]);
    F29Calculator.calcular("2026-11", gastos, edps, params);
    expect(JSON.stringify([gastos, edps])).toBe(antes);
  });
});

describe("F29Calculator.calcular — IVA y PPM", () => {
  it("la tasa PPM es un porcentaje (1,5 = 1,5 %) aplicado sobre las ventas NETAS", () => {
    const r = F29Calculator.calcular(
      "2026-11",
      [],
      [
        edp({ id: "1", montoNetoCobrado: 1_000_000, montoIvaCobrado: 190_000, montoTotalCobrado: 1_190_000 }),
        edp({ id: "2", montoNetoCobrado: 500_000, montoIvaCobrado: 95_000, montoTotalCobrado: 595_000 }),
      ],
      { tasaPPM: 1.5, remanenteMesAnterior: 0 },
    );
    expect(r.totalPPM).toBeCloseTo(22_500, 6); // 1.500.000 × 1,5 %
    expect(r.tasaPPM).toBe(1.5);
    expect(r.totalIvaDebito).toBe(285_000);
  });

  it("IVA a pagar = débito − crédito − remanente del mes anterior", () => {
    const r = F29Calculator.calcular(
      "2026-11",
      [gasto({ montoIva: 40_000 })],
      [edp({ montoIvaCobrado: 100_000, montoNetoCobrado: 526_316 })],
      { tasaPPM: 1, remanenteMesAnterior: 10_000 },
    );
    expect(r.ivaAPagar).toBe(50_000);
    expect(r.remanenteMesAnterior).toBe(10_000);
  });

  it("con crédito mayor que débito el IVA a pagar queda NEGATIVO (remanente) y no resta del impuesto total", () => {
    const r = F29Calculator.calcular(
      "2026-11",
      [gasto({ montoIva: 300_000 })],
      [edp({ montoIvaCobrado: 100_000, montoNetoCobrado: 1_000_000 })],
      { tasaPPM: 2, remanenteMesAnterior: 50_000 },
    );
    expect(r.ivaAPagar).toBe(-250_000);
    // Solo PPM (2 % de 1.000.000): el remanente no reduce otros impuestos.
    expect(r.impuestoTotalDeterminado).toBeCloseTo(20_000, 6);
  });

  it("sin movimientos todo es cero, sin NaN", () => {
    const r = F29Calculator.calcular("2026-11", [], [], { tasaPPM: 1.5, remanenteMesAnterior: 0 });
    expect(r).toEqual({
      mesCorte: "2026-11",
      totalIvaDebito: 0,
      totalIvaCredito: 0,
      ivaAPagar: 0,
      remanenteMesAnterior: 0,
      tasaPPM: 1.5,
      totalPPM: 0,
      totalRetencionesHonorarios: 0,
      impuestoTotalDeterminado: 0,
    });
  });

  it("con PPM 0 no hay PPM, pero el IVA sigue calculándose", () => {
    const r = F29Calculator.calcular(
      "2026-11",
      [],
      [edp({ montoIvaCobrado: 1_900, montoNetoCobrado: 10_000 })],
      { tasaPPM: 0, remanenteMesAnterior: 0 },
    );
    expect(r.totalPPM).toBe(0);
    expect(r.impuestoTotalDeterminado).toBe(1_900);
  });
});

describe("F29Calculator.calcular — IVA crédito", () => {
  it("solo la factura electrónica da crédito; boleta, voucher, exenta, honorarios y otro no", () => {
    const r = F29Calculator.calcular(
      "2026-11",
      [
        gasto({ id: "fe", tipoDocumento: "factura_electronica", montoIva: 1_900 }),
        gasto({ id: "b", tipoDocumento: "boleta", montoIva: 190 }),
        gasto({ id: "v", tipoDocumento: "voucher_transbank", montoIva: 190 }),
        gasto({ id: "x", tipoDocumento: "factura_exenta", montoIva: 190 }),
        gasto({ id: "h", tipoDocumento: "boleta_honorarios", montoIva: 190 }),
        gasto({ id: "o", tipoDocumento: "otro", montoIva: 190 }),
      ],
      [],
      params,
    );
    expect(r.totalIvaCredito).toBe(1_900);
  });
});

describe("F29Calculator.calcular — retención de honorarios", () => {
  it("solo las boletas de honorarios retienen, sobre el monto TOTAL (bruto)", () => {
    const r = F29Calculator.calcular(
      "2026-11",
      [
        gasto({ id: "bh", tipoDocumento: "boleta_honorarios", montoTotal: 1_000_000 }),
        gasto({ id: "bh2", tipoDocumento: "boleta_honorarios", montoTotal: 500_000 }),
        gasto({ id: "fa", tipoDocumento: "factura_electronica", montoTotal: 5_000_000 }),
        gasto({ id: "bo", tipoDocumento: "boleta", montoTotal: 7_000 }),
      ],
      [],
      params,
    );
    expect(r.totalRetencionesHonorarios).toBeCloseTo(1_500_000 * TASA_2026, 6);
  });

  it("una boleta de honorarios de otro mes no retiene en este", () => {
    const r = F29Calculator.calcular(
      "2026-11",
      [gasto({ tipoDocumento: "boleta_honorarios", montoTotal: 1_000_000, fechaEmision: "2026-10-31" })],
      [],
      params,
    );
    expect(r.totalRetencionesHonorarios).toBe(0);
  });

  it("la tasa se pide para el año del MES DE CORTE, también en enero y en cualquier zona horaria del servidor", () => {
    // El mes "2027-01" se interpreta como 2027-01-01T00:00Z. Si alguien lo cambiara
    // por una fecha en hora local, en zonas adelantadas (Kiritimati) caería en
    // diciembre de 2026 y usaría la tasa del año anterior.
    const tzOriginal = process.env.TZ;
    try {
      for (const tz of ["America/Santiago", "UTC", "Pacific/Kiritimati"]) {
        process.env.TZ = tz;
        h.tasa.mockClear();
        const enero = F29Calculator.calcular(
          "2027-01",
          [gasto({ tipoDocumento: "boleta_honorarios", montoTotal: 1_000, fechaEmision: "2027-01-15" })],
          [],
          params,
        );
        expect(h.tasa).toHaveBeenCalledTimes(1);
        expect((h.tasa.mock.calls[0][0] as Date).toISOString(), `zona ${tz}`).toBe("2027-01-01T00:00:00.000Z");
        expect(enero.totalRetencionesHonorarios, `zona ${tz}`).toBeCloseTo(1_000 * TASA_2027, 9);

        const diciembre = F29Calculator.calcular(
          "2026-12",
          [gasto({ tipoDocumento: "boleta_honorarios", montoTotal: 1_000, fechaEmision: "2026-12-31" })],
          [],
          params,
        );
        expect(diciembre.totalRetencionesHonorarios, `zona ${tz}`).toBeCloseTo(1_000 * TASA_2026, 9);
      }
    } finally {
      if (tzOriginal === undefined) delete process.env.TZ;
      else process.env.TZ = tzOriginal;
    }
  });
});

describe("F29Calculator.calcular — conservación", () => {
  it("impuesto total = max(0, IVA a pagar) + PPM + retenciones", () => {
    const gastos = [
      gasto({ id: "1", montoIva: 123_457 }),
      gasto({ id: "2", tipoDocumento: "boleta_honorarios", montoTotal: 333_333 }),
    ];
    const edps = [edp({ id: "1", montoIvaCobrado: 345_678, montoNetoCobrado: 1_819_358 })];
    const r = F29Calculator.calcular("2026-11", gastos, edps, { tasaPPM: 0.75, remanenteMesAnterior: 1_111 });
    const esperado = Math.max(0, r.ivaAPagar) + r.totalPPM + r.totalRetencionesHonorarios;
    expect(r.impuestoTotalDeterminado).toBeCloseTo(esperado, 9);
    expect(r.ivaAPagar).toBe(345_678 - 123_457 - 1_111);
  });
});

describe("F29Calculator.calcular — EDP sin facturar", () => {
  // `F29Resumen.totalIvaDebito` es el «IVA de los Estados de Pago facturados».
  // `facturado` lo pone únicamente «Facturar» (generarFacturaDesdeEdpAction), en
  // la misma transacción que crea la factura del EDP: un EDP en borrador, enviado
  // o solo aprobado no tiene factura y no genera débito fiscal ni ventas para el
  // PPM. Es el mismo criterio del Libro de Ventas (`buildLibroVentas`).
  it("no cuenta como débito fiscal el IVA de un EDP todavía sin facturar", () => {
    const r = F29Calculator.calcular(
      "2026-11",
      [],
      [
        edp({ id: "facturado", facturado: true, montoIvaCobrado: 1_900, montoNetoCobrado: 10_000 }),
        edp({ id: "pendiente", facturado: false, montoIvaCobrado: 9_500, montoNetoCobrado: 50_000 }),
      ],
      params,
    );
    expect(r.totalIvaDebito).toBe(1_900);
  });

  it("las ventas netas del PPM tampoco incluyen los EDP sin facturar", () => {
    const r = F29Calculator.calcular(
      "2026-11",
      [],
      [
        edp({ id: "facturado", facturado: true, montoIvaCobrado: 1_900, montoNetoCobrado: 10_000 }),
        edp({ id: "pendiente", facturado: false, montoIvaCobrado: 9_500, montoNetoCobrado: 50_000 }),
      ],
      { tasaPPM: 2, remanenteMesAnterior: 0 },
    );
    expect(r.totalPPM).toBeCloseTo(200, 6); // 2 % de 10.000, no de 60.000
    expect(r.impuestoTotalDeterminado).toBeCloseTo(1_900 + 200, 6);
  });

  it("un EDP sin el campo `facturado` (documento antiguo) cuenta como sin facturar, igual que en el Libro de Ventas", () => {
    const sinMarca: Partial<EstadoDePago> = edp({ id: "antiguo", montoIvaCobrado: 9_500, montoNetoCobrado: 50_000 });
    delete sinMarca.facturado;
    const r = F29Calculator.calcular(
      "2026-11",
      [],
      [sinMarca as EstadoDePago, edp({ id: "facturado", montoIvaCobrado: 1_900, montoNetoCobrado: 10_000 })],
      params,
    );
    expect(r.totalIvaDebito).toBe(1_900);
    expect(r.totalPPM).toBeCloseTo(150, 6); // 1,5 % de 10.000
  });

  it("si en el mes no hay EDP facturados el débito es 0 y el crédito queda como IVA a favor", () => {
    const r = F29Calculator.calcular(
      "2026-11",
      [gasto({ montoIva: 40_000 })],
      [edp({ facturado: false, montoIvaCobrado: 100_000, montoNetoCobrado: 526_316 })],
      params,
    );
    expect(r.totalIvaDebito).toBe(0);
    expect(r.totalPPM).toBe(0);
    expect(r.ivaAPagar).toBe(-40_000);
    expect(r.impuestoTotalDeterminado).toBe(0);
  });

  it("un EDP facturado de otro mes sigue sin entrar: el filtro de mes se mantiene junto al de facturación", () => {
    const r = F29Calculator.calcular(
      "2026-11",
      [],
      [
        edp({ id: "oct", facturado: true, fechaEmision: "2026-10-31", montoIvaCobrado: 9_999, montoNetoCobrado: 9_999 }),
        edp({ id: "nov", facturado: true, fechaEmision: "2026-11-01", montoIvaCobrado: 1_900, montoNetoCobrado: 10_000 }),
      ],
      params,
    );
    expect(r.totalIvaDebito).toBe(1_900);
  });
});
