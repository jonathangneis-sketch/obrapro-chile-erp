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
  updateDoc,
  query,
  where,
  serverTimestamp,
  runTransaction,
  deleteField,
  Timestamp,
} from "firebase/firestore";
import { db } from "@/lib/firebase";
import { sinUndefined } from "@/lib/utils/firestoreData";
import {
  mayorCorrelativoOC,
  siguienteCorrelativoOC,
} from "@/lib/domain/abastecimiento/correlativoOC";
import type {
  SolicitudMaterial,
  SolicitudMaterialInput,
  EstadoSolicitud,
  Cotizacion,
  CotizacionInput,
  EstadoCotizacion,
  OfertaProveedor,
  OrdenCompraInput,
  TotalesOC,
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
 * Mayor correlativo del año ya usado en `coleccion` para el prefijo dado
 * (0 si no hay o si la lectura falla: no bloquea la creación).
 */
async function mayorCorrelativoExistente(
  coleccion: string,
  orgId: string,
  prefijo: string,
  year: number,
): Promise<number> {
  try {
    const snap = await getDocs(
      query(collection(db, coleccion), where("organizationId", "==", orgId)),
    );
    const numeros = snap.docs.map((d) => {
      const n = d.data().numero;
      return typeof n === "string" && n.startsWith(`${prefijo}-`)
        ? `OC-${n.slice(prefijo.length + 1)}`
        : n;
    });
    return mayorCorrelativoOC(numeros, year);
  } catch (err) {
    console.warn(`[solicitudesRepository] No se pudo leer el correlativo existente de ${coleccion}:`, err);
    return 0;
  }
}

/**
 * Crea un documento con correlativo `PREFIJO-YYYY-NNNN` en UNA transacción
 * (contador + documento). Reinicia la numeración cada año calendario, igual
 * que la de OC. Si la escritura del documento falla, el contador no avanza:
 * antes el número se consumía en una transacción aparte y un addDoc fallido
 * dejaba huecos en la serie.
 */
async function crearConCorrelativo(
  coleccion: string,
  orgId: string,
  contador: string,
  prefijo: string,
  construir: (numero: string) => Record<string, unknown>,
): Promise<string> {
  const contadorRef = doc(db, "empresas", orgId, "counters", contador);
  const docRef = doc(collection(db, coleccion));
  const year = new Date().getFullYear();
  // Sin contador del año (datos migrados o año nuevo): sembrar con el mayor
  // número existente para no repetir uno ya usado.
  const previo = await getDoc(contadorRef);
  const contadorPrevio = previo.exists()
    ? (previo.data() as { ultimo?: number; year?: number })
    : null;
  const mayorExistente =
    contadorPrevio?.year === year
      ? 0
      : await mayorCorrelativoExistente(coleccion, orgId, prefijo, year);
  await runTransaction(db, async (tx) => {
    const snap = await tx.get(contadorRef);
    const contador = snap.exists()
      ? (snap.data() as { ultimo?: number; year?: number })
      : null;
    const numero = siguienteCorrelativoOC(contador, year, mayorExistente);
    tx.set(contadorRef, { ultimo: numero, year }, { merge: true });
    tx.set(
      docRef,
      sinUndefined(
        construir(`${prefijo}-${year}-${String(numero).padStart(4, "0")}`),
      ),
    );
  });
  return docRef.id;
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
  return crearConCorrelativo(COL_SOLICITUDES, orgId, "solicitud", "SM", (numero) => ({
    ...data,
    organizationId: orgId,
    numero,
    solicitadoPor: uid,
    solicitadoPorNombre: nombreSolicitante,
    aprobadoPor: null,
    creadoEn: serverTimestamp(),
    actualizadoEn: serverTimestamp(),
  }));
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
  await updateDoc(
    doc(db, COL_SOLICITUDES, solicitudId),
    sinUndefined({ ...rest, actualizadoEn: serverTimestamp() }),
  );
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
  return crearConCorrelativo(COL_COTIZACIONES, orgId, "cotizacion", "COT", (numero) => ({
    ...data,
    organizationId: orgId,
    numero,
    creadoPor: uid,
    creadoEn: serverTimestamp(),
    actualizadoEn: serverTimestamp(),
  }));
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
  await updateDoc(
    doc(db, COL_COTIZACIONES, cotizacionId),
    sinUndefined({ ...rest, actualizadoEn: serverTimestamp() }),
  );
}

// ── Adjudicación atómica ─────────────────────────────────────────────────────

export interface AdjudicacionAtomicaInput {
  orgId: string;
  uid: string;
  cotizacionId: string;
  /** Solicitud que origina la compra; en compra directa no hay cotización. */
  solicitudId: string;
  ocInput: OrdenCompraInput;
  totales: TotalesOC;
  /** Campos a escribir en la cotización (omitir en compra directa). */
  patchCotizacion?: Partial<Cotizacion>;
  /** Campos extra de la solicitud (el `estado` ADJUDICADA y `ocGeneradaId` se agregan solos). */
  patchSolicitud?: Partial<SolicitudMaterial>;
  /** Estados desde los que la cotización puede adjudicarse. */
  estadosCotizacionPermitidos?: EstadoCotizacion[];
  /** Estados desde los que la solicitud puede pasar a ADJUDICADA. */
  estadosSolicitudPermitidos: EstadoSolicitud[];
}

/**
 * Crea la OC, marca la cotización ADJUDICADA y la solicitud ADJUDICADA en UNA
 * transacción, revalidando los estados dentro de ella.
 *
 * Antes eran tres escrituras independientes (createOrdenCompra →
 * updateCotizacion → transicionarSolicitud). Si la segunda o la tercera
 * fallaban, la cotización seguía "abierta" y el usuario reintentaba: se creaba
 * una SEGUNDA OC por la misma compra. Además dos usuarios adjudicando a la vez
 * generaban dos OC. Con la transacción, el segundo intento ve la cotización ya
 * adjudicada y falla sin escribir nada.
 */
export async function adjudicarAtomico(
  input: AdjudicacionAtomicaInput,
): Promise<string> {
  const {
    orgId,
    uid,
    cotizacionId,
    solicitudId,
    ocInput,
    totales,
    patchCotizacion,
    patchSolicitud,
    estadosCotizacionPermitidos,
    estadosSolicitudPermitidos,
  } = input;

  const cotRef = cotizacionId ? doc(db, COL_COTIZACIONES, cotizacionId) : null;
  const solRef = doc(db, COL_SOLICITUDES, solicitudId);
  const contadorRef = doc(db, "empresas", orgId, "counters", "oc");
  const ocRef = doc(collection(db, "ordenes_compra"));
  const year = new Date().getFullYear();

  const previo = await getDoc(contadorRef);
  const contadorPrevio = previo.exists()
    ? (previo.data() as { ultimo?: number; year?: number })
    : null;
  const mayorExistente =
    contadorPrevio?.year === year
      ? 0
      : await mayorCorrelativoExistente("ordenes_compra", orgId, "OC", year);

  await runTransaction(db, async (tx) => {
    // Lecturas primero (regla de Firestore: todas las lecturas antes de escribir).
    const [cotSnap, solSnap, contSnap] = await Promise.all([
      cotRef ? tx.get(cotRef) : Promise.resolve(null),
      tx.get(solRef),
      tx.get(contadorRef),
    ]);

    if (cotRef && estadosCotizacionPermitidos) {
      if (!cotSnap?.exists()) throw new Error("La cotización ya no existe.");
      const est = (cotSnap.data() as { estado?: EstadoCotizacion }).estado;
      const oc = (cotSnap.data() as { ocGeneradaId?: string }).ocGeneradaId;
      if (!est || !estadosCotizacionPermitidos.includes(est)) {
        throw new Error(
          est === "ADJUDICADA"
            ? `La cotización ya fue adjudicada${oc ? ` (OC ${oc})` : ""}. Recarga la página.`
            : `La cotización está "${est}" y no puede adjudicarse.`,
        );
      }
    }
    if (!solSnap.exists()) throw new Error("La solicitud ya no existe.");
    const estSol = (solSnap.data() as { estado?: EstadoSolicitud }).estado;
    if (!estSol || !estadosSolicitudPermitidos.includes(estSol)) {
      throw new Error(
        `La solicitud está "${estSol}" y no puede pasar a ADJUDICADA (¿ya se generó la OC?). Recarga la página.`,
      );
    }

    const contador = contSnap.exists()
      ? (contSnap.data() as { ultimo?: number; year?: number })
      : null;
    const numero = siguienteCorrelativoOC(contador, year, mayorExistente);

    tx.set(contadorRef, { ultimo: numero, year }, { merge: true });
    tx.set(
      ocRef,
      sinUndefined({
        ...ocInput,
        ...totales,
        organizationId: orgId,
        numero: `OC-${year}-${String(numero).padStart(4, "0")}`,
        aprobadoPor: null,
        creadoPor: uid,
        creadoEn: serverTimestamp(),
        actualizadoEn: serverTimestamp(),
      }),
    );
    if (cotRef) {
      tx.update(
        cotRef,
        sinUndefined({
          ...patchCotizacion,
          estado: "ADJUDICADA",
          ocGeneradaId: ocRef.id,
          actualizadoEn: serverTimestamp(),
        }),
      );
    }
    tx.update(
      solRef,
      sinUndefined({
        ...patchSolicitud,
        estado: "ADJUDICADA",
        ocGeneradaId: ocRef.id,
        actualizadoEn: serverTimestamp(),
      }),
    );
  });

  return ocRef.id;
}

/**
 * Declara desierta una cotización y devuelve la solicitud a APROBADA (para que
 * pueda cotizarse de nuevo o comprarse directo), en una sola transacción.
 * Sin esto una cotización sin ofertas válidas dejaba la solicitud atascada en
 * EN_COTIZACION sin salida desde la interfaz.
 */
export async function declararDesiertaAtomico(
  cotizacionId: string,
  solicitudId: string | null,
): Promise<void> {
  const cotRef = doc(db, COL_COTIZACIONES, cotizacionId);
  const solRef = solicitudId ? doc(db, COL_SOLICITUDES, solicitudId) : null;
  await runTransaction(db, async (tx) => {
    const cotSnap = await tx.get(cotRef);
    const solSnap = solRef ? await tx.get(solRef) : null;
    if (!cotSnap.exists()) throw new Error("La cotización ya no existe.");
    const est = (cotSnap.data() as { estado?: EstadoCotizacion }).estado;
    if (est !== "ABIERTA" && est !== "EN_EVALUACION") {
      throw new Error(`La cotización está "${est}" y no puede declararse desierta.`);
    }
    tx.update(cotRef, { estado: "DESIERTA", actualizadoEn: serverTimestamp() });
    if (solRef && solSnap?.exists()) {
      const estSol = (solSnap.data() as { estado?: EstadoSolicitud }).estado;
      if (estSol === "EN_COTIZACION") {
        tx.update(solRef, {
          estado: "APROBADA",
          cotizacionId: deleteField(),
          actualizadoEn: serverTimestamp(),
        });
      }
    }
  });
}
