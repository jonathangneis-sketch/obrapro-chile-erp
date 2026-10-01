/**
 * Tests del mapeo dominio ERP → documento DTE y del payload de OpenFactura.
 * Las cifras son fijas a propósito: un peso de diferencia entre detalle y
 * totales hace que el SII rechace el documento.
 */
import { describe, it, expect } from "vitest";
import {
  calcularTotalesDTE,
  claveIdempotenciaDeterministica,
  codigoReferenciaDeMotivo,
  construirDocumentoFactura,
  construirDocumentoNota,
  construirEmisorDesdePerfil,
  formatearRutSII,
  netoDesdeTotal,
  normalizarReceptor,
} from "./mapeo";
import { construirPayloadEmision } from "./openfactura";
import { DteSolicitudInvalidaError } from "./errores";
import { PERFIL_ORG, RECEPTOR_ENTRADA } from "./fixtures.test-util";

const emisor = () => construirEmisorDesdePerfil(PERFIL_ORG);
const receptor = () => normalizarReceptor(RECEPTOR_ENTRADA);

describe("netoDesdeTotal / calcularTotalesDTE (IVA 19%)", () => {
  it("119.000 → neto 100.000 + IVA 19.000", () => {
    expect(netoDesdeTotal(119_000)).toEqual({ neto: 100_000, iva: 19_000, total: 119_000, exacto: true });
  });

  it("neto + IVA == total siempre que el total sea alcanzable", () => {
    for (const total of [1_190, 59_500, 1_234_567, 10_000_000]) {
      const r = netoDesdeTotal(total);
      if (r.exacto) expect(r.neto + r.iva).toBe(total);
      expect(Math.abs(r.total - total)).toBeLessThanOrEqual(1);
    }
  });

  it("un total inalcanzable (3) se informa como NO exacto, sin inventar un peso", () => {
    const r = netoDesdeTotal(3);
    expect(r.exacto).toBe(false);
    expect(r.neto + r.iva).toBe(r.total);
  });

  it("totales de líneas afectas: neto, IVA 19 y total", () => {
    const t = calcularTotalesDTE([
      { nombre: "A", cantidad: 3, precioUnitario: 33_400, exenta: false },
      { nombre: "B", cantidad: 1, precioUnitario: 1, exenta: false },
    ]);
    expect(t.neto).toBe(100_201);
    expect(t.iva).toBe(Math.round(100_201 * 0.19));
    expect(t.total).toBe(t.neto + t.iva);
    expect(t.exento).toBe(0);
    expect(t.tasaIva).toBe(19);
  });

  it("líneas exentas: todo va a exento, sin IVA", () => {
    const t = calcularTotalesDTE([{ nombre: "A", cantidad: 2, precioUnitario: 5_000, exenta: true }]);
    expect(t).toEqual({ neto: 0, exento: 10_000, iva: 0, tasaIva: 0, total: 10_000 });
  });

  it("no permite mezclar líneas afectas y exentas", () => {
    expect(() =>
      calcularTotalesDTE([
        { nombre: "A", cantidad: 1, precioUnitario: 1_000, exenta: true },
        { nombre: "B", cantidad: 1, precioUnitario: 1_000, exenta: false },
      ]),
    ).toThrow(DteSolicitudInvalidaError);
  });
});

describe("emisor y receptor", () => {
  it("el emisor sale del perfil, con RUT normalizado y Acteco numérico", () => {
    const e = emisor();
    expect(e.rut).toBe("76795561-8");
    expect(e.codigoActividad).toBe(412001);
    expect(e.comuna).toBe("Santiago");
  });

  it("perfil incompleto → mensaje claro con lo que falta", () => {
    expect(() => construirEmisorDesdePerfil({ rut: "76.795.561-8", razonSocial: "X" })).toThrow(
      /Falta: giro, dirección, comuna, código de actividad económica/,
    );
    expect(() => construirEmisorDesdePerfil(null)).toThrow(DteSolicitudInvalidaError);
  });

  it("RUT de empresa inválido → error", () => {
    expect(() => construirEmisorDesdePerfil({ ...PERFIL_ORG, rut: "76.795.561-9" })).toThrow(/RUT de la empresa/);
  });

  it("receptor: RUT con dígito verificador inválido se rechaza", () => {
    expect(() => normalizarReceptor({ ...RECEPTOR_ENTRADA, rut: "76.430.498-6" })).toThrow(/RUT del cliente/);
  });

  it("receptor: giro, dirección y comuna son obligatorios", () => {
    expect(() => normalizarReceptor({ rut: "76.430.498-5", razonSocial: "X" })).toThrow(/giro, dirección, comuna/);
  });

  it("formatearRutSII quita puntos", () => {
    expect(formatearRutSII("12.345.678-5")).toBe("12345678-5");
    expect(formatearRutSII("11.111.111-k")).toBe("11111111-K");
  });

  it("la clave de idempotencia es determinística y con forma de UUID", () => {
    const a = claveIdempotenciaDeterministica("org", "finanzas_facturacion", "doc1");
    expect(a).toBe(claveIdempotenciaDeterministica("org", "finanzas_facturacion", "doc1"));
    expect(a).not.toBe(claveIdempotenciaDeterministica("org2", "finanzas_facturacion", "doc1"));
    expect(a).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/);
  });
});

describe("factura afecta (33) → payload OpenFactura", () => {
  const { documento, ajusteRedondeo } = construirDocumentoFactura({
    emisor: emisor(),
    receptor: receptor(),
    afecta: true,
    montoTotal: 119_000,
    fecha: "2026-10-01",
    fechaVencimiento: "2026-10-31",
    claveIdempotencia: "k-1",
  });
  const payload = construirPayloadEmision(documento) as {
    response: string[];
    dte: {
      Encabezado: Record<string, Record<string, unknown>>;
      Detalle: Record<string, unknown>[];
      Referencia?: unknown;
    };
  };

  it("sin ajuste de redondeo cuando el total es alcanzable", () => {
    expect(ajusteRedondeo).toBe(0);
  });

  it("IdDoc: tipo 33, Folio 0 (lo asigna el proveedor), fecha y forma de pago crédito", () => {
    expect(payload.dte.Encabezado.IdDoc).toMatchObject({
      TipoDTE: 33,
      Folio: 0,
      FchEmis: "2026-10-01",
      FmaPago: 2,
      FchVenc: "2026-10-31",
    });
  });

  it("Emisor con RUT sin puntos, Acteco numérico y datos del perfil", () => {
    expect(payload.dte.Encabezado.Emisor).toMatchObject({
      RUTEmisor: "76795561-8",
      RznSoc: "CONSTRUCTORA DEMO SPA",
      Acteco: 412001,
      DirOrigen: "AV. SIEMPRE VIVA 123",
      CmnaOrigen: "Santiago",
    });
  });

  it("Receptor con RUT validado y normalizado", () => {
    expect(payload.dte.Encabezado.Receptor).toMatchObject({
      RUTRecep: "76430498-5",
      RznSocRecep: "HOSTY SPA",
      GiroRecep: "SERVICIOS INFORMATICOS",
    });
  });

  it("Totales: neto 100.000 + IVA 19.000 = 119.000, tasa 19", () => {
    expect(payload.dte.Encabezado.Totales).toEqual({
      MntNeto: 100_000,
      TasaIVA: "19",
      IVA: 19_000,
      MntTotal: 119_000,
    });
  });

  it("Detalle: una línea neta, sin IndExe, MontoItem = cantidad × precio", () => {
    expect(payload.dte.Detalle).toEqual([
      {
        NroLinDet: 1,
        NmbItem: "Servicios prestados según avance",
        QtyItem: 1,
        UnmdItem: "GL",
        PrcItem: 100_000,
        MontoItem: 100_000,
      },
    ]);
  });

  it("no lleva Referencia y pide PDF/XML/FOLIO", () => {
    expect(payload.dte.Referencia).toBeUndefined();
    expect(payload.response).toEqual(expect.arrayContaining(["PDF", "XML", "FOLIO"]));
  });

  it("el total del DTE puede diferir en ±1 solo si el total pedido es inalcanzable, y se informa", () => {
    const r = construirDocumentoFactura({
      emisor: emisor(),
      receptor: receptor(),
      afecta: true,
      montoTotal: 3,
      fecha: "2026-10-01",
      claveIdempotencia: "k-2",
    });
    expect(Math.abs(r.ajusteRedondeo)).toBe(1);
    expect(r.documento.totales.neto + r.documento.totales.iva).toBe(r.documento.totales.total);
  });
});

describe("factura exenta (34)", () => {
  const { documento } = construirDocumentoFactura({
    emisor: emisor(),
    receptor: receptor(),
    afecta: false,
    montoTotal: 50_000,
    fecha: "2026-10-01",
    pagada: true,
    claveIdempotencia: "k-3",
  });
  const p = construirPayloadEmision(documento) as {
    dte: { Encabezado: Record<string, Record<string, unknown>>; Detalle: Record<string, unknown>[] };
  };

  it("tipo 34, MntExe en vez de neto/IVA, línea con IndExe 1", () => {
    expect(p.dte.Encabezado.IdDoc.TipoDTE).toBe(34);
    expect(p.dte.Encabezado.Totales).toEqual({ MntExe: 50_000, MntTotal: 50_000 });
    expect(p.dte.Detalle[0]).toMatchObject({ IndExe: 1, PrcItem: 50_000 });
  });

  it("pagada → contado (FmaPago 1) y sin fecha de vencimiento", () => {
    expect(p.dte.Encabezado.IdDoc.FmaPago).toBe(1);
    expect(p.dte.Encabezado.IdDoc.FchVenc).toBeUndefined();
  });
});

describe("nota de crédito (61) con referencia", () => {
  const base = {
    emisor: emisor(),
    receptor: receptor(),
    fecha: "2026-10-15",
    claveIdempotencia: "k-nc",
    factura: { tipoDTE: 33, folioDTE: 1234, numeroFactura: "1234", fechaEmision: "2026-10-01" },
  };

  it("anulación total: referencia al folio 1234 con CodRef 1 y montos que cuadran", () => {
    const doc = construirDocumentoNota({
      ...base,
      nota: {
        tipo: "nota_credito",
        motivo: "anulacion_total",
        glosa: "Anula factura 1234",
        montoNeto: 100_000,
        montoIva: 19_000,
        montoTotal: 119_000,
      },
    });
    const p = construirPayloadEmision(doc) as {
      dte: { Encabezado: Record<string, Record<string, unknown>>; Referencia: Record<string, unknown>[] };
    };
    expect(p.dte.Encabezado.IdDoc.TipoDTE).toBe(61);
    expect(p.dte.Encabezado.Totales).toMatchObject({ MntNeto: 100_000, IVA: 19_000, MntTotal: 119_000 });
    expect(p.dte.Referencia).toEqual([
      {
        NroLinRef: 1,
        TpoDocRef: "33",
        FolioRef: "1234",
        FchRef: "2026-10-01",
        CodRef: 1,
        RazonRef: "Anula factura 1234",
      },
    ]);
  });

  it("devolución parcial corrige montos (CodRef 3), no anula", () => {
    expect(codigoReferenciaDeMotivo("devolucion")).toBe(3);
    expect(codigoReferenciaDeMotivo("correccion_monto")).toBe(3);
    expect(codigoReferenciaDeMotivo("correccion_texto")).toBe(2);
    expect(codigoReferenciaDeMotivo("anulacion_total")).toBe(1);
    expect(codigoReferenciaDeMotivo("intereses_mora")).toBe(3);
  });

  it("nota de débito → DTE 56", () => {
    const doc = construirDocumentoNota({
      ...base,
      nota: {
        tipo: "nota_debito",
        motivo: "intereses_mora",
        glosa: "Intereses por mora",
        montoNeto: 1_000,
        montoIva: 190,
        montoTotal: 1_190,
      },
    });
    expect(doc.tipo).toBe(56);
    expect(doc.referencia?.codigo).toBe(3);
  });

  it("nota sobre factura EXENTA va exenta (sin IVA)", () => {
    const doc = construirDocumentoNota({
      ...base,
      factura: { ...base.factura, tipoDTE: 34 },
      nota: {
        tipo: "nota_credito",
        motivo: "correccion_monto",
        glosa: "Descuento posterior",
        montoNeto: 10_000,
        montoIva: 0,
        montoTotal: 10_000,
      },
    });
    expect(doc.totales).toMatchObject({ exento: 10_000, iva: 0, total: 10_000 });
    expect(doc.referencia?.tipoDocumento).toBe(34);
  });

  it("nota sobre exenta con IVA ≠ 0 → se rechaza en vez de inventar un crédito fiscal", () => {
    expect(() =>
      construirDocumentoNota({
        ...base,
        factura: { ...base.factura, tipoDTE: 34 },
        nota: {
          tipo: "nota_credito",
          motivo: "correccion_monto",
          glosa: "x",
          montoNeto: 10_000,
          montoIva: 1_900,
          montoTotal: 11_900,
        },
      }),
    ).toThrow(/exenta/);
  });

  it("montos que no cuadran con el IVA 19% se rechazan", () => {
    expect(() =>
      construirDocumentoNota({
        ...base,
        nota: {
          tipo: "nota_credito",
          motivo: "devolucion",
          glosa: "x",
          montoNeto: 100_000,
          montoIva: 18_000,
          montoTotal: 118_000,
        },
      }),
    ).toThrow(/no cuadran/);
  });

  it("sin folio numérico de la factura de origen → error", () => {
    expect(() =>
      construirDocumentoNota({
        ...base,
        factura: { tipoDTE: 33, numeroFactura: "F-ABC", fechaEmision: "2026-10-01" },
        nota: {
          tipo: "nota_credito",
          motivo: "anulacion_total",
          glosa: "x",
          montoNeto: 100,
          montoIva: 19,
          montoTotal: 119,
        },
      }),
    ).toThrow(/folio numérico/);
  });

  it("la glosa es obligatoria (es la razón de la referencia)", () => {
    expect(() =>
      construirDocumentoNota({
        ...base,
        nota: {
          tipo: "nota_credito",
          motivo: "anulacion_total",
          glosa: "  ",
          montoNeto: 100,
          montoIva: 19,
          montoTotal: 119,
        },
      }),
    ).toThrow(/glosa/);
  });
});
