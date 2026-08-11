"use server";

import { adminAuth, adminDb } from "@/lib/firebaseAdmin";
import { FieldValue } from "firebase-admin/firestore";
import type { ItemBodegaInput, TipoMovimiento, RecepcionOC } from "@/types/bodega";

const bodegaCol = (pid: string) => adminDb().collection("proyectos").doc(pid).collection("bodega");
const movCol = (pid: string) => adminDb().collection("proyectos").doc(pid).collection("movimientosBodega");

export async function crearItemBodegaAction(idToken: string, proyectoId: string, input: ItemBodegaInput): Promise<string> {
  await adminAuth().verifyIdToken(idToken);
  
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
  await adminAuth().verifyIdToken(idToken);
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
  const delta = mov.tipo === "SALIDA" ? -mov.cantidad : mov.cantidad;
  const stockResultante = mov.stockAnterior + delta;

  if (mov.tipo === "SALIDA" && stockResultante < 0) {
    throw new Error(`Stock insuficiente: stock actual ${mov.stockAnterior}`);
  }

  const batch = adminDb().batch();
  
  const itemRef = bodegaCol(proyectoId).doc(mov.itemId);
  batch.update(itemRef, {
    stockActual: FieldValue.increment(delta),
    actualizadoEn: FieldValue.serverTimestamp(),
    ...(mov.ocId ? { ocReferencia: mov.ocId } : {}),
  });

  if (mov.tipo === "SALIDA" && mov.partidaId && mov.precioUnitarioRef) {
    const partidaRef = adminDb().collection("proyectos").doc(proyectoId).collection("presupuesto_partidas").doc(mov.partidaId);
    const costoAImputar = mov.cantidad * mov.precioUnitarioRef;
    batch.update(partidaRef, {
      costoIncurridoMateriales: FieldValue.increment(costoAImputar),
      costoIncurridoTotal: FieldValue.increment(costoAImputar),
    });
  }

  const movRef = movCol(proyectoId).doc();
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
  await adminAuth().verifyIdToken(idToken);
  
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
  await adminAuth().verifyIdToken(idToken);
  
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
  await adminAuth().verifyIdToken(idToken);
  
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
  await adminAuth().verifyIdToken(idToken);
  const { ocId, ocNumero, items, observacion, responsableUid, responsableNombre } = recepcion;
  const batch = adminDb().batch();

  for (const itemRec of items) {
    if (itemRec.cantidadRecibida <= 0) continue;

    let query = bodegaCol(proyectoId) as any;
    let existing;
    if (itemRec.recursoId) {
      existing = await query.where("recursoId", "==", itemRec.recursoId).get();
    } else {
      existing = await query.where("nombre", "==", itemRec.descripcion).get();
    }

    let itemRef;
    let stockAnterior = 0;

    if (!existing.empty) {
      const existingDoc = existing.docs[0];
      itemRef = existingDoc.ref;
      stockAnterior = Number(existingDoc.data().stockActual ?? 0);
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
        precioUnitarioRef: 0,
        ocReferencia: ocId,
        partidasVinculadas: [],
        creadoEn: FieldValue.serverTimestamp(),
        actualizadoEn: FieldValue.serverTimestamp(),
      });
    }

    const stockResultante = stockAnterior + itemRec.cantidadRecibida;

    batch.update(itemRef, {
      stockActual: FieldValue.increment(itemRec.cantidadRecibida),
      ocReferencia: ocId,
      actualizadoEn: FieldValue.serverTimestamp(),
      ...(itemRec.recursoId ? { recursoId: itemRec.recursoId } : {}),
      ...(itemRec.recursoCodigo ? { recursoCodigo: itemRec.recursoCodigo } : {}),
    });

    const movRef = movCol(proyectoId).doc();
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
  }

  const ocRef = adminDb().collection("ordenes_compra").doc(ocId);
  batch.update(ocRef, {
    estado: "RECEPCIONADA",
    actualizadoEn: FieldValue.serverTimestamp(),
  });

  await batch.commit();
}
