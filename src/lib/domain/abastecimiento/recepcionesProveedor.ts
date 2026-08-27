/**
 * Recepciones medibles — el puente entre OC y Bodega que alimenta el scorecard.
 *
 * ── Por qué existe (19-ago-2026) ────────────────────────────────────────────
 * `scorecardProveedor.ts` mide desempeño a partir de `RecepcionMedible[]`,
 * pero ningún documento del sistema tiene esa forma directamente:
 *
 *   - La OC (`OrdenCompra`) sabe la fecha COMPROMETIDA de entrega y cuánto se
 *     pidió, pero no registra cuándo llegó de verdad a bodega.
 *   - El movimiento de bodega (`MovimientoBodega` tipo ENTRADA) sabe cuándo
 *     llegó de verdad (su `fecha`, generada por el sistema al recepcionar,
 *     no digitada), pero no sabe qué se había comprometido.
 *
 * Cruzar ambos por `ocId` es lo que convierte "una OC" y "un movimiento de
 * stock" en "un hecho medible de desempeño". Esta función hace exactamente
 * ese cruce y nada más — es pura y no toca Firestore, para poder testearla
 * sin mocks (el hook que sí toca Firestore vive en
 * `src/hooks/useScorecardProveedores.ts` y solo mapea `Timestamp → Date`
 * antes de llamar acá).
 *
 * ── Decisiones de cruce ──────────────────────────────────────────────────────
 *
 * 1. Solo se genera una `RecepcionMedible` para una OC si existe al menos un
 *    movimiento ENTRADA con `ocId` apuntando a ella. Sin eso no hay un hecho
 *    que medir todavía (la OC puede seguir en APROBADA o ENVIADA, sin nada
 *    recibido) — se omite en vez de inventar una recepción vacía.
 *
 * 2. La fecha de recepción usada es la del ÚLTIMO movimiento ENTRADA de la
 *    OC (la más tardía), no la del primero. Una entrega parcial temprana no
 *    dice si el proveedor cumplió: dice que empezó a tiempo. Lo que se mide
 *    es cuándo el pedido quedó resuelto — si eso fue tarde, la entrega
 *    temprana parcial no debe maquillarlo.
 *
 * 3. Las cantidades pedida/recibida se toman de `ItemOC.cantidad` y
 *    `ItemOC.cantidadRecibidaAcumulada` (ya acumulado y topado por
 *    `procesarRecepcionOCAction`, ver comentario en `types/abastecimiento.ts`),
 *    no sumando los movimientos a mano — son la fuente ya validada del
 *    3-way match y evita duplicar esa lógica de acumulación acá.
 */

import type { RecepcionMedible } from "./scorecardProveedor";

/** Forma mínima de OC que necesita el cruce — evita acoplar a Firestore. */
export interface OrdenCompraParaRecepcion {
  id: string;
  proveedorId: string;
  fechaEntregaEsperada: Date | null;
  total: number;
  items: { cantidad: number; cantidadRecibidaAcumulada?: number }[];
}

/** Un movimiento ENTRADA ya normalizado (fecha convertida desde Timestamp). */
export interface MovimientoEntradaOC {
  ocId: string;
  fecha: Date;
}

/**
 * Cruza órdenes de compra con sus movimientos de recepción y arma las
 * `RecepcionMedible` que consume `calcularScorecard`/`rankearProveedores`.
 *
 * `entradas` debe venir ya filtrada a `tipo === "ENTRADA"` y con `ocId`
 * presente — filtrar acá duplicaría una decisión que ya toma el llamador al
 * leer `MovimientoBodega.tipo`.
 */
export function construirRecepcionesMedibles(
  ordenes: OrdenCompraParaRecepcion[],
  entradas: MovimientoEntradaOC[],
): RecepcionMedible[] {
  const ultimaFechaPorOC = new Map<string, Date>();
  for (const e of entradas) {
    if (!e.ocId) continue;
    const actual = ultimaFechaPorOC.get(e.ocId);
    if (!actual || e.fecha > actual) {
      ultimaFechaPorOC.set(e.ocId, e.fecha);
    }
  }

  const recepciones: RecepcionMedible[] = [];
  for (const oc of ordenes) {
    const fechaRecepcion = ultimaFechaPorOC.get(oc.id);
    if (!fechaRecepcion) continue; // sin movimiento ENTRADA, no hay hecho que medir

    const cantidadPedida = oc.items.reduce((a, it) => a + (it.cantidad || 0), 0);
    const cantidadRecibida = oc.items.reduce(
      (a, it) =>
        a + Math.max(0, Math.min(it.cantidadRecibidaAcumulada ?? 0, it.cantidad || 0)),
      0,
    );

    recepciones.push({
      ocId: oc.id,
      proveedorId: oc.proveedorId,
      fechaComprometida: oc.fechaEntregaEsperada,
      fechaRecepcion,
      cantidadPedida,
      cantidadRecibida,
      montoNeto: oc.total,
    });
  }

  return recepciones;
}
