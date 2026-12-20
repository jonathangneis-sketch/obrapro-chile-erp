/**
 * Lectura de las órdenes de pago `pending` de una organización.
 *
 * Antes se leían 20 órdenes SIN orden. Con 20 o más órdenes abandonadas, la
 * orden reciente podía quedar fuera y se permitía pagar dos veces. Ahora se
 * piden las MÁS RECIENTES primero.
 *
 * La consulta ordenada necesita un índice compuesto (ver firestore.indexes.json).
 * Si ese índice todavía no está desplegado, Firestore rechaza la consulta: en
 * ese caso se usa una lectura sin orden con un tope alto y se ordena en memoria.
 * Así el cobro nunca se cae por un índice que falta.
 */
import type { Firestore } from "firebase-admin/firestore";

export interface OrdenPendiente {
  plan?: string;
  flowUrl?: string;
  creadoEn?: string;
}

/** Cuántas órdenes recientes se piden con el índice. */
const TOPE_CON_INDICE = 20;
/** Tope de la lectura de respaldo (sin índice); se ordena en memoria. */
const TOPE_RESPALDO = 500;

export async function leerOrdenesPendientes(
  db: Firestore,
  organizationId: string,
): Promise<OrdenPendiente[]> {
  const base = db
    .collection("billing_orders")
    .where("orgId", "==", organizationId)
    .where("estado", "==", "pending");

  try {
    const snap = await base.orderBy("creadoEn", "desc").limit(TOPE_CON_INDICE).get();
    return snap.docs.map((d) => d.data() as OrdenPendiente);
  } catch (err) {
    console.warn("[billing] Consulta ordenada de órdenes pendientes no disponible; uso lectura de respaldo:", err);
    const snap = await base.limit(TOPE_RESPALDO).get();
    return snap.docs
      .map((d) => d.data() as OrdenPendiente)
      .sort((a, b) => (Date.parse(b.creadoEn ?? "") || 0) - (Date.parse(a.creadoEn ?? "") || 0));
  }
}
