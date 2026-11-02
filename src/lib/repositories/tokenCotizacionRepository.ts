/**
 * Repositorio Server-Only para Tokens de Cotización de Proveedores.
 * Almacenados en la colección raíz `tokens_cotizacion_proveedor`.
 */

import { adminDb } from "@/lib/firebaseAdmin";
import { FieldValue } from "firebase-admin/firestore";
import type { TokenCotizacionProveedor } from "@/lib/domain/abastecimiento/tokenCotizacion";

const COLECCION = "tokens_cotizacion_proveedor";

export const tokenCotizacionRepository = {
  async guardarToken(data: TokenCotizacionProveedor): Promise<void> {
    const db = adminDb();
    await db.collection(COLECCION).doc(data.token).set({
      ...data,
      creadoEnServer: FieldValue.serverTimestamp(),
    });
  },

  async obtenerToken(token: string): Promise<TokenCotizacionProveedor | null> {
    const db = adminDb();
    const doc = await db.collection(COLECCION).doc(token).get();
    if (!doc.exists) return null;
    const d = doc.data() as Record<string, unknown>;
    return {
      id: doc.id,
      token: (d.token as string) || doc.id,
      organizationId: d.organizationId as string,
      cotizacionId: d.cotizacionId as string,
      proveedorId: d.proveedorId as string,
      proveedorNombre: d.proveedorNombre as string,
      proveedorEmail: d.proveedorEmail as string | undefined,
      fechaCreacion: d.fechaCreacion as string,
      fechaExpiracion: d.fechaExpiracion as string,
      intentos: Number(d.intentos ?? 0),
      maxIntentos: Number(d.maxIntentos ?? 5),
      respondida: Boolean(d.respondida),
      respondidaEn: d.respondidaEn as string | undefined,
    };
  },

  async registrarIntento(token: string): Promise<void> {
    const db = adminDb();
    await db.collection(COLECCION).doc(token).update({
      intentos: FieldValue.increment(1),
      ultimoIntentoEn: FieldValue.serverTimestamp(),
    });
  },

  async marcarRespondida(token: string): Promise<void> {
    const db = adminDb();
    await db.collection(COLECCION).doc(token).update({
      respondida: true,
      respondidaEn: new Date().toISOString(),
      actualizadoEn: FieldValue.serverTimestamp(),
    });
  },
};
