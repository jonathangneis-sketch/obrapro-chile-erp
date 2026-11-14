/**
 * ObraPro Chile — Repositorio: Abastecimiento
 * Colecciones:
 *   organizations/{orgId}/proveedores/{proveedorId}
 *   organizations/{orgId}/ordenes_compra/{ocId}
 *   organizations/{orgId}/contadores/oc  → { ultimo: number }
 */

import {
  collection,
  doc,
  getDoc,
  getDocs,
  addDoc,
  updateDoc,
  setDoc,
  query,
  where,
  serverTimestamp,
  runTransaction,
  Timestamp,
  onSnapshot,
  type QueryConstraint,
} from "firebase/firestore";
import { db } from "@/lib/firebase";
import { sinUndefined } from "@/lib/utils/firestoreData";
import {
  mayorCorrelativoOC,
  siguienteCorrelativoOC,
} from "@/lib/domain/abastecimiento/correlativoOC";
import type {
  Proveedor,
  ProveedorInput,
  OrdenCompra,
  OrdenCompraInput,
  EstadoProveedor,
  EspecialidadProveedor,
  EstadoOC,
  TotalesOC,
} from "@/types/abastecimiento";

// ── Helpers ───────────────────────────────────────────────────────────────────

function toDate(v: unknown): Date {
  if (v instanceof Timestamp) return v.toDate();
  if (v instanceof Date) return v;
  return new Date(v as string);
}

function proveedorFromDoc(
  id: string,
  data: Record<string, unknown>,
): Proveedor {
  return {
    id,
    organizationId: data.organizationId as string,
    razonSocial: data.razonSocial as string,
    rut: data.rut as string,
    giro: data.giro as string,
    especialidades: (data.especialidades as EspecialidadProveedor[]) ?? [],
    contacto: (data.contacto as Proveedor["contacto"]) ?? {
      nombre: "",
      telefono: "",
      email: "",
    },
    direccion: (data.direccion as Proveedor["direccion"]) ?? {
      calle: "",
      comuna: "",
      region: "",
    },
    condicionesPago: (data.condicionesPago as string) ?? "",
    evaluacion: (data.evaluacion as number) ?? 0,
    nEvaluaciones: (data.nEvaluaciones as number) ?? 0,
    estado: (data.estado as EstadoProveedor) ?? "activo",
    creadoEn: toDate(data.creadoEn),
    actualizadoEn: toDate(data.actualizadoEn),
  };
}

function ocFromDoc(id: string, data: Record<string, unknown>): OrdenCompra {
  return {
    id,
    organizationId: (data.organizationId ?? data.empresaId ?? "") as string,
    proyectoId: data.proyectoId as string,
    proveedorId: data.proveedorId as string,
    proveedorNombre: data.proveedorNombre as string,
    numero: data.numero as string,
    estado: data.estado as EstadoOC,
    items: (data.items as OrdenCompra["items"]) ?? [],
    subtotal: (data.subtotal as number) ?? 0,
    iva: (data.iva as number) ?? 0,
    total: (data.total as number) ?? 0,
    moneda: (data.moneda as OrdenCompra["moneda"]) ?? "CLP",
    condicionesPago: (data.condicionesPago as string) ?? "",
    fechaEntregaEsperada: data.fechaEntregaEsperada
      ? toDate(data.fechaEntregaEsperada)
      : null,
    observaciones: (data.observaciones as string) ?? "",
    aprobadoPor: (data.aprobadoPor as string | null) ?? null,
    creadoPor: data.creadoPor as string,
    creadoEn: toDate(data.creadoEn),
    actualizadoEn: toDate(data.actualizadoEn),

    // ⚠️ AÑADIDO 2026-08-13 (P1-3) — estos dos campos NO se mapeaban.
    //
    // `procesarAprobacionCascade` los escribe en Firestore al aprobar
    // (abastecimientoService.ts), y el tipo `OrdenCompra` los declara, pero
    // `ocFromDoc` los omitía. Consecuencia: TODA orden de compra leída llegaba
    // con `compromisoAplicado === undefined`, de modo que la guardia de
    // `transicionarEstadoOC`
    //
    //     if (nuevoEstado === "ANULADA" && oc.compromisoAplicado)
    //
    // era SIEMPRE falsa y `reversarCompromiso()` nunca se ejecutaba: era código
    // muerto. Anular una OC de $50M dejaba esos $50M comprometidos a perpetuidad
    // en el presupuesto de la partida y en el Cost Ledger.
    //
    // Efecto secundario del mismo bug, en sentido contrario: como el flag
    // tampoco se leía al APROBAR, una OC ya comprometida que volviera a pasar
    // por APROBADA se comprometía DE NUEVO (la guardia de idempotencia
    // dependía del mismo campo). Mapearlo cierra los dos lados.
    compromisoAplicado: (data.compromisoAplicado as boolean | undefined) ?? false,
    montoComprometido: (data.montoComprometido as number | undefined) ?? 0,
    // Escudo financiero: sin este mapeo la bandeja de aprobaciones nunca
    // veía la advertencia aunque estuviera guardada.
    tieneDesviacion: (data.tieneDesviacion as boolean | undefined) ?? false,
    mensajeDesviacion: data.mensajeDesviacion as string | undefined,
  };
}

// ── Proveedores ───────────────────────────────────────────────────────────────

export interface FiltrosProveedor {
  search?: string;
  estado?: EstadoProveedor;
  especialidad?: EspecialidadProveedor;
}

export async function getProveedores(
  orgId: string,
  filtros: FiltrosProveedor = {},
): Promise<Proveedor[]> {
  const ref = collection(db, "organizaciones", orgId, "proveedores");
  // Sin orderBy en Firestore: where(estado/especialidades) + orderBy(razonSocial)
  // exige un índice compuesto no declarado en firestore.indexes.json. Se ordena
  // en cliente (también evita excluir proveedores sin razonSocial).
  const constraints: QueryConstraint[] = [];
  if (filtros.estado) constraints.push(where("estado", "==", filtros.estado));
  if (filtros.especialidad)
    constraints.push(
      where("especialidades", "array-contains", filtros.especialidad),
    );

  const snap = await getDocs(query(ref, ...constraints));
  let result = snap.docs
    .map((d) => proveedorFromDoc(d.id, d.data() as Record<string, unknown>))
    .sort((a, b) => (a.razonSocial ?? "").localeCompare(b.razonSocial ?? "", "es"));

  // Filtro de texto en cliente (Firestore no soporta full-text)
  if (filtros.search) {
    const q = filtros.search.toLowerCase();
    result = result.filter(
      (p) =>
        p.razonSocial.toLowerCase().includes(q) ||
        p.rut.replace(/[.\-]/g, "").includes(q.replace(/[.\-]/g, "")) ||
        p.giro.toLowerCase().includes(q),
    );
  }
  return result;
}

export async function getProveedor(
  orgId: string,
  proveedorId: string,
): Promise<Proveedor | null> {
  const snap = await getDoc(
    doc(db, "organizaciones", orgId, "proveedores", proveedorId),
  );
  return snap.exists()
    ? proveedorFromDoc(snap.id, snap.data() as Record<string, unknown>)
    : null;
}

function normalizarRutProveedor(rut: string | undefined | null): string {
  return (rut ?? "").replace(/[.\-\s]/g, "").toUpperCase();
}

export async function createProveedor(
  orgId: string,
  data: ProveedorInput,
): Promise<string> {
  // RUT único por organización: dos fichas del mismo proveedor parten su
  // historial de compras y su scorecard en dos y permiten emitir OC contra
  // una ficha bloqueada usando la "otra".
  const rutNuevo = normalizarRutProveedor(data.rut);
  if (rutNuevo) {
    const existentes = await getDocs(
      collection(db, "organizaciones", orgId, "proveedores"),
    );
    const duplicado = existentes.docs.find(
      (d) =>
        normalizarRutProveedor((d.data() as { rut?: string }).rut) === rutNuevo,
    );
    if (duplicado) {
      const nombre =
        (duplicado.data() as { razonSocial?: string }).razonSocial ??
        "otro proveedor";
      throw new Error(
        `Ya existe un proveedor con el RUT ${data.rut} (${nombre}).`,
      );
    }
  }
  const ref = await addDoc(
    collection(db, "organizaciones", orgId, "proveedores"),
    sinUndefined({
      ...data,
      organizationId: orgId,
      evaluacion: 0,
      nEvaluaciones: 0,
      estado: data.estado ?? "activo",
      creadoEn: serverTimestamp(),
      actualizadoEn: serverTimestamp(),
    }),
  );
  return ref.id;
}

export async function updateProveedor(
  orgId: string,
  proveedorId: string,
  data: Partial<Proveedor>,
): Promise<void> {
  const { id: _id, organizationId: _org, creadoEn: _c, ...rest } = data;
  void _id;
  void _org;
  void _c;
  // Mismo control de RUT único que en la creación (excluyendo la propia ficha).
  const rutNuevo = normalizarRutProveedor(rest.rut);
  if (rutNuevo) {
    const existentes = await getDocs(
      collection(db, "organizaciones", orgId, "proveedores"),
    );
    const duplicado = existentes.docs.find(
      (d) =>
        d.id !== proveedorId &&
        normalizarRutProveedor((d.data() as { rut?: string }).rut) === rutNuevo,
    );
    if (duplicado) {
      throw new Error(`Ya existe otro proveedor con el RUT ${rest.rut}.`);
    }
  }
  await updateDoc(
    doc(db, "organizaciones", orgId, "proveedores", proveedorId),
    sinUndefined({
      ...rest,
      actualizadoEn: serverTimestamp(),
    }),
  );
}

/** Soft delete: marca como bloqueado en lugar de eliminar */
export async function deleteProveedor(
  orgId: string,
  proveedorId: string,
): Promise<void> {
  await updateDoc(
    doc(db, "organizaciones", orgId, "proveedores", proveedorId),
    {
      estado: "bloqueado",
      actualizadoEn: serverTimestamp(),
    },
  );
}

/** Agrega una evaluación (1-5) y recalcula el promedio */
export async function evaluarProveedor(
  orgId: string,
  proveedorId: string,
  rating: number,
): Promise<void> {
  const provRef = doc(db, "organizaciones", orgId, "proveedores", proveedorId);
  await runTransaction(db, async (tx) => {
    const snap = await tx.get(provRef);
    if (!snap.exists()) throw new Error("Proveedor no encontrado");
    const { evaluacion, nEvaluaciones } = snap.data() as {
      evaluacion: number;
      nEvaluaciones: number;
    };
    const total = evaluacion * nEvaluaciones + rating;
    const n = nEvaluaciones + 1;
    tx.update(provRef, {
      evaluacion: Math.round((total / n) * 10) / 10,
      nEvaluaciones: n,
      actualizadoEn: serverTimestamp(),
    });
  });
}

// ── Órdenes de Compra ─────────────────────────────────────────────────────────

export interface FiltrosOC {
  estado?: EstadoOC;
  proveedorId?: string;
  proyectoId?: string;
}

export async function getOrdenesCompra(
  orgId: string,
  filtros: FiltrosOC = {},
): Promise<OrdenCompra[]> {
  const ref = collection(db, "ordenes_compra");
  const constraints = [where("organizationId", "==", orgId)];
  if (filtros.estado)
    constraints.push(where("estado", "==", filtros.estado) as never);
  if (filtros.proveedorId)
    constraints.push(where("proveedorId", "==", filtros.proveedorId) as never);
  if (filtros.proyectoId)
    constraints.push(where("proyectoId", "==", filtros.proyectoId) as never);

  const snap = await getDocs(query(ref, ...constraints));
  const ocs = snap.docs.map((d) =>
    ocFromDoc(d.id, d.data() as Record<string, unknown>),
  );
  return ocs.sort((a, b) => b.creadoEn.getTime() - a.creadoEn.getTime());
}

export function subscribeOrdenesCompraPendientes(
  orgId: string,
  proyectoId: string,
  callback: (ocs: OrdenCompra[]) => void,
  onError?: (error: Error) => void,
): () => void {
  const q = query(
    collection(db, "ordenes_compra"),
    where("organizationId", "==", orgId),
    where("proyectoId", "==", proyectoId),
    where("estado", "==", "PENDIENTE_APROBACION"),
  );
  return onSnapshot(
    q,
    (snap) => {
      const data = snap.docs.map((doc) =>
        ocFromDoc(doc.id, doc.data() as Record<string, unknown>),
      );
      callback(data);
    },
    // Sin este callback un error de permisos/red dejaba al llamador con el
    // spinner de carga para siempre.
    (err) => onError?.(err),
  );
}

export async function getOrdenCompra(
  orgId: string,
  ocId: string,
): Promise<OrdenCompra | null> {
  const snap = await getDoc(doc(db, "ordenes_compra", ocId));
  return snap.exists()
    ? ocFromDoc(snap.id, snap.data() as Record<string, unknown>)
    : null;
}

/**
 * Mayor correlativo `OC-{year}-N` ya usado por la organización. Las OC
 * antiguas o migradas pueden tener `empresaId` en vez de `organizationId`, así
 * que se consultan ambas. Solo se llama cuando el contador falta o es de otro
 * año (una vez por organización y año). Si la lectura falla, devuelve 0 y la
 * creación sigue como antes, sin bloquear la compra.
 */
async function mayorCorrelativoOCExistente(orgId: string, year: number): Promise<number> {
  try {
    const col = collection(db, "ordenes_compra");
    const [porOrg, porEmpresa] = await Promise.all([
      getDocs(query(col, where("organizationId", "==", orgId))),
      getDocs(query(col, where("empresaId", "==", orgId))).catch(() => null),
    ]);
    const numeros = [...porOrg.docs, ...(porEmpresa?.docs ?? [])].map((d) => d.data().numero);
    return mayorCorrelativoOC(numeros, year);
  } catch (err) {
    console.warn("[abastecimientoRepository] No se pudo leer el correlativo existente de OC:", err);
    return 0;
  }
}

/**
 * Crea una Orden de Compra en UNA sola transacción: incrementa el correlativo
 * `OC-YYYY-NNNN` (empresas/{org}/counters/oc) y escribe la OC. Antes eran dos
 * pasos (transacción del contador + addDoc): si el addDoc fallaba (p. ej. un
 * campo `undefined` o un corte de red) el número quedaba consumido y la serie
 * de OC con un hueco; un reintento del usuario no lo reutilizaba.
 *
 * `OrdenCompraInput` omite a propósito `subtotal`/`iva`/`total` (nunca se
 * aceptan calculados por el cliente) — por eso `totales` es un parámetro
 * aparte: el llamador (típicamente `AbastecimientoApplicationService`) los
 * calcula con `calcularTotalesOC` y los pasa ya resueltos.
 */
export async function createOrdenCompra(
  orgId: string,
  uid: string,
  data: OrdenCompraInput,
  totales: TotalesOC,
): Promise<string> {
  const contadorRef = doc(db, "empresas", orgId, "counters", "oc");
  const ocRef = doc(collection(db, "ordenes_compra"));
  const year = new Date().getFullYear();

  // Sin contador del año (organización migrada o año nuevo): sembrar con la
  // mayor OC existente para no repetir un número ya usado.
  const previo = await getDoc(contadorRef);
  const contadorPrevio = previo.exists()
    ? (previo.data() as { ultimo?: number; year?: number })
    : null;
  const mayorExistente =
    contadorPrevio?.year === year ? 0 : await mayorCorrelativoOCExistente(orgId, year);

  await runTransaction(db, async (tx) => {
    const snap = await tx.get(contadorRef);
    const contador = snap.exists()
      ? (snap.data() as { ultimo?: number; year?: number })
      : null;
    const numero = siguienteCorrelativoOC(contador, year, mayorExistente);
    tx.set(contadorRef, { ultimo: numero, year }, { merge: true });
    tx.set(
      ocRef,
      sinUndefined({
        ...data,
        ...totales,
        organizationId: orgId,
        numero: `OC-${year}-${String(numero).padStart(4, "0")}`,
        aprobadoPor: null,
        creadoPor: uid,
        creadoEn: serverTimestamp(),
        actualizadoEn: serverTimestamp(),
      }),
    );
  });
  return ocRef.id;
}

export async function updateOrdenCompra(
  orgId: string,
  ocId: string,
  data: Partial<OrdenCompra>,
): Promise<void> {
  const {
    id: _id,
    organizationId: _org,
    numero: _n,
    creadoEn: _c,
    creadoPor: _cp,
    ...rest
  } = data;
  void _id;
  void _org;
  void _n;
  void _c;
  void _cp;
  await updateDoc(
    doc(db, "ordenes_compra", ocId),
    sinUndefined({
      ...rest,
      actualizadoEn: serverTimestamp(),
    }),
  );
}
