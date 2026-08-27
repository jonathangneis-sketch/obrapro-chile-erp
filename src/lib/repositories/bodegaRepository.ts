/**
 * ObraPro Chile — Repositorio: Bodega
 * Colecciones Firestore:
 *   proyectos/{proyectoId}/bodega/{itemId}
 *   proyectos/{proyectoId}/movimientosBodega/{movId}
 *
 * Invariantes:
 *  - stockActual siempre se modifica con FieldValue.increment (atómico)
 *  - Todo cambio de stock genera un MovimientoBodega en el mismo writeBatch
 *  - stockActual nunca baja de 0 (validado antes del batch)
 */

import {
  collection,
  doc,
  getDoc,
  getDocs,
  addDoc,
  updateDoc,
  query,
  where,
  orderBy,
  limit as fsLimit,
  onSnapshot,
  serverTimestamp,
  writeBatch,
  FieldValue,
  increment,
  type Unsubscribe,
  type Timestamp,
} from "firebase/firestore";
import { db } from "@/lib/firebase";
import type {
  ItemBodega,
  ItemBodegaInput,
  MovimientoBodega,
  TipoMovimiento,
  RecepcionOC,
} from "@/types/bodega";

// ── Paths ─────────────────────────────────────────────────────────────────────

const bodegaCol = (pid: string) => collection(db, "proyectos", pid, "bodega");
const bodegaDoc = (pid: string, iid: string) =>
  doc(db, "proyectos", pid, "bodega", iid);
const movCol = (pid: string) =>
  collection(db, "proyectos", pid, "movimientosBodega");
const movDoc = (pid: string, mid: string) =>
  doc(db, "proyectos", pid, "movimientosBodega", mid);

// ── Mappers ───────────────────────────────────────────────────────────────────

function itemFromDoc(id: string, d: Record<string, unknown>): ItemBodega {
  return {
    id,
    proyectoId: d.proyectoId as string,
    nombre: d.nombre as string,
    descripcion: d.descripcion as string | undefined,
    unidad: d.unidad as string,
    stockActual: Number(d.stockActual ?? 0),
    stockCritico: Number(d.stockCritico ?? 0),
    precioUnitarioRef: Number(d.precioUnitarioRef ?? 0),
    // Solo se expone si existe: la vista de Inventario Valorizado distingue
    // entre costo real (PPM) y estimado (precio de última compra), y un 0
    // por defecto haría pasar por "sin costo" a un ítem que sí tiene precio.
    costoPromedio:
      d.costoPromedio !== undefined && d.costoPromedio !== null
        ? Number(d.costoPromedio)
        : undefined,
    ocReferencia: d.ocReferencia as string | undefined,
    partidasVinculadas: (d.partidasVinculadas as string[]) ?? [],
    categoria: d.categoria as string | undefined,
    creadoEn: d.creadoEn as Timestamp,
    actualizadoEn: d.actualizadoEn as Timestamp,
  };
}

function movFromDoc(id: string, d: Record<string, unknown>): MovimientoBodega {
  return {
    id,
    proyectoId: d.proyectoId as string,
    itemId: d.itemId as string,
    itemNombre: d.itemNombre as string,
    tipo: d.tipo as TipoMovimiento,
    cantidad: Number(d.cantidad),
    stockAnterior: Number(d.stockAnterior),
    stockResultante: Number(d.stockResultante),
    ocId: d.ocId as string | undefined,
    ocNumero: d.ocNumero as string | undefined,
    responsableUid: d.responsableUid as string,
    responsableNombre: d.responsableNombre as string,
    partidaId: d.partidaId as string | undefined,
    partidaCodigo: d.partidaCodigo as string | undefined,
    observacion: d.observacion as string | undefined,
    fecha: d.fecha as Timestamp,
  };
}

// ── Items de Inventario ───────────────────────────────────────────────────────

export async function getItemsBodega(
  proyectoId: string,
): Promise<ItemBodega[]> {
  const snap = await getDocs(query(bodegaCol(proyectoId), orderBy("nombre")));
  return snap.docs.map((d) =>
    itemFromDoc(d.id, d.data() as Record<string, unknown>),
  );
}

export function subscribeItemsBodega(
  proyectoId: string,
  cb: (items: ItemBodega[]) => void,
): Unsubscribe {
  return onSnapshot(query(bodegaCol(proyectoId), orderBy("nombre")), (snap) =>
    cb(
      snap.docs.map((d) =>
        itemFromDoc(d.id, d.data() as Record<string, unknown>),
      ),
    ),
  );
}

export async function crearItemBodega(
  proyectoId: string,
  input: ItemBodegaInput,
): Promise<string> {
  const ref = await addDoc(bodegaCol(proyectoId), {
    ...input,
    proyectoId,
    stockActual: 0,
    creadoEn: serverTimestamp(),
    actualizadoEn: serverTimestamp(),
  });
  return ref.id;
}

export async function actualizarItemBodega(
  proyectoId: string,
  itemId: string,
  patch: Partial<
    Pick<
      ItemBodega,
      | "nombre"
      | "unidad"
      | "stockCritico"
      | "precioUnitarioRef"
      | "categoria"
      | "descripcion"
    >
  >,
): Promise<void> {
  await updateDoc(bodegaDoc(proyectoId, itemId), {
    ...patch,
    actualizadoEn: serverTimestamp(),
  });
}

// ── Movimientos ───────────────────────────────────────────────────────────────

export async function getMovimientos(
  proyectoId: string,
  itemId?: string,
  n = 50,
): Promise<MovimientoBodega[]> {
  const constraints = itemId
    ? [where("itemId", "==", itemId), orderBy("fecha", "desc"), fsLimit(n)]
    : [orderBy("fecha", "desc"), fsLimit(n)];
  const snap = await getDocs(query(movCol(proyectoId), ...constraints));
  return snap.docs.map((d) =>
    movFromDoc(d.id, d.data() as Record<string, unknown>),
  );
}

export function subscribeMovimientos(
  proyectoId: string,
  cb: (movs: MovimientoBodega[]) => void,
  n = 100,
): Unsubscribe {
  return onSnapshot(
    query(movCol(proyectoId), orderBy("fecha", "desc"), fsLimit(n)),
    (snap) =>
      cb(
        snap.docs.map((d) =>
          movFromDoc(d.id, d.data() as Record<string, unknown>),
        ),
      ),
  );
}

// ── Operaciones de Stock (writeBatch — atómicas) ──────────────────────────────

interface MovimientoInput {
  tipo: TipoMovimiento;
  cantidad: number; // positivo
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
  precioUnitarioRef?: number; // Para cálculo de desviaciones
}

async function ejecutarMovimientoStock(
  proyectoId: string,
  mov: MovimientoInput,
): Promise<void> {
  const delta = mov.tipo === "SALIDA" ? -mov.cantidad : mov.cantidad;
  const stockResultante = mov.stockAnterior + delta;

  if (mov.tipo === "SALIDA" && stockResultante < 0) {
    throw new Error(
      `Stock insuficiente: stock actual ${mov.stockAnterior} ${mov.cantidad > mov.stockAnterior ? `< ${mov.cantidad} solicitado` : ""}`,
    );
  }

  const batch = writeBatch(db);

  // 1. Actualizar stock del ítem
  //
  // ⚠ BUG CRÍTICO CORREGIDO (jul-2026): la línea anterior hacía
  // `precioUnitarioRef: mov.cantidad` — asignaba la CANTIDAD recibida como si
  // fuera el PRECIO unitario de referencia. registrarEntrada() (llamado desde
  // useBodega.ts, que solo pide cantidad + observación, sin precio) no recibe
  // ni recibía nunca un precio real, así que cada recepción vinculada a una OC
  // sobrescribía silenciosamente precioUnitarioRef con un número de unidades.
  // Ese precio corrupto luego se usaba en registrarSalida() → ejecutarMovimientoStock
  // para imputar costoIncurridoMateriales/costoIncurridoTotal en
  // presupuesto_partidas (ver líneas ~227-239), es decir, contaminaba el costo
  // real de las partidas con un valor sin relación al precio pagado. Se elimina
  // la asignación: precioUnitarioRef solo se actualiza vía edición manual
  // (actualizarItemBodega) hasta que se implemente el flujo real de traspaso
  // de precio desde la Orden de Compra.
  batch.update(bodegaDoc(proyectoId, mov.itemId), {
    stockActual: increment(delta),
    actualizadoEn: serverTimestamp(),
    ...(mov.ocId ? { ocReferencia: mov.ocId } : {}),
  });

  // 1.5 Acumular costo en la Partida si es Salida y tiene destino
  if (mov.tipo === "SALIDA" && mov.partidaId && mov.precioUnitarioRef) {
    const partidaRef = doc(
      db,
      "proyectos",
      proyectoId,
      "presupuesto_partidas",
      mov.partidaId,
    );
    const costoAImputar = mov.cantidad * mov.precioUnitarioRef;
    batch.update(partidaRef, {
      costoIncurridoMateriales: increment(costoAImputar),
      costoIncurridoTotal: increment(costoAImputar),
    });
  }

  // 2. Crear movimiento de auditoría
  batch.set(doc(movCol(proyectoId)), {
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
    fecha: serverTimestamp(),
  });

  await batch.commit();
}

/**
 * @deprecated Utilizar `registrarEntradaAction` de `@/app/actions/bodegaActions` que incluye dual-write al Cost Ledger.
 */
export async function registrarEntrada(
  proyectoId: string,
  itemId: string,
  cantidad: number,
  responsableUid: string,
  responsableNombre: string,
  opts?: { ocId?: string; ocNumero?: string; observacion?: string },
): Promise<void> {
  const snap = await getDoc(bodegaDoc(proyectoId, itemId));
  if (!snap.exists()) throw new Error("Ítem de bodega no encontrado");
  const item = itemFromDoc(snap.id, snap.data() as Record<string, unknown>);

  await ejecutarMovimientoStock(proyectoId, {
    tipo: "ENTRADA",
    cantidad,
    itemId,
    itemNombre: item.nombre,
    stockAnterior: item.stockActual,
    responsableUid,
    responsableNombre,
    ...opts,
  });
}

/**
 * @deprecated Utilizar `registrarSalidaAction` de `@/app/actions/bodegaActions` que incluye dual-write al Cost Ledger.
 */
export async function registrarSalida(
  proyectoId: string,
  itemId: string,
  cantidad: number,
  responsableUid: string,
  responsableNombre: string,
  partidaId: string,
  partidaCodigo: string,
  observacion?: string,
): Promise<void> {
  const snap = await getDoc(bodegaDoc(proyectoId, itemId));
  if (!snap.exists()) throw new Error("Ítem de bodega no encontrado");
  const item = itemFromDoc(snap.id, snap.data() as Record<string, unknown>);

  await ejecutarMovimientoStock(proyectoId, {
    tipo: "SALIDA",
    cantidad,
    itemId,
    itemNombre: item.nombre,
    precioUnitarioRef: item.precioUnitarioRef,
    stockAnterior: item.stockActual,
    responsableUid,
    responsableNombre,
    partidaId,
    partidaCodigo,
    observacion,
  });
}

/**
 * @deprecated Utilizar `registrarAjusteAction` de `@/app/actions/bodegaActions` que incluye dual-write al Cost Ledger.
 */
export async function registrarAjuste(
  proyectoId: string,
  itemId: string,
  nuevoStock: number,
  responsableUid: string,
  responsableNombre: string,
  observacion?: string,
): Promise<void> {
  const snap = await getDoc(bodegaDoc(proyectoId, itemId));
  if (!snap.exists()) throw new Error("Ítem de bodega no encontrado");
  const item = itemFromDoc(snap.id, snap.data() as Record<string, unknown>);
  const delta = nuevoStock - item.stockActual;
  const tipo: TipoMovimiento = delta >= 0 ? "ENTRADA" : "SALIDA";

  await ejecutarMovimientoStock(proyectoId, {
    tipo,
    cantidad: Math.abs(delta),
    itemId,
    itemNombre: item.nombre,
    stockAnterior: item.stockActual,
    responsableUid,
    responsableNombre,
    observacion: observacion ?? `Ajuste de inventario → ${nuevoStock}`,
  });
}

// ── Recepción de OC (batch multi-ítem) ───────────────────────────────────────

export async function procesarRecepcionOC(
  proyectoId: string,
  recepcion: Omit<RecepcionOC, "fechaRecepcion">,
  ocDocRef: { organizationId: string },
): Promise<void> {
  const {
    ocId,
    ocNumero,
    items,
    observacion,
    responsableUid,
    responsableNombre,
  } = recepcion;
  const batch = writeBatch(db);

  // Para cada ítem recibido: actualizar stock + crear movimiento
  for (const itemRec of items) {
    if (itemRec.cantidadRecibida <= 0) continue;

    // ── Identificación del ítem de bodega ────────────────────────────────────
    // FIX 07-ago-2026: antes esto era SIEMPRE
    //     where("nombre", "==", itemRec.descripcion)
    // es decir, emparejaba el material recibido con el stock existente
    // comparando texto EXACTO. Una diferencia de un espacio o una tilde
    // ("Cemento 25kg" vs "Cemento 25 kg") creaba un segundo ítem de bodega en
    // silencio: el stock quedaba partido en dos fichas y la pregunta "¿cuánto
    // cemento llevo consumido?" dejaba de tener una respuesta correcta.
    //
    // Ahora, cuando la línea de la OC trae `recursoId` (el id del catálogo
    // maestro), se empareja por ESE id — que es estable y no depende de cómo
    // alguien escribió la descripción. El emparejamiento por nombre queda
    // solo como respaldo para las OC anteriores a este cambio y para compras
    // fuera de catálogo.
    const q = itemRec.recursoId
      ? query(bodegaCol(proyectoId), where("recursoId", "==", itemRec.recursoId))
      : query(bodegaCol(proyectoId), where("nombre", "==", itemRec.descripcion));
    const existing = await getDocs(q);

    let itemRef: ReturnType<typeof doc>;
    let stockAnterior = 0;

    if (!existing.empty) {
      const existingDoc = existing.docs[0];
      itemRef = bodegaDoc(proyectoId, existingDoc.id);
      stockAnterior = Number(existingDoc.data().stockActual ?? 0);
    } else {
      // Auto-crear el ítem en bodega
      itemRef = doc(bodegaCol(proyectoId));
      batch.set(itemRef, {
        proyectoId,
        // Se estampa el vínculo al catálogo maestro en el momento de crear la
        // ficha: es la única oportunidad de hacerlo sin intervención manual.
        ...(itemRec.recursoId ? { recursoId: itemRec.recursoId } : {}),
        ...(itemRec.recursoCodigo
          ? { recursoCodigo: itemRec.recursoCodigo }
          : {}),
        nombre: itemRec.descripcion,
        unidad: itemRec.unidad,
        stockActual: 0,
        stockCritico: 0,
        precioUnitarioRef: 0,
        ocReferencia: ocId,
        partidasVinculadas: [],
        creadoEn: serverTimestamp(),
        actualizadoEn: serverTimestamp(),
      });
    }

    const stockResultante = stockAnterior + itemRec.cantidadRecibida;

    // Actualizar stock con increment
    batch.update(itemRef, {
      stockActual: increment(itemRec.cantidadRecibida),
      ocReferencia: ocId,
      actualizadoEn: serverTimestamp(),
      // Backfill oportunista: si la ficha se encontró por nombre (es anterior
      // a este cambio) pero la línea de la OC sí trae el recurso del catálogo,
      // se estampa ahora. Así el inventario se va vinculando solo a medida que
      // se reciben compras, sin necesidad de un script de migración ni de que
      // alguien edite ficha por ficha.
      ...(itemRec.recursoId ? { recursoId: itemRec.recursoId } : {}),
      ...(itemRec.recursoCodigo
        ? { recursoCodigo: itemRec.recursoCodigo }
        : {}),
    });

    // Movimiento de auditoría
    batch.set(doc(movCol(proyectoId)), {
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
      fecha: serverTimestamp(),
    });
  }

  // Marcar OC como RECEPCIONADA
  const ocRef = doc(db, "ordenes_compra", ocId);
  batch.update(ocRef, {
    estado: "RECEPCIONADA",
    actualizadoEn: serverTimestamp(),
  });

  await batch.commit();
}
