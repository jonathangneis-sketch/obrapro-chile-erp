/**
 * OBRAPRO CHILE — Acceso con Admin SDK a la cotización que responde un
 * proveedor externo desde un enlace con token (`/api/cotizaciones/responder`).
 *
 * SERVER-ONLY. La ruta es pública (el proveedor no tiene cuenta) y por eso el
 * SDK de cliente no sirve: en el servidor no tiene sesión y las reglas de
 * `cotizaciones` y `solicitudes_materiales` (solo miembros) lo rechazan.
 *
 * Mínimo privilegio: lo único que esta ruta puede escribir es la oferta del
 * proveedor dueño del token dentro del arreglo `ofertas` (más `actualizadoEn`).
 * Nunca toca `estado`, `organizationId`, adjudicación ni la solicitud. La
 * pertenencia a la organización se verifica contra el token.
 */
import { adminDb } from "@/lib/firebaseAdmin";
import { FieldValue } from "firebase-admin/firestore";
import { sinUndefined } from "@/lib/utils/firestoreData";
import { calcularTotalOferta } from "@/lib/domain/abastecimiento/comparacionOfertas";
import type { OfertaProveedor, SolicitudMaterial } from "@/types/abastecimiento";

const COL_COTIZACIONES = "cotizaciones";
const COL_SOLICITUDES = "solicitudes_materiales";

/** Vista mínima de la cotización que necesita la ruta pública. */
export interface CotizacionParaProveedor {
  id: string;
  organizationId: string;
  solicitudId: string;
  solicitudNumero: string;
  numero: string;
  estado: string;
  cierraEn: Date | null;
}

/** Vista mínima de la solicitud (solo lo que se le muestra al proveedor). */
export interface SolicitudParaProveedor {
  id: string;
  organizationId: string;
  justificacion: string;
  items: SolicitudMaterial["items"];
}

function aFecha(v: unknown): Date | null {
  if (v === null || v === undefined) return null;
  const conToDate = v as { toDate?: () => Date };
  const d =
    typeof conToDate.toDate === "function"
      ? conToDate.toDate()
      : v instanceof Date
        ? v
        : new Date(v as string);
  return Number.isNaN(d.getTime()) ? null : d;
}

export async function obtenerCotizacionParaProveedor(
  cotizacionId: string,
): Promise<CotizacionParaProveedor | null> {
  const snap = await adminDb().collection(COL_COTIZACIONES).doc(cotizacionId).get();
  if (!snap.exists) return null;
  const d = snap.data() as Record<string, unknown>;
  return {
    id: snap.id,
    organizationId: (d.organizationId ?? "") as string,
    solicitudId: (d.solicitudId ?? "") as string,
    solicitudNumero: (d.solicitudNumero ?? "") as string,
    numero: (d.numero ?? "") as string,
    estado: (d.estado as string) ?? "ABIERTA",
    cierraEn: aFecha(d.cierraEn),
  };
}

export async function obtenerSolicitudParaProveedor(
  solicitudId: string,
): Promise<SolicitudParaProveedor | null> {
  const snap = await adminDb().collection(COL_SOLICITUDES).doc(solicitudId).get();
  if (!snap.exists) return null;
  const d = snap.data() as Record<string, unknown>;
  return {
    id: snap.id,
    organizationId: (d.organizationId ?? "") as string,
    justificacion: (d.justificacion as string) ?? "",
    items: (d.items as SolicitudMaterial["items"]) ?? [],
  };
}

export type ResultadoRegistroOferta = "ok" | "no_encontrada" | "otra_organizacion" | "cerrada";

/**
 * Registra (o reemplaza) la oferta del proveedor dentro de una transacción:
 * dos proveedores que responden a la vez no se pisan (se lee el arreglo actual
 * y se reescribe dentro de la misma transacción). El total se recalcula desde
 * las líneas; el que mande el cliente no se usa.
 */
export async function registrarOfertaProveedor(
  cotizacionId: string,
  organizationId: string,
  oferta: Omit<OfertaProveedor, "total">,
): Promise<ResultadoRegistroOferta> {
  const db = adminDb();
  const ref = db.collection(COL_COTIZACIONES).doc(cotizacionId);
  return db.runTransaction(async (tx): Promise<ResultadoRegistroOferta> => {
    const snap = await tx.get(ref);
    if (!snap.exists) return "no_encontrada";
    const d = snap.data() as Record<string, unknown>;
    if (d.organizationId !== organizationId) return "otra_organizacion";
    if (d.estado !== "ABIERTA" && d.estado !== "EN_EVALUACION") return "cerrada";

    const existentes = Array.isArray(d.ofertas) ? (d.ofertas as Record<string, unknown>[]) : [];
    const otras = existentes.filter((o) => o?.proveedorId !== oferta.proveedorId);
    const conTotal: OfertaProveedor = { ...oferta, total: calcularTotalOferta(oferta.items) };

    tx.update(ref, {
      ofertas: [...otras, sinUndefined(conTotal)],
      actualizadoEn: FieldValue.serverTimestamp(),
    });
    return "ok";
  });
}
