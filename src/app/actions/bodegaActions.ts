"use server";

import { adminDb } from "@/lib/firebaseAdmin";
import { FieldValue } from "firebase-admin/firestore";
import type { ItemBodegaInput, TipoMovimiento, RecepcionOC } from "@/types/bodega";
import { assertAccesoProyecto, ROLES_BODEGA } from "@/lib/auth/assertAccesoProyecto";
import { recalcularCostoPromedio } from "@/lib/domain/abastecimiento/costeoInventario";

const bodegaCol = (pid: string) => adminDb().collection("proyectos").doc(pid).collection("bodega");
const movCol = (pid: string) => adminDb().collection("proyectos").doc(pid).collection("movimientosBodega");

export async function crearItemBodegaAction(idToken: string, proyectoId: string, input: ItemBodegaInput): Promise<string> {
  // Guard de tenancy (P0-2, 2026-08-13): antes se verificaba el token y se
  // DESCARTABA el resultado, sin comprobar que el proyecto fuera de la
  // organización del llamador. Ver src/lib/auth/assertAccesoProyecto.ts.
  await assertAccesoProyecto(idToken, proyectoId, ROLES_BODEGA);
  
  const docRef = await bodegaCol(proyectoId).add({
    ...input,
    proyectoId,
    stockActual: 0,
    creadoEn: FieldValue.serverTimestamp(),
    actualizadoEn: FieldValue.serverTimestamp(),
  });
  
  return docRef.id;
}

export async function actualizarItemBodegaAction(
  idToken: string,
  proyectoId: string,
  itemId: string,
  patch: any
): Promise<void> {
  // Guard de tenancy (P0-2, 2026-08-13): antes se verificaba el token y se
  // DESCARTABA el resultado, sin comprobar que el proyecto fuera de la
  // organización del llamador. Ver src/lib/auth/assertAccesoProyecto.ts.
  await assertAccesoProyecto(idToken, proyectoId, ROLES_BODEGA);
  await bodegaCol(proyectoId).doc(itemId).update({
    ...patch,
    actualizadoEn: FieldValue.serverTimestamp(),
  });
}

interface MovimientoInput {
  tipo: TipoMovimiento;
  cantidad: number;
  itemId: string;
  itemNombre: string;
  stockAnterior: number;
  responsableUid: string;
  responsableNombre: string;
  ocId?: string;
  ocNumero?: string;
  partidaId?: string;
  partidaCodigo?: string;
  observacion?: string;
  precioUnitarioRef?: number;
}

async function ejecutarMovimientoStock(proyectoId: string, mov: MovimientoInput): Promise<void> {
  const { CostEntryType, CostEntryCategory, CostEntryOriginType } = await import("@/lib/finance/domain/enums/CostLedgerTypes");
  const { IdempotencyKey } = await import("@/lib/finance/domain/value-objects/IdempotencyKey");
  const { Money } = await import("@/lib/finance/domain/value-objects/Money");

  const delta = mov.tipo === "SALIDA" ? -mov.cantidad : mov.cantidad;
  const stockResultante = mov.stockAnterior + delta;

  if (mov.tipo === "SALIDA" && stockResultante < 0) {
    throw new Error(`Stock insuficiente: stock actual ${mov.stockAnterior}`);
  }

  // Obtener orgId del proyecto
  const proyectoRef = adminDb().collection("proyectos").doc(proyectoId);
  const proyectoSnap = await proyectoRef.get();
  if (!proyectoSnap.exists) throw new Error("Proyecto no encontrado");
  const orgId = proyectoSnap.data()?.organizationId;
  if (!orgId) throw new Error("Proyecto sin organizationId");

  const batch = adminDb().batch();
  
  const itemRef = bodegaCol(proyectoId).doc(mov.itemId);
  batch.update(itemRef, {
    stockActual: FieldValue.increment(delta),
    actualizadoEn: FieldValue.serverTimestamp(),
    ...(mov.ocId ? { ocReferencia: mov.ocId } : {}),
  });

  const movRef = movCol(proyectoId).doc();
  const movId = movRef.id;

  if (mov.tipo === "SALIDA" && mov.partidaId && mov.precioUnitarioRef) {
    const costoAImputar = mov.cantidad * mov.precioUnitarioRef;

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
    batch.set(ledgerRef, {
      id: ledgerRef.id,
      orgId,
      obraId: proyectoId,
      partidaId: mov.partidaId,
      tipo: CostEntryType.INCURRIDO,
      categoria: CostEntryCategory.MATERIALES,
      monto: costoAImputar,
      moneda: "CLP",
      signo: 1,
      origenTipo: CostEntryOriginType.SALIDA_BODEGA,
      origenId: movId,
      origenNumero: null,
      fecha: new Date().toISOString().split("T")[0],
      creadoEn: FieldValue.serverTimestamp(),
      creadoPor: mov.responsableUid,
      idempotencyKey: idKey.value,
    });

    // FASE A: Dual-write Rollup Legacy (Compatibilidad)
    const partidaRef = adminDb().collection("proyectos").doc(proyectoId).collection("presupuesto_partidas").doc(mov.partidaId);
    batch.update(partidaRef, {
      costoIncurridoMateriales: FieldValue.increment(costoAImputar),
      costoIncurridoTotal: FieldValue.increment(costoAImputar),
    });
  }

  batch.set(movRef, {
    proyectoId,
    itemId: mov.itemId,
    itemNombre: mov.itemNombre,
    tipo: mov.tipo,
    cantidad: mov.cantidad,
    stockAnterior: mov.stockAnterior,
    stockResultante,
    ocId: mov.ocId ?? null,
    ocNumero: mov.ocNumero ?? null,
    responsableUid: mov.responsableUid,
    responsableNombre: mov.responsableNombre,
    partidaId: mov.partidaId ?? null,
    partidaCodigo: mov.partidaCodigo ?? null,
    observacion: mov.observacion ?? null,
    fecha: FieldValue.serverTimestamp(),
  });

  await batch.commit();
}

export async function registrarEntradaAction(
  idToken: string,
  proyectoId: string,
  itemId: string,
  cantidad: number,
  responsableUid: string,
  responsableNombre: string,
  opts?: { ocId?: string; ocNumero?: string; observacion?: string }
): Promise<void> {
  // Guard de tenancy (P0-2, 2026-08-13): antes se verificaba el token y se
  // DESCARTABA el resultado, sin comprobar que el proyecto fuera de la
  // organización del llamador. Ver src/lib/auth/assertAccesoProyecto.ts.
  await assertAccesoProyecto(idToken, proyectoId, ROLES_BODEGA);
  
  const snap = await bodegaCol(proyectoId).doc(itemId).get();
  if (!snap.exists) throw new Error("Ítem de bodega no encontrado");
  const item = snap.data() as any;

  await ejecutarMovimientoStock(proyectoId, {
    tipo: "ENTRADA",
    cantidad,
    itemId,
    itemNombre: item.nombre,
    stockAnterior: item.stockActual || 0,
    responsableUid,
    responsableNombre,
    ...opts,
  });
}

export async function registrarSalidaAction(
  idToken: string,
  proyectoId: string,
  itemId: string,
  cantidad: number,
  responsableUid: string,
  responsableNombre: string,
  partidaId: string,
  partidaCodigo: string,
  observacion?: string
): Promise<void> {
  // Guard de tenancy (P0-2, 2026-08-13): antes se verificaba el token y se
  // DESCARTABA el resultado, sin comprobar que el proyecto fuera de la
  // organización del llamador. Ver src/lib/auth/assertAccesoProyecto.ts.
  await assertAccesoProyecto(idToken, proyectoId, ROLES_BODEGA);
  
  const snap = await bodegaCol(proyectoId).doc(itemId).get();
  if (!snap.exists) throw new Error("Ítem de bodega no encontrado");
  const item = snap.data() as any;

  await ejecutarMovimientoStock(proyectoId, {
    tipo: "SALIDA",
    cantidad,
    itemId,
    itemNombre: item.nombre,
    precioUnitarioRef: item.precioUnitarioRef,
    stockAnterior: item.stockActual || 0,
    responsableUid,
    responsableNombre,
    partidaId,
    partidaCodigo,
    observacion,
  });
}

export async function registrarAjusteAction(
  idToken: string,
  proyectoId: string,
  itemId: string,
  nuevoStock: number,
  responsableUid: string,
  responsableNombre: string,
  observacion?: string
): Promise<void> {
  // Guard de tenancy (P0-2, 2026-08-13): antes se verificaba el token y se
  // DESCARTABA el resultado, sin comprobar que el proyecto fuera de la
  // organización del llamador. Ver src/lib/auth/assertAccesoProyecto.ts.
  await assertAccesoProyecto(idToken, proyectoId, ROLES_BODEGA);
  
  const snap = await bodegaCol(proyectoId).doc(itemId).get();
  if (!snap.exists) throw new Error("Ítem de bodega no encontrado");
  const item = snap.data() as any;
  const delta = nuevoStock - (item.stockActual || 0);
  const tipo: TipoMovimiento = delta >= 0 ? "ENTRADA" : "SALIDA";

  await ejecutarMovimientoStock(proyectoId, {
    tipo,
    cantidad: Math.abs(delta),
    itemId,
    itemNombre: item.nombre,
    stockAnterior: item.stockActual || 0,
    responsableUid,
    responsableNombre,
    observacion: observacion ?? `Ajuste de inventario → ${nuevoStock}`,
  });
}

export async function procesarRecepcionOCAction(
  idToken: string,
  proyectoId: string,
  recepcion: Omit<RecepcionOC, "fechaRecepcion">
): Promise<void> {
  // Guard de tenancy (P0-2, 2026-08-13): antes se verificaba el token y se
  // DESCARTABA el resultado, sin comprobar que el proyecto fuera de la
  // organización del llamador. Ver src/lib/auth/assertAccesoProyecto.ts.
  await assertAccesoProyecto(idToken, proyectoId, ROLES_BODEGA);
  const { ocId, ocNumero, items, observacion, responsableUid, responsableNombre } = recepcion;

  // ── VALIDACIÓN CONTRA LA ORDEN DE COMPRA (P1-4, 2026-08-13) ────────────────
  //
  // Antes esta función NO leía la OC en ningún momento: recibía los `items` con
  // su `cantidadRecibida` desde el cliente y los escribía tal cual. El único
  // freno a recibir más de lo pedido vivía en la UI (`RecepcionOCModal`), y
  // esto es un Server Action invocable directamente. Es decir: se podía
  // recepcionar 10× lo comprado, recepcionar una OC dos veces (cada llamada
  // hacía `increment`), o recepcionar una OC ya anulada.
  //
  // Además marcaba SIEMPRE `estado: "RECEPCIONADA"` —un estado terminal— aunque
  // se recibiera 1 de 100 unidades, dejando el resto del pedido imposible de
  // recibir por la interfaz.
  //
  // Esto es la pata de "Recepción" del 3-way match (OC ↔ Recepción ↔ Factura).
  // La tercera pata (factura contra recepción) sigue pendiente: `FacturaFinanzas`
  // todavía no tiene `ocId`.
  const ocRef = adminDb().collection("ordenes_compra").doc(ocId);
  const ocSnap = await ocRef.get();
  if (!ocSnap.exists) throw new Error("Orden de compra no encontrada.");
  const ocData = ocSnap.data() ?? {};

  // Anti-IDOR: la OC debe ser del mismo proyecto que se está validando (y el
  // proyecto ya fue validado contra la organización por `assertAccesoProyecto`).
  if (ocData.proyectoId !== proyectoId) {
    throw new Error("La orden de compra no pertenece a este proyecto.");
  }

  const ESTADOS_RECEPCIONABLES = ["APROBADA", "ENVIADA", "RECEPCIONADA_PARCIAL"];
  if (!ESTADOS_RECEPCIONABLES.includes(ocData.estado)) {
    throw new Error(
      `No se puede recepcionar una OC en estado "${ocData.estado}". ` +
        `Debe estar aprobada o enviada.`,
    );
  }

  /** Ítems de la OC indexados por su id, con lo ya recibido acumulado. */
  type ItemOCDoc = {
    id: string;
    descripcion: string;
    cantidad: number;
    /** Precio comprado — se traspasa a la ficha de bodega al recibir. */
    precioUnitario?: number;
    descuento?: number;
    cantidadRecibidaAcumulada?: number;
    partidaId?: string;
  };
  const itemsOC = (ocData.items ?? []) as ItemOCDoc[];
  const porId = new Map(itemsOC.map((i) => [i.id, i]));

  // Validación previa COMPLETA: se comprueba todo el lote antes de escribir
  // nada. Validar dentro del bucle de escritura dejaría recepciones a medias.
  for (const itemRec of items) {
    if (itemRec.cantidadRecibida <= 0) continue;
    const enOC = porId.get(itemRec.itemOCId);
    if (!enOC) {
      throw new Error(
        `El ítem "${itemRec.descripcion}" no pertenece a la OC ${ocNumero}.`,
      );
    }
    const yaRecibido = enOC.cantidadRecibidaAcumulada ?? 0;
    const pendiente = enOC.cantidad - yaRecibido;
    if (itemRec.cantidadRecibida > pendiente) {
      throw new Error(
        `"${enOC.descripcion}": se intenta recibir ${itemRec.cantidadRecibida} ` +
          `pero solo quedan ${pendiente} pendientes de ${enOC.cantidad} ` +
          `(ya recibidas: ${yaRecibido}).`,
      );
    }
  }

  const batch = adminDb().batch();

  for (const itemRec of items) {
    if (itemRec.cantidadRecibida <= 0) continue;

    const query = bodegaCol(proyectoId) as any;
    let existing;
    if (itemRec.recursoId) {
      existing = await query.where("recursoId", "==", itemRec.recursoId).get();
    } else {
      existing = await query.where("nombre", "==", itemRec.descripcion).get();
    }

    let itemRef;
    let stockAnterior = 0;
    let costoPromedioAnterior = 0;

    if (!existing.empty) {
      const existingDoc = existing.docs[0];
      itemRef = existingDoc.ref;
      stockAnterior = Number(existingDoc.data().stockActual ?? 0);
      // Para el PPM: si el ítem aún no tiene costo promedio (fichas anteriores
      // a ago-2026), se parte del precio de referencia, que es lo mejor que hay
      // registrado. La alternativa —partir de 0— haría que la primera recepción
      // posterior valorizara todo el stock histórico como si fuera gratis.
      costoPromedioAnterior =
        Number(existingDoc.data().costoPromedio ?? 0) ||
        Number(existingDoc.data().precioUnitarioRef ?? 0);
    } else {
      itemRef = bodegaCol(proyectoId).doc();
      batch.set(itemRef, {
        proyectoId,
        ...(itemRec.recursoId ? { recursoId: itemRec.recursoId } : {}),
        ...(itemRec.recursoCodigo ? { recursoCodigo: itemRec.recursoCodigo } : {}),
        nombre: itemRec.descripcion,
        unidad: itemRec.unidad,
        stockActual: 0,
        stockCritico: 0,
        // El precio real se escribe más abajo desde la OC; ya no queda en 0.
        precioUnitarioRef: 0,
        ocReferencia: ocId,
        partidasVinculadas: [],
        creadoEn: FieldValue.serverTimestamp(),
        actualizadoEn: FieldValue.serverTimestamp(),
      });
    }

    const stockResultante = stockAnterior + itemRec.cantidadRecibida;

    // ⚠️ TRASPASO DE PRECIO (P1-5, 2026-08-13) — LA CAUSA DE QUE EL COSTO DE
    // MATERIALES FUERA SIEMPRE $0.
    //
    // La ficha de bodega nacía con `precioUnitarioRef: 0` y la recepción NO lo
    // actualizaba nunca. Como la imputación de costo al consumir exige
    // `if (mov.partidaId && mov.precioUnitarioRef)`, la condición era siempre
    // falsa: ni el Cost Ledger ni el rollup de la partida recibían un peso. El
    // costo real de materiales de una obra era estructuralmente cero.
    //
    // Ahora el precio unitario viaja desde el ítem de la OC, que es el dato
    // correcto: es el precio efectivamente comprado, no una estimación.
    const precioOC = porId.get(itemRec.itemOCId)?.precioUnitario;

    // ── COSTO PROMEDIO PONDERADO MÓVIL (ago-2026) ────────────────────────────
    // `precioUnitarioRef` se sigue escribiendo (es el precio de la última
    // compra, útil para estimar una reposición), pero NO es el costo del stock
    // que hay en bodega: comprar 10 sacos caros de urgencia revalorizaba los
    // 1.000 baratos que ya estaban, inflando el inventario y el costo imputado
    // a las partidas sin que entrara un peso de valor.
    //
    // El PPM se calcula con la función pura `recalcularCostoPromedio` y se
    // escribe en ESTE MISMO batch que mueve el stock: si fueran dos
    // operaciones, un fallo entre ambas dejaría stock y costo desincronizados,
    // que es la corrupción silenciosa que el módulo existe para evitar.
    const ppm =
      typeof precioOC === "number" && precioOC > 0
        ? recalcularCostoPromedio({
            stockActual: stockAnterior,
            costoPromedioActual: costoPromedioAnterior,
            cantidadEntrante: itemRec.cantidadRecibida,
            costoUnitarioEntrante: precioOC,
          })
        : null;

    batch.update(itemRef, {
      stockActual: FieldValue.increment(itemRec.cantidadRecibida),
      ocReferencia: ocId,
      actualizadoEn: FieldValue.serverTimestamp(),
      ...(typeof precioOC === "number" && precioOC > 0
        ? { precioUnitarioRef: precioOC }
        : {}),
      ...(ppm ? { costoPromedio: ppm.costoPromedio } : {}),
      ...(itemRec.recursoId ? { recursoId: itemRec.recursoId } : {}),
      ...(itemRec.recursoCodigo ? { recursoCodigo: itemRec.recursoCodigo } : {}),
    });

    const movRef = movCol(proyectoId).doc();
    const movId = movRef.id;

    batch.set(movRef, {
      proyectoId,
      itemId: itemRef.id,
      itemNombre: itemRec.descripcion,
      tipo: "ENTRADA" as TipoMovimiento,
      cantidad: itemRec.cantidadRecibida,
      stockAnterior,
      stockResultante,
      ocId,
      ocNumero,
      responsableUid,
      responsableNombre,
      observacion: observacion ?? `Recepción OC ${ocNumero}`,
      fecha: FieldValue.serverTimestamp(),
    });

    // ── LIBERACIÓN DE COMPROMISO (Paso 3, 2026-08-13) ─────────────────────────
    // Al recibir el material, el dinero deja de estar "comprometido en el aire"
    // y se vuelve stock valorizado (y luego incurrido al salir de bodega).
    // Disminuimos el costoComprometido en la caché (presupuesto_partidas) e 
    // insertamos una entrada negativa de COMPROMETIDO en el Cost Ledger.
    const enOC = porId.get(itemRec.itemOCId);
    if (enOC && enOC.partidaId && enOC.precioUnitario) {
      const { CostEntryType, CostEntryCategory, CostEntryOriginType } = await import("@/lib/finance/domain/enums/CostLedgerTypes");
      const { IdempotencyKey } = await import("@/lib/finance/domain/value-objects/IdempotencyKey");

      const montoLiberado = Math.round(
        itemRec.cantidadRecibida * enOC.precioUnitario * (1 - (enOC.descuento || 0) / 100)
      );

      if (montoLiberado > 0) {
        const orgId = ocData.organizationId;
        if (orgId) {
          const idKey = IdempotencyKey.build({
            origenTipo: CostEntryOriginType.RECEPCION,
            origenId: movId,
            tipo: CostEntryType.COMPROMETIDO,
            obraId: proyectoId,
            partidaId: enOC.partidaId,
            categoria: CostEntryCategory.MATERIALES,
          });

          const ledgerRef = adminDb()
            .collection("organizaciones")
            .doc(orgId)
            .collection("cost_ledger")
            .doc(idKey.value);

          batch.set(ledgerRef, {
            id: ledgerRef.id,
            orgId,
            obraId: proyectoId,
            partidaId: enOC.partidaId,
            tipo: CostEntryType.COMPROMETIDO,
            categoria: CostEntryCategory.MATERIALES,
            monto: montoLiberado,
            moneda: "CLP",
            signo: -1, // Libera compromiso
            origenTipo: CostEntryOriginType.RECEPCION,
            origenId: movId,
            origenNumero: ocNumero,
            fecha: new Date().toISOString().split("T")[0],
            creadoEn: FieldValue.serverTimestamp(),
            creadoPor: responsableUid,
            idempotencyKey: idKey.value,
          });
        }

        const partidaRef = adminDb().collection("proyectos").doc(proyectoId).collection("presupuesto_partidas").doc(enOC.partidaId);
        batch.update(partidaRef, {
          costoComprometido: FieldValue.increment(-montoLiberado),
          actualizadoEn: FieldValue.serverTimestamp(),
        });
      }
    }
  }

  // ── Acumular lo recibido por ítem y cerrar la OC solo si está completa ─────
  //
  // Antes se marcaba `RECEPCIONADA` (estado terminal) incondicionalmente, sin
  // importar cuánto se recibiera. Ahora se lleva `cantidadRecibidaAcumulada`
  // por ítem —que además es lo que permite validar recepciones sucesivas— y el
  // estado terminal solo se aplica cuando ya no queda nada pendiente.
  const itemsActualizados = itemsOC.map((i) => {
    const rec = items.find((r) => r.itemOCId === i.id && r.cantidadRecibida > 0);
    if (!rec) return i;
    return {
      ...i,
      cantidadRecibidaAcumulada:
        (i.cantidadRecibidaAcumulada ?? 0) + rec.cantidadRecibida,
    };
  });

  const completa = itemsActualizados.every(
    (i) => (i.cantidadRecibidaAcumulada ?? 0) >= i.cantidad,
  );

  batch.update(ocRef, {
    items: itemsActualizados,
    estado: completa ? "RECEPCIONADA" : "RECEPCIONADA_PARCIAL",
    actualizadoEn: FieldValue.serverTimestamp(),
  });

  await batch.commit();
}
