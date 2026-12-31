/**
 * Movimiento de stock de Bodega (solo servidor): stock, costo promedio, traslado
 * entre partidas y cost ledger en una sola transacción.
 *
 * Salió de `bodegaActions.ts` para que la entrega de EPP firmada descuente con
 * las mismas reglas que una salida normal. No comprueba permisos: quien llama ya
 * verificó la sesión y que la obra es de su empresa.
 */
import { FieldValue } from "firebase-admin/firestore";
import { adminDb } from "@/lib/firebaseAdmin";
import type { TipoMovimiento } from "@/types/bodega";
import { fechaISOChile } from "@/lib/utils/fechaChile";
import {
  imputacionSalidaConTraslado,
  type ImputadoPorPartida,
  type ReasignacionCosto,
} from "@/lib/domain/abastecimiento/recepcionOC";

const bodegaCol = (pid: string) => adminDb().collection("proyectos").doc(pid).collection("bodega");
const movCol = (pid: string) => adminDb().collection("proyectos").doc(pid).collection("movimientosBodega");

export interface MovimientoInput {
  tipo: TipoMovimiento;
  cantidad: number;
  itemId: string;
  itemNombre: string;
  responsableUid: string;
  responsableNombre: string;
  ocId?: string;
  ocNumero?: string;
  partidaId?: string;
  partidaCodigo?: string;
  observacion?: string;
  /**
   * Para ajustes: stock final deseado. El delta se calcula DENTRO de la
   * transacción contra el stock vigente (antes se calculaba contra una lectura
   * previa y un movimiento concurrente falseaba el ajuste).
   */
  stockObjetivo?: number;
  /**
   * Id fijo del movimiento. Si ya existe, no se repite: permite reintentar un
   * descuento (entrega de EPP firmada) sin rebajar el stock dos veces.
   */
  movimientoId?: string;
}

export async function ejecutarMovimientoStock(
  proyectoId: string,
  orgId: string,
  mov: MovimientoInput,
): Promise<void> {
  const { CostEntryType, CostEntryCategory, CostEntryOriginType } = await import("@/lib/finance/domain/enums/CostLedgerTypes");
  const { IdempotencyKey } = await import("@/lib/finance/domain/value-objects/IdempotencyKey");

  if (mov.stockObjetivo === undefined) {
    if (!(mov.cantidad > 0) || !Number.isFinite(mov.cantidad)) {
      throw new Error("La cantidad del movimiento debe ser mayor a 0.");
    }
  } else if (!Number.isFinite(mov.stockObjetivo) || mov.stockObjetivo < 0) {
    throw new Error("El stock contado debe ser un número mayor o igual a 0.");
  }

  const itemRef = bodegaCol(proyectoId).doc(mov.itemId);
  const partidaRef = mov.partidaId
    ? adminDb().collection("proyectos").doc(proyectoId).collection("presupuesto_partidas").doc(mov.partidaId)
    : null;

  // El stock se re-lee DENTRO de la transacción: dos salidas simultáneas
  // (dos bodegueros) pasaban ambas la validación contra el mismo stock viejo,
  // dejando el inventario en negativo. La transacción se reintenta si el ítem
  // cambió entre lectura y escritura.
  await adminDb().runTransaction(async (tx) => {
    if (mov.movimientoId && (await tx.get(movCol(proyectoId).doc(mov.movimientoId))).exists) return;
    const itemSnap = await tx.get(itemRef);
    if (!itemSnap.exists) throw new Error("Ítem de bodega no encontrado");
    const partidaSnap = partidaRef ? await tx.get(partidaRef) : null;
    const item = itemSnap.data() ?? {};

    const stockAnterior = Number(item.stockActual ?? 0);
    let tipo = mov.tipo;
    let cantidad = mov.cantidad;
    if (mov.stockObjetivo !== undefined) {
      const d = mov.stockObjetivo - stockAnterior;
      if (d === 0) return; // El conteo coincide con el stock: nada que ajustar.
      tipo = d > 0 ? "ENTRADA" : "SALIDA";
      cantidad = Math.abs(d);
    }
    const delta = tipo === "SALIDA" ? -cantidad : cantidad;
    const stockResultante = stockAnterior + delta;
    if (tipo === "SALIDA" && stockResultante < 0) {
      throw new Error(`Stock insuficiente: stock actual ${stockAnterior}`);
    }

    // ── Imputación de costo de la salida ────────────────────────────────────
    // Costo unitario = PPM vigente (con fallback al precio de referencia para
    // fichas anteriores al PPM). Antes se usaba SIEMPRE `precioUnitarioRef`
    // (precio de la última compra), que distorsiona el costo de la partida.
    // Además, el material recibido contra una OC con partida ya fue imputado
    // en la recepción: esa parte NO se vuelve a imputar (`stockImputado`).
    const stockImputadoPrevio = Number(item.stockImputado ?? 0);
    const costoUnitario =
      Number(item.costoPromedio ?? 0) > 0
        ? Number(item.costoPromedio)
        : Number(item.precioUnitarioRef ?? 0);
    let stockImputadoNuevo = stockImputadoPrevio;
    let montoAImputar = 0;
    // Material recibido para la partida X y consumido en la Y: el costo se
    // traslada de X a Y (queda donde se consume). Ver imputacionSalidaConTraslado.
    const porPartidaPrevio = (item.imputadoPorPartida ?? null) as ImputadoPorPartida | null;
    let porPartidaNuevo: ImputadoPorPartida | null = null;
    let reasignaciones: ReasignacionCosto[] = [];
    if (tipo === "SALIDA") {
      const imp = imputacionSalidaConTraslado({
        cantidad,
        partidaDestinoId: mov.partidaId ?? null,
        stockImputado: stockImputadoPrevio,
        imputadoPorPartida: porPartidaPrevio,
        costoUnitario,
      });
      stockImputadoNuevo = imp.stockImputadoResultante;
      porPartidaNuevo = imp.imputadoPorPartidaResultante;
      reasignaciones = imp.reasignaciones;
      if (mov.partidaId) montoAImputar = imp.monto;
    }
    // El saldo "ya imputado" nunca puede superar el stock físico.
    stockImputadoNuevo = Math.min(stockImputadoNuevo, Math.max(0, stockResultante));

    if (mov.partidaId && (!partidaSnap || !partidaSnap.exists)) {
      throw new Error("La partida seleccionada no existe en el presupuesto de este proyecto.");
    }

    // Partidas de origen del traslado (lecturas antes de cualquier escritura).
    // Si una ya no existe, ese tramo no se traslada: su costo quedó registrado
    // en el ledger de la partida eliminada y no se vuelve a cobrar.
    const partidasCol = adminDb().collection("proyectos").doc(proyectoId).collection("presupuesto_partidas");
    const origenesExisten = await Promise.all(
      reasignaciones.map(async (r) => (await tx.get(partidasCol.doc(r.desdePartidaId))).exists),
    );
    reasignaciones = reasignaciones.filter((r, i) => origenesExisten[i] && r.monto > 0);
    const montoTrasladado = reasignaciones.reduce((s, r) => s + r.monto, 0);
    const montoDestino = montoAImputar + montoTrasladado;

    tx.update(itemRef, {
      stockActual: FieldValue.increment(delta),
      ...(stockImputadoNuevo !== stockImputadoPrevio ? { stockImputado: stockImputadoNuevo } : {}),
      ...(porPartidaNuevo && porPartidaPrevio && Object.keys(porPartidaPrevio).length > 0
        ? { imputadoPorPartida: porPartidaNuevo }
        : {}),
      actualizadoEn: FieldValue.serverTimestamp(),
      ...(mov.ocId ? { ocReferencia: mov.ocId } : {}),
    });

    const movRef = mov.movimientoId ? movCol(proyectoId).doc(mov.movimientoId) : movCol(proyectoId).doc();
    const movId = movRef.id;

    // Traslado: se compensa en la partida de origen (REVERSA, signo −1); el
    // monto entra a la de destino junto con el costo nuevo de la salida.
    if (tipo === "SALIDA" && mov.partidaId) {
      for (const r of reasignaciones) {
        const idKeyRev = IdempotencyKey.build({
          origenTipo: CostEntryOriginType.REVERSA,
          origenId: movId,
          tipo: CostEntryType.INCURRIDO,
          obraId: proyectoId,
          partidaId: r.desdePartidaId,
          categoria: CostEntryCategory.MATERIALES,
        });
        const revRef = adminDb().collection("organizaciones").doc(orgId).collection("cost_ledger").doc();
        tx.set(revRef, {
          id: revRef.id,
          orgId,
          obraId: proyectoId,
          partidaId: r.desdePartidaId,
          tipo: CostEntryType.INCURRIDO,
          categoria: CostEntryCategory.MATERIALES,
          monto: r.monto,
          moneda: "CLP",
          signo: -1,
          origenTipo: CostEntryOriginType.REVERSA,
          origenId: movId,
          origenNumero: null,
          descripcion: `Material consumido en la partida ${mov.partidaCodigo ?? mov.partidaId}: costo trasladado`,
          fecha: fechaISOChile(),
          creadoEn: FieldValue.serverTimestamp(),
          creadoPor: mov.responsableUid,
          idempotencyKey: idKeyRev.value,
        });
        tx.update(partidasCol.doc(r.desdePartidaId), {
          costoIncurridoMateriales: FieldValue.increment(-r.monto),
          costoIncurridoTotal: FieldValue.increment(-r.monto),
        });
      }
    }

    if (tipo === "SALIDA" && mov.partidaId && partidaRef && montoDestino > 0) {
      // FASE A: Dual-write al Cost Ledger (Fuente de Verdad)
      const idKey = IdempotencyKey.build({
        origenTipo: CostEntryOriginType.SALIDA_BODEGA,
        origenId: movId,
        tipo: CostEntryType.INCURRIDO,
        obraId: proyectoId,
        partidaId: mov.partidaId,
        categoria: CostEntryCategory.MATERIALES,
      });

      const ledgerRef = adminDb().collection("organizaciones").doc(orgId).collection("cost_ledger").doc();
      tx.set(ledgerRef, {
        id: ledgerRef.id,
        orgId,
        obraId: proyectoId,
        partidaId: mov.partidaId,
        tipo: CostEntryType.INCURRIDO,
        categoria: CostEntryCategory.MATERIALES,
        monto: montoDestino,
        moneda: "CLP",
        signo: 1,
        origenTipo: CostEntryOriginType.SALIDA_BODEGA,
        origenId: movId,
        origenNumero: null,
        fecha: fechaISOChile(),
        creadoEn: FieldValue.serverTimestamp(),
        creadoPor: mov.responsableUid,
        idempotencyKey: idKey.value,
      });

      // FASE A: Dual-write Rollup Legacy (Compatibilidad)
      tx.update(partidaRef, {
        costoIncurridoMateriales: FieldValue.increment(montoDestino),
        costoIncurridoTotal: FieldValue.increment(montoDestino),
      });
    }

    tx.set(movRef, {
      proyectoId,
      itemId: mov.itemId,
      itemNombre: mov.itemNombre || item.nombre || "",
      tipo,
      cantidad,
      stockAnterior,
      stockResultante,
      ocId: mov.ocId ?? null,
      ocNumero: mov.ocNumero ?? null,
      responsableUid: mov.responsableUid,
      responsableNombre: mov.responsableNombre,
      partidaId: mov.partidaId ?? null,
      partidaCodigo: mov.partidaCodigo ?? null,
      observacion: mov.observacion ?? null,
      // Costo imputado en este movimiento (0 si ya se había imputado al recibir).
      costoImputado: montoAImputar,
      // Costo trasladado desde otras partidas (material recibido para ellas).
      ...(montoTrasladado > 0 ? { costoTrasladado: montoTrasladado, trasladoDesde: reasignaciones } : {}),
      fecha: FieldValue.serverTimestamp(),
    });
  });
}
