import { describe, it, expect } from "vitest";
import {
  calcularResumenCostos,
  esObraSobrepasada,
  type PartidaCostos,
  type OrdenCompraCostos,
  type GastoCostos,
} from "@/components/finanzas/ResumenDisponibleObra";

/**
 * Fija las reglas de la fuente ÚNICA de métricas de costo de obra.
 *
 * Estas reglas existían antes en TRES implementaciones incompatibles
 * (`ResumenDisponibleObra`, `finanzas/presupuestos/page.tsx` y
 * `PanelPresupuestoMaestro`), que daban cifras distintas para la misma obra:
 * 19% de diferencia por IVA, doble conteo de consumo contra factura, y compromiso
 * que nunca se liberaba. Este archivo impide que vuelvan a divergir.
 */

const partida = (cantidad: number, precio: number, extra: Partial<PartidaCostos> = {}): PartidaCostos => ({
  cantidad,
  precioUnitario: precio,
  ...extra,
});

describe("calcularResumenCostos — fuente única de costo de obra", () => {
  describe("presupuestado", () => {
    it("suma cantidad × precio de cada partida", () => {
      const r = calcularResumenCostos([partida(100, 1000), partida(50, 2000)]);
      expect(r.presupuestado).toBe(200_000);
    });
  });

  describe("comprometido — se DERIVA de los ítems de OC, no del rollup", () => {
    it("es lo aprobado y aún no recibido, en NETO (nunca con IVA)", () => {
      const ocs: OrdenCompraCostos[] = [
        { estado: "APROBADA", items: [{ partidaId: "p1", cantidad: 10, precioUnitario: 1000 }] },
      ];
      const r = calcularResumenCostos([partida(100, 1000)], ocs);
      // 10 × 1000 = 10.000 neto. Con IVA habría dado 11.900.
      expect(r.comprometidoTotal).toBe(10_000);
    });

    it("aplica el descuento del ítem", () => {
      const ocs: OrdenCompraCostos[] = [
        { estado: "APROBADA", items: [{ partidaId: "p1", cantidad: 10, precioUnitario: 1000, descuento: 20 }] },
      ];
      expect(calcularResumenCostos([], ocs).comprometidoTotal).toBe(8_000);
    });

    it("LIBERA lo ya recibido (el bug del compromiso que solo subía)", () => {
      const ocs: OrdenCompraCostos[] = [
        {
          estado: "RECEPCIONADA_PARCIAL",
          items: [{ partidaId: "p1", cantidad: 10, precioUnitario: 1000, cantidadRecibidaAcumulada: 6 }],
        },
      ];
      // Quedan 4 pendientes → 4.000 comprometido, no 10.000.
      expect(calcularResumenCostos([], ocs).comprometidoTotal).toBe(4_000);
    });

    it("una OC totalmente recibida deja 0 comprometido, sin necesidad de excluirla", () => {
      const ocs: OrdenCompraCostos[] = [
        {
          estado: "RECEPCIONADA",
          items: [{ partidaId: "p1", cantidad: 10, precioUnitario: 1000, cantidadRecibidaAcumulada: 10 }],
        },
      ];
      expect(calcularResumenCostos([], ocs).comprometidoTotal).toBe(0);
    });

    it("nunca es negativo aunque se reciba de más", () => {
      const ocs: OrdenCompraCostos[] = [
        {
          estado: "RECEPCIONADA",
          items: [{ partidaId: "p1", cantidad: 10, precioUnitario: 1000, cantidadRecibidaAcumulada: 15 }],
        },
      ];
      expect(calcularResumenCostos([], ocs).comprometidoTotal).toBe(0);
    });

    it("ignora BORRADOR, ANULADA y PENDIENTE_APROBACION", () => {
      const items = [{ partidaId: "p1", cantidad: 10, precioUnitario: 1000 }];
      const ocs: OrdenCompraCostos[] = [
        { estado: "BORRADOR", items },
        { estado: "ANULADA", items },
        // Una OC sin aprobar NO ha comprometido nada: `procesarAprobacionCascade`
        // corre al pasar a APROBADA. El código anterior sí la contaba.
        { estado: "PENDIENTE_APROBACION", items },
      ];
      expect(calcularResumenCostos([], ocs).comprometidoTotal).toBe(0);
    });

    // Criterio cambiado (auditoría C1): antes esperaba `gastado: 4000`. Lo recibido
    // sin partida queda en bodega y su costo entra a `costoIncurridoTotal` cuando
    // sale hacia una partida; contarlo también aquí lo sumaba dos veces en cuanto
    // se consumía. No se debilita la prueba: ahora afirma dónde queda ese monto.
    it("al anular el saldo de una OC, lo ya recibido sin partida queda informado en bodega, no como gastado", () => {
      const r = calcularResumenCostos([], [
        { estado: "ANULADA", items: [{ cantidad: 10, precioUnitario: 1000, cantidadRecibidaAcumulada: 4 }] },
      ]);
      expect(r.comprometidoTotal).toBe(0);
      expect(r.gastado).toBe(0);
      expect(r.recibidoSinImputar).toBe(4000);
    });

    it("una OC de UF 500 no son $500: queda fuera y se informa; su factura en pesos sí cuenta", () => {
      const r = calcularResumenCostos(
        [],
        [{ id: "oc-uf", moneda: "UF", estado: "APROBADA", items: [{ partidaId: "p1", cantidad: 1, precioUnitario: 500 }] }],
        [{ montoNeto: 20_000_000, ocId: "oc-uf" }],
      );
      expect(r).toMatchObject({ comprometidoTotal: 0, ocsEnOtraMoneda: 1, gastado: 20_000_000 });
    });

    it("separa lo imputado de lo que no tiene partida", () => {
      const ocs: OrdenCompraCostos[] = [
        {
          estado: "APROBADA",
          items: [
            { partidaId: "p1", cantidad: 10, precioUnitario: 1000 },
            { cantidad: 5, precioUnitario: 2000 }, // sin partidaId
          ],
        },
      ];
      const r = calcularResumenCostos([], ocs);
      expect(r.comprometidoImputado).toBe(10_000);
      expect(r.comprometidoSinImputar).toBe(10_000);
      expect(r.comprometidoTotal).toBe(20_000);
    });
  });

  describe("incurrido — sin doble conteo ni sub-conteo", () => {
    it("suma el consumo imputado a partidas", () => {
      const r = calcularResumenCostos([partida(100, 1000, { costoIncurridoTotal: 25_000 })], []);
      expect(r.gastado).toBe(25_000);
    });

    it("NO suma facturas con ocId (ya entraron por bodega)", () => {
      const gastos: GastoCostos[] = [{ montoNeto: 25_000, ocId: "oc1" }];
      const r = calcularResumenCostos(
        [partida(100, 1000, { costoIncurridoTotal: 25_000 })],
        [],
        gastos,
      );
      // 25.000 una sola vez, no 50.000.
      expect(r.gastado).toBe(25_000);
    });

    it("SÍ suma facturas sin ocId (servicios, subcontratos, fletes)", () => {
      const gastos: GastoCostos[] = [{ montoNeto: 8_000 }];
      const r = calcularResumenCostos(
        [partida(100, 1000, { costoIncurridoTotal: 25_000 })],
        [],
        gastos,
      );
      expect(r.gastado).toBe(33_000);
    });

    // Criterio cambiado (auditoría C1): antes esperaba `gastado: 10_000`. Ese
    // material entra al costo por la salida de bodega a una partida.
    it("lo recibido de ítems SIN partidaId no es gastado: se informa como recibido sin imputar", () => {
      const ocs: OrdenCompraCostos[] = [
        {
          estado: "RECEPCIONADA",
          items: [{ cantidad: 10, precioUnitario: 1000, cantidadRecibidaAcumulada: 10 }],
        },
      ];
      const r = calcularResumenCostos([], ocs);
      expect(r.gastado).toBe(0);
      expect(r.recibidoSinImputar).toBe(10_000);
    });

    it("no cuenta dos veces lo recibido sin partida cuando después sale de bodega a una partida", () => {
      // Se recibieron 10 sin partida y luego se consumieron en p1: la salida de
      // bodega lo imputa a `costoIncurridoTotal`.
      const r = calcularResumenCostos(
        [partida(100, 1000, { costoIncurridoTotal: 10_000 })],
        [
          {
            estado: "RECEPCIONADA",
            items: [{ cantidad: 10, precioUnitario: 1000, cantidadRecibidaAcumulada: 10 }],
          },
        ],
      );
      expect(r.gastado).toBe(10_000); // una sola vez, no 20.000
      expect(r.disponible).toBe(90_000);
    });
  });

  describe("invariante clave: recepcionar no debe mover el disponible", () => {
    it("lo que baja de comprometido sube en gastado", () => {
      const partidas = [partida(100, 1000)]; // 100.000 presupuestado
      const antes = calcularResumenCostos(partidas, [
        { estado: "APROBADA", items: [{ partidaId: "p1", cantidad: 10, precioUnitario: 1000 }] },
      ]);

      // Se recibe todo y se consume: el rollup de la partida lo registra.
      const despues = calcularResumenCostos(
        [partida(100, 1000, { costoIncurridoTotal: 10_000 })],
        [
          {
            estado: "RECEPCIONADA",
            items: [{ partidaId: "p1", cantidad: 10, precioUnitario: 1000, cantidadRecibidaAcumulada: 10 }],
          },
        ],
      );

      expect(antes.disponible).toBe(90_000);
      expect(despues.disponible).toBe(90_000); // estable, no salta
      expect(antes.comprometidoTotal).toBe(10_000);
      expect(despues.comprometidoTotal).toBe(0);
      expect(despues.gastado).toBe(10_000);
    });
  });

  describe("compatibilidad y bordes", () => {
    it("sin OC cae al rollup persistido (modo degradado)", () => {
      const r = calcularResumenCostos([partida(100, 1000, { costoComprometido: 7_000 })]);
      expect(r.comprometidoTotal).toBe(7_000);
    });

    it("`comprometido` sigue siendo alias de `comprometidoTotal`", () => {
      const r = calcularResumenCostos([partida(100, 1000, { costoComprometido: 7_000 })]);
      expect(r.comprometido).toBe(r.comprometidoTotal);
    });

    it("proyecto vacío no divide por cero", () => {
      const r = calcularResumenCostos([], [], []);
      expect(r.consumidoPct).toBe(0);
      expect(r.disponible).toBe(0);
    });

    it("el disponible puede ser negativo (sobregiro real, no se enmascara)", () => {
      const r = calcularResumenCostos(
        [partida(10, 1000, { costoIncurridoTotal: 15_000 })],
        [],
      );
      expect(r.disponible).toBe(-5_000);
    });
  });
});

describe("esObraSobrepasada — consolidado de Finanzas → Presupuestos", () => {
  it("cuenta lo comprometido: incurrido + comprometido sobre lo presupuestado", () => {
    // Antes solo miraba lo incurrido: esta obra no aparecía como sobrepasada.
    expect(esObraSobrepasada({ presupuestado: 100_000, incurrido: 60_000, comprometido: 50_000 })).toBe(true);
    expect(esObraSobrepasada({ presupuestado: 100_000, incurrido: 60_000, comprometido: 40_000 })).toBe(false);
  });

  it("coincide con un disponible negativo de calcularResumenCostos", () => {
    const r = calcularResumenCostos(
      [partida(100, 1000, { costoIncurridoTotal: 60_000 })],
      [{ estado: "APROBADA", items: [{ partidaId: "p1", cantidad: 50, precioUnitario: 1000 }] }],
    );
    expect(r.disponible).toBeLessThan(0);
    expect(
      esObraSobrepasada({ presupuestado: r.presupuestado, incurrido: r.gastado, comprometido: r.comprometidoTotal }),
    ).toBe(true);
  });
});
