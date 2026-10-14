/**
 * ObraPro Chile — Repositorio de leads (solicitudes de demo de la landing).
 *
 * HOGAR ÚNICO: colección raíz `leads` (ver DATA_MODEL.md, nivel Plataforma).
 * No pertenece a ninguna organización: quien pide una demo todavía no es
 * cliente, así que NO hay `organizationId`.
 *
 * Ninguna regla de Firestore la expone: `firestore.rules` termina con el
 * catch-all `match /{document=**} { allow read, write: if false; }` y `leads` no
 * tiene regla propia, de modo que ningún cliente (autenticado o no) puede
 * leerla ni escribirla. Solo existe el Admin SDK, y solo desde
 * `POST /api/leads`. Esta clase NO ofrece lectura: nadie lee leads desde la app.
 *
 * SERVER-ONLY (Admin SDK). Nunca importar desde código de cliente.
 *
 * Id determinístico (DATA_MODEL regla 5): sha256 del correo normalizado. Reenviar
 * el formulario (o un bot insistiendo con el mismo correo) actualiza el mismo
 * documento y suma al contador `solicitudes` en vez de apilar duplicados. El
 * hash evita poner un correo en la ruta del documento.
 */
import { createHash } from "node:crypto";
import { FieldValue } from "firebase-admin/firestore";
import { adminDb } from "@/lib/firebaseAdmin";
import type { Lead } from "@/components/landing/leadSchema";

export const COLECCION_LEADS = "leads";

export type LeadEstado = "nuevo" | "contactado" | "descartado";

/** id estable del documento a partir del correo (ya normalizado a minúscula). */
export function leadId(email: string): string {
  return createHash("sha256").update(email.trim().toLowerCase()).digest("hex").slice(0, 32);
}

export class LeadsRepository {
  /**
   * Registra la solicitud. Devuelve el id y si el correo ya había escrito antes.
   * Transacción: la decisión crear/actualizar y el incremento son atómicos.
   */
  static async registrar(lead: Lead): Promise<{ id: string; repetido: boolean }> {
    const id = leadId(lead.email);
    const ref = adminDb().collection(COLECCION_LEADS).doc(id);

    const repetido = await adminDb().runTransaction(async (tx) => {
      const snap = await tx.get(ref);
      if (snap.exists) {
        tx.update(ref, {
          empresa: lead.empresa,
          ...(lead.nombre ? { nombre: lead.nombre } : {}),
          ...(lead.mensaje ? { mensaje: lead.mensaje } : {}),
          origen: lead.origen,
          solicitudes: FieldValue.increment(1),
          ultimaSolicitudEn: FieldValue.serverTimestamp(),
        });
        return true;
      }
      tx.set(ref, {
        email: lead.email,
        empresa: lead.empresa,
        nombre: lead.nombre ?? null,
        mensaje: lead.mensaje ?? null,
        origen: lead.origen,
        estado: "nuevo" satisfies LeadEstado,
        solicitudes: 1,
        creadoEn: FieldValue.serverTimestamp(),
        ultimaSolicitudEn: FieldValue.serverTimestamp(),
      });
      return false;
    });

    return { id, repetido };
  }
}
