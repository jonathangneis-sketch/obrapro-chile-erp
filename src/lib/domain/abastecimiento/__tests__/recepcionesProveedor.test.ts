/**
 * Recepciones medibles — pruebas del cruce OC ↔ MovimientoBodega.
 *
 * Lo que importa acá: que solo se midan OC con evidencia real de recepción,
 * que la fecha usada sea la de la entrega que resuelve el pedido (la
 * última), y que las cantidades respeten el tope ya validado por el 3-way
 * match en vez de sumarlas a mano.
 */
import { describe, it, expect } from "vitest";
import {
  construirRecepcionesMedibles,
  type OrdenCompraParaRecepcion,
  type MovimientoEntradaOC,
} from "@/lib/domain/abastecimiento/recepcionesProveedor";

const d = (iso: string) => new Date(iso);

function oc(
  overrides: Partial<OrdenCompraParaRecepcion> & { id: string },
): OrdenCompraParaRecepcion {
  return {
    proveedorId: "p1",
    fechaEntregaEsperada: null,
    total: 0,
    items: [],
    ...overrides,
  };
}

describe("construirRecepcionesMedibles", () => {
  it("omite las OC sin ningún movimiento ENTRADA asociado", () => {
    const ordenes = [oc({ id: "oc-1" })];
    const recepciones = construirRecepcionesMedibles(ordenes, []);
    expect(recepciones).toHaveLength(0);
  });

  it("solo considera entradas cuyo ocId coincide con la OC", () => {
    const ordenes = [oc({ id: "oc-1" }), oc({ id: "oc-2" })];
    const entradas: MovimientoEntradaOC[] = [
      { ocId: "oc-2", fecha: d("2026-08-10") },
    ];
    const recepciones = construirRecepcionesMedibles(ordenes, entradas);
    expect(recepciones).toHaveLength(1);
    expect(recepciones[0].ocId).toBe("oc-2");
  });

  it("usa la fecha del último movimiento ENTRADA, no del primero", () => {
    const ordenes = [oc({ id: "oc-1", fechaEntregaEsperada: d("2026-08-10") })];
    const entradas: MovimientoEntradaOC[] = [
      { ocId: "oc-1", fecha: d("2026-08-08") }, // entrega parcial temprana
      { ocId: "oc-1", fecha: d("2026-08-20") }, // entrega final, tardía
    ];
    const recepciones = construirRecepcionesMedibles(ordenes, entradas);
    expect(recepciones[0].fechaRecepcion).toEqual(d("2026-08-20"));
  });

  it("suma cantidad pedida y recibida acumulada de todos los ítems", () => {
    const ordenes = [
      oc({
        id: "oc-1",
        items: [
          { cantidad: 100, cantidadRecibidaAcumulada: 100 },
          { cantidad: 50, cantidadRecibidaAcumulada: 20 },
        ],
      }),
    ];
    const entradas: MovimientoEntradaOC[] = [{ ocId: "oc-1", fecha: d("2026-08-10") }];
    const recepciones = construirRecepcionesMedibles(ordenes, entradas);
    expect(recepciones[0].cantidadPedida).toBe(150);
    expect(recepciones[0].cantidadRecibida).toBe(120);
  });

  it("topa la cantidad recibida acumulada en lo pedido por ítem", () => {
    const ordenes = [
      oc({
        id: "oc-1",
        items: [{ cantidad: 10, cantidadRecibidaAcumulada: 999 }],
      }),
    ];
    const entradas: MovimientoEntradaOC[] = [{ ocId: "oc-1", fecha: d("2026-08-10") }];
    const recepciones = construirRecepcionesMedibles(ordenes, entradas);
    expect(recepciones[0].cantidadRecibida).toBe(10);
  });

  it("trata cantidadRecibidaAcumulada ausente como cero, sin explotar", () => {
    const ordenes = [
      oc({ id: "oc-1", items: [{ cantidad: 10 }] }),
    ];
    const entradas: MovimientoEntradaOC[] = [{ ocId: "oc-1", fecha: d("2026-08-10") }];
    const recepciones = construirRecepcionesMedibles(ordenes, entradas);
    expect(recepciones[0].cantidadRecibida).toBe(0);
  });

  it("propaga proveedorId, fecha comprometida y monto neto de la OC", () => {
    const ordenes = [
      oc({
        id: "oc-1",
        proveedorId: "prov-x",
        fechaEntregaEsperada: d("2026-08-10"),
        total: 500_000,
      }),
    ];
    const entradas: MovimientoEntradaOC[] = [{ ocId: "oc-1", fecha: d("2026-08-09") }];
    const recepciones = construirRecepcionesMedibles(ordenes, entradas);
    expect(recepciones[0].proveedorId).toBe("prov-x");
    expect(recepciones[0].fechaComprometida).toEqual(d("2026-08-10"));
    expect(recepciones[0].montoNeto).toBe(500_000);
  });

  it("procesa varias OC de forma independiente", () => {
    const ordenes = [
      oc({ id: "oc-1", proveedorId: "p1" }),
      oc({ id: "oc-2", proveedorId: "p2" }),
      oc({ id: "oc-3", proveedorId: "p1" }), // sin recepción
    ];
    const entradas: MovimientoEntradaOC[] = [
      { ocId: "oc-1", fecha: d("2026-08-10") },
      { ocId: "oc-2", fecha: d("2026-08-11") },
    ];
    const recepciones = construirRecepcionesMedibles(ordenes, entradas);
    expect(recepciones.map((r) => r.ocId).sort()).toEqual(["oc-1", "oc-2"]);
  });
});
