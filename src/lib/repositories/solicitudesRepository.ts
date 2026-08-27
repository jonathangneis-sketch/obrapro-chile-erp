/**
 * ObraPro Chile — Repositorio: Solicitudes de Materiales y Cotizaciones
 *
 * Colecciones (raíz, con tenancy por `organizationId` — mismo patrón que
 * `ordenes_compra`, ver nota de whitelist en firestore.rules):
 *   solicitudes_materiales/{solicitudId}
 *   cotizaciones/{cotizacionId}
 *   empresas/{orgId}/counters/{solicitud|cotizacion}  → { ultimo, year }
 *
 * El correlativo se genera con `runTransaction` por la misma razón que en
 * `generarNumeroOC`: dos usuarios creando una solicitud en el mismo segundo
 * obtendrían el mismo número si se leyera y escribiera por separado, y el
 * número de solicitud es el identificador con el que la obra y la oficina se
 * comunican — repetirlo hace ambiguo de qué pedido se está hablando.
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
  serverTimestamp,
  runTransaction,
  Timestamp,
} from "firebase/firestore";
import { db } from "@/lib/firebase";
import type {
  SolicitudMaterial,
  SolicitudMaterialInput,
  EstadoSolicitud,
  Cotizacion,
  CotizacionInput,
  EstadoCotizacion,
  OfertaProveedor,
  PrioridadSolicitud,
} from "@/types/abastecimiento";

const COL_SOLICITUDES = "solicitudes_materiales";
const COL_COTIZACIONES = "cotizaciones";

// ── Helpers ──────────────────────────────────────────────────────────────────

function toDate(v: unknown): Date {
  if (v instanceof Timestamp) return v.toDate();
  if (v instanceof Date) return v;
  return new Date(v as string);
}

function toDateOrNull(v: unknown): Date | null {
  if (v === null || v === undefined) return null;
  const d = toDate(v);
  return Number.isNaN(d.getTime()) ? null : d;
}

/**
 * Genera un correlativo `PREFIJO-YYYY-NNNN` de forma atómica.
 *
 * Reinicia la numeración cada año calendario, igual que la de OC: es lo que
 * espera contabilidad y lo que hace legible un número de documento.
 */
async function generarCorrelativo(
  orgId: string,
  contador: string,
  prefijo: string,
): Promise<string> {
  const contadorRef = doc(db, "empresas", orgId, "counters", contador);
  const year = new Date().getFullYear();
  let numero = 1;
  await runTransaction(db, async (tx) => {
    const snap = await tx.get(contadorRef);
    if (snap.exists()) {
      const data = snap.data() as { ultimo: number; year?: number };
      numero = data.year === year ? data.ultimo + 1 : 1;
    }
    tx.set(contadorRef, { ultimo: numero, year }, { merge: true });
  });
  return `${prefijo}-${year}-${String(numero).padStart(4, "0")}`;
}

// ── Solicitudes de Materiales ────────────────────────────────────────────────

function solicitudFromDoc(
  id: string,
  data: Record<string, unknown>,
): SolicitudMaterial {
  return {
    id,
    organizationId: (data.organizationId ?? "") as string,
    proyectoId: (data.proyectoId ?? "") as string,
    numero: (data.numero ?? "") as string,
    estado: (data.estado as EstadoSolicitud) ?? "BORRADOR",
    prioridad: (data.prioridad as PrioridadSolicitud) ?? "normal",
    items: (data.items as SolicitudMaterial["items"]) ?? [],
    fechaNecesidad: toDateOrNull(data.fechaNecesidad),
    justificacion: (data.justificacion as string) ?? "",
    solicitadoPor: (data.solicitadoPor as string) ?? "",
    solicitadoPorNombre: (data.solicitadoPorNombre as string) ?? "",
    aprobadoPor: (data.aprobadoPor as string | null) ?? null,
    motivoRechazo: data.motivoRechazo as string | undefined,
    cotizacionId: data.cotizacionId as string | undefined,
    ocGeneradaId: data.ocGeneradaId as string | undefined,
    creadoEn: toDate(data.creadoEn),
    actualizadoEn: toDate(data.actualizadoEn),
  };
}

export interface FiltrosSolicitud {
  estado?: EstadoSolicitud;
  proyectoId?: string;
  prioridad?: PrioridadSolicitud;
}

export async function getSolicitudes(
  orgId: string,
  filtros: FiltrosSolicitud = {},
): Promise<SolicitudMaterial[]> {
  const constraints = [where("organizationId", "==", orgId)];
  if (filtros.estado) constraints.push(where("estado", "==", filtros.estado) as never);
  if (filtros.proyectoId)
    constraints.push(where("proyectoId", "==", filtros.proyectoId) as never);
  if (filtros.prioridad)
    constraints.push(where("prioridad", "==", filtros.prioridad) as never);

  const snap = await getDocs(query(collection(db, COL_SOLICITUDES), ...constraints));
  // Se ordena en cliente y no con orderBy() para no exigir un índice compuesto
  // por cada combinación de filtros — mismo criterio que getOrdenesCompra.
  return snap.docs
    .map((d) => solicitudFromDoc(d.id, d.data() as Record<string, unknown>))
    .sort((a, b) => b.creadoEn.getTime() - a.creadoEn.getTime());
}

export async function getSolicitud(
  solicitudId: string,
): Promise<SolicitudMaterial | null> {
  const snap = await getDoc(doc(db, COL_SOLICITUDES, solicitudId));
  return snap.exists()
    ? solicitudFromDoc(snap.id, snap.data() as Record<string, unknown>)
    : null;
}

export async function createSolicitud(
  orgId: string,
  uid: string,
  nombreSolicitante: string,
  data: SolicitudMaterialInput,
): Promise<string> {
  const numero = await generarCorrelativo(orgId, "solicitud", "SM");
  const ref = await addDoc(collection(db, COL_SOLICITUDES), {
    ...data,
    organizationId: orgId,
    numero,
    solicitadoPor: uid,
    solicitadoPorNombre: nombreSolicitante,
    aprobadoPor: null,
    creadoEn: serverTimestamp(),
    actualizadoEn: serverTimestamp(),
  });
  return ref.id;
}

/**
 * Actualiza una solicitud. Igual que `updateOrdenCompra`, descarta los campos
 * de identidad/creación: el número correlativo y el autor no se reescriben
 * nunca, porque son la referencia con la que la obra habla del pedido.
 */
export async function updateSolicitud(
  solicitudId: string,
  data: Partial<SolicitudMaterial>,
): Promise<void> {
  const {
    id: _id,
    organizationId: _org,
    numero: _n,
    solicitadoPor: _sp,
    creadoEn: _c,
    ...rest
  } = data;
  void _id;
  void _org;
  void _n;
  void _sp;
  void _c;
  await updateDoc(doc(db, COL_SOLICITUDES, solicitudId), {
    ...rest,
    actualizadoEn: serverTimestamp(),
  });
}

// ── Cotizaciones ─────────────────────────────────────────────────────────────

function cotizacionFromDoc(
  id: string,
  data: Record<string, unknown>,
): Cotizacion {
  const ofertasRaw = (data.ofertas as Record<string, unknown>[]) ?? [];
  return {
    id,
    organizationId: (data.organizationId ?? "") as string,
    proyectoId: (data.proyectoId ?? "") as string,
    solicitudId: (data.solicitudId ?? "") as string,
    solicitudNumero: (data.solicitudNumero ?? "") as string,
    numero: (data.numero ?? "") as string,
    estado: (data.estado as EstadoCotizacion) ?? "ABIERTA",
    proveedoresInvitados: (data.proveedoresInvitados as string[]) ?? [],
    ofertas: ofertasRaw.map((o) => ({
      ...(o as unknown as OfertaProveedor),
      recibidaEn: toDate(o.recibidaEn),
    })),
    cierraEn: toDateOrNull(data.cierraEn),
    proveedorAdjudicadoId: data.proveedorAdjudicadoId as string | undefined,
    criterioAdjudicacion: data.criterioAdjudicacion as Cotizacion["criterioAdjudicacion"],
    justificacionAdjudicacion: data.justificacionAdjudicacion as string | undefined,
    ocGeneradaId: data.ocGeneradaId as string | undefined,
    creadoPor: (data.creadoPor ?? "") as string,
    adjudicadoPor: data.adjudicadoPor as string | undefined,
    creadoEn: toDate(data.creadoEn),
    actualizadoEn: toDate(data.actualizadoEn),
  };
}

export interface FiltrosCotizacion {
  estado?: EstadoCotizacion;
  proyectoId?: string;
  solicitudId?: string;
}

export async function getCotizaciones(
  orgId: string,
  filtros: FiltrosCotizacion = {},
): Promise<Cotizacion[]> {
  const constraints = [where("organizationId", "==", orgId)];
  if (filtros.estado) constraints.push(where("estado", "==", filtros.estado) as never);
  if (filtros.proyectoId)
    constraints.push(where("proyectoId", "==", filtros.proyectoId) as never);
  if (filtros.solicitudId)
    constraints.push(where("solicitudId", "==", filtros.solicitudId) as never);

  const snap = await getDocs(query(collection(db, COL_COTIZACIONES), ...constraints));
  return snap.docs
    .map((d) => cotizacionFromDoc(d.id, d.data() as Record<string, unknown>))
    .sort((a, b) => b.creadoEn.getTime() - a.creadoEn.getTime());
}

export async function getCotizacion(
  cotizacionId: string,
): Promise<Cotizacion | null> {
  const snap = await getDoc(doc(db, COL_COTIZACIONES, cotizacionId));
  return snap.exists()
    ? cotizacionFromDoc(snap.id, snap.data() as Record<string, unknown>)
    : null;
}

export async function createCotizacion(
  orgId: string,
  uid: string,
  data: CotizacionInput,
): Promise<string> {
  const numero = await generarCorrelativo(orgId, "cotizacion", "COT");
  const ref = await addDoc(collection(db, COL_COTIZACIONES), {
    ...data,
    organizationId: orgId,
    numero,
    creadoPor: uid,
    creadoEn: serverTimestamp(),
    actualizadoEn: serverTimestamp(),
  });
  return ref.id;
}

export async function updateCotizacion(
  cotizacionId: string,
  data: Partial<Cotizacion>,
): Promise<void> {
  const {
    id: _id,
    organizationId: _org,
    numero: _n,
    creadoPor: _cp,
    creadoEn: _c,
    ...rest
  } = data;
  void _id;
  void _org;
  void _n;
  void _cp;
  void _c;
  await updateDoc(doc(db, COL_COTIZACIONES, cotizacionId), {
    ...rest,
    actualizadoEn: serverTimestamp(),
  });
}
