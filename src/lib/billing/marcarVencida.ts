/**
 * ObraPro Chile — Marcar una suscripción vencida (server-only), sin pisar un pago.
 *
 * `/api/billing/status` y el cron de suscripciones dejan el estado en
 * `past_due` (o `cancelled` si el cliente canceló al vencer) cuando pasa
 * `venceEn`. Antes lo hacían con una foto del documento leída antes: si el
 * pago se confirmaba entre la lectura y la escritura, el `update` pisaba el
 * `active` recién escrito por el webhook y quien acababa de pagar quedaba
 * gratuito (C-1 de la revisión). Ahora se relee dentro de una transacción y
 * solo se escribe si SIGUE `active` y vencida; si no, no se toca nada y se
 * devuelve el documento fresco.
 */
import type { DocumentReference } from "firebase-admin/firestore";
import { adminDb } from "@/lib/firebaseAdmin";

export interface SuscripcionLeida {
  estado?: string;
  venceEn?: string;
  cancelaAlVencer?: boolean;
  [campo: string]: unknown;
}

export async function marcarVencidaSiCorresponde(
  ref: DocumentReference,
  ahora: Date = new Date(),
): Promise<{ sub: SuscripcionLeida | null; actualizada: boolean }> {
  return adminDb().runTransaction(async (tx) => {
    const snap = await tx.get(ref);
    if (!snap.exists) return { sub: null, actualizada: false };
    const sub = snap.data() as SuscripcionLeida;
    const vencida =
      sub.estado === "active" && !!sub.venceEn && Date.parse(sub.venceEn) < ahora.getTime();
    if (!vencida) return { sub, actualizada: false };
    const estado = sub.cancelaAlVencer ? "cancelled" : "past_due";
    tx.update(ref, { estado, actualizadoEn: ahora.toISOString() });
    return { sub: { ...sub, estado }, actualizada: true };
  });
}
