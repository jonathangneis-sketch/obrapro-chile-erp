/**
 * ObraPro Chile — Repositorio: Bodega (SOLO LECTURA desde el cliente)
 * Colecciones Firestore:
 *   proyectos/{proyectoId}/bodega/{itemId}
 *   proyectos/{proyectoId}/movimientosBodega/{movId}
 *
 * Toda ESCRITURA (crear/editar ficha, entradas, salidas, ajustes, recepción de
 * OC) vive en `@/app/actions/bodegaActions` (Admin SDK, transaccional, con
 * guard de tenancy y dual-write al Cost Ledger). Aquí había una copia legada
 * con `writeBatch` desde el cliente que NO escribía en el Ledger, no validaba
 * pertenencia ni cantidades pendientes y marcaba la OC como RECEPCIONADA
 * incondicionalmente; la pantalla de OC la usaba por error. Se eliminó para
 * que no pueda volver a usarse.
 */

import {
  collection,
  getDocs,
  query,
  where,
  orderBy,
  limit as fsLimit,
  onSnapshot,
  type Unsubscribe,
  type Timestamp,
} from "firebase/firestore";
import { db } from "@/lib/firebase";
import type {
  ItemBodega,
  MovimientoBodega,
  TipoMovimiento,
} from "@/types/bodega";

// ── Paths ─────────────────────────────────────────────────────────────────────

const bodegaCol = (pid: string) => collection(db, "proyectos", pid, "bodega");
const movCol = (pid: string) =>
  collection(db, "proyectos", pid, "movimientosBodega");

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
    recursoId: d.recursoId as string | undefined,
    recursoCodigo: d.recursoCodigo as string | undefined,
    stockImputado:
      d.stockImputado !== undefined && d.stockImputado !== null
        ? Number(d.stockImputado)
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
    costoImputado:
      d.costoImputado !== undefined && d.costoImputado !== null
        ? Number(d.costoImputado)
        : undefined,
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
  onError?: (error: Error) => void,
): Unsubscribe {
  return onSnapshot(
    query(bodegaCol(proyectoId), orderBy("nombre")),
    (snap) =>
      cb(
        snap.docs.map((d) =>
          itemFromDoc(d.id, d.data() as Record<string, unknown>),
        ),
      ),
    // Sin callback de error, un fallo de permisos/red dejaba el loader girando.
    (err) => onError?.(err),
  );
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
  onError?: (error: Error) => void,
): Unsubscribe {
  return onSnapshot(
    query(movCol(proyectoId), orderBy("fecha", "desc"), fsLimit(n)),
    (snap) =>
      cb(
        snap.docs.map((d) =>
          movFromDoc(d.id, d.data() as Record<string, unknown>),
        ),
      ),
    (err) => onError?.(err),
  );
}
