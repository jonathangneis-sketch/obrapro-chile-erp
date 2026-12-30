import localforage from "localforage";
import {
  collection,
  runTransaction,
  serverTimestamp,
  doc,
  getDoc,
  type CollectionReference,
} from "firebase/firestore";
import { db } from "@/lib/firebase";
import { auth } from "@/lib/firebase";
// Solo el tipo: el servicio de Storage (y el compresor de imágenes que trae)
// se carga cuando hay fotos que subir. Esta cola la importa el panel entero
// (DashboardShell); con el import estático cada pantalla bajaba Storage y el
// compresor de fotos aunque nunca subiera una.
import type { uploadParteDiarioFoto } from "@/lib/services/storageService";

if (typeof window !== "undefined") {
  localforage.config({
    name: "ObraProOfflineDB",
    storeName: "sync_queue",
    driver: localforage.INDEXEDDB,
  });
}

const MAX_RETRIES = 3;

// ── Tipos de accion ────────────────────────────────────────────────────────────

export type QueuedActionType =
  "parte_diario" | "avance_partida" | "material_consumido" | "nc_obra";

export interface QueuedAction {
  id: string;
  type: QueuedActionType;
  payload: unknown;
  timestamp: number;
  projectId: string;
  /** Número de intentos fallidos de sincronización (≥ MAX_RETRIES → abandonar) */
  retries?: number;
  /** false cuando se escribe directo con señal (smartSave); por defecto true. */
  wasOffline?: boolean;
}

// ── Payloads tipados ──────────────────────────────────────────────────────────

export interface AvancePartidaPayload {
  partidaId: string;
  avanceReal: number;
  avanceDia: number;
  comentario?: string;
  registradoPor: string;
  fecha: string;
  /**
   * Versión del documento `partidas/{partidaId}` que el cliente tenía cuando
   * registró este avance offline. Se usa para detección de conflictos OCC.
   * Ausente en acciones antiguas → se trata como versión 0 (best-effort).
   */
  _version?: number;
}

export interface MaterialConsumidoPayload {
  materialId: string;
  materialDescripcion: string;
  cantidadConsumida: number;
  unidad: string;
  bodegaId?: string;
  registradoPor: string;
  fecha: string;
}

export interface NcObraPayload {
  titulo: string;
  descripcion: string;
  especialidad: string;
  nivel: "critica" | "mayor" | "menor";
  partidaId?: string;
  fotoUrls?: string[];
  registradoPor: string;
  fecha: string;
}

interface ParteDiarioEnCola {
  fecha: string;
  data: Record<string, unknown>;
  fotosPendientes?: { id: string; nombre: string; file: File }[];
}

// ── Helpers internos ──────────────────────────────────────────────────────────

async function resolveOrgId(uid: string): Promise<string> {
  const userDoc = await getDoc(doc(db, "usuarios", uid));
  const orgId = userDoc.data()?.organizationId as string | undefined;
  if (!orgId)
    throw new Error("Sin organizacion - completa el onboarding primero.");
  return orgId;
}

function resolveCollection(type: QueuedActionType, projectId: string) {
  switch (type) {
    case "parte_diario":
      return collection(db, "proyectos", projectId, "partes_diarios");
    case "avance_partida":
      return collection(db, "proyectos", projectId, "avances_partida");
    case "material_consumido":
      return collection(db, "proyectos", projectId, "movimientos_bodega");
    case "nc_obra":
      return collection(db, "proyectos", projectId, "no_conformidades");
  }
}

/**
 * Escritura idempotente: el documento usa como id el de la acción en cola.
 * Si una sincronización anterior alcanzó a escribir pero se cortó antes de
 * sacar la acción de la cola (respuesta perdida, pestaña cerrada), el
 * reintento encuentra el documento y no lo duplica.
 */
async function crearSiNoExiste(
  col: CollectionReference,
  id: string,
  data: Record<string, unknown>,
): Promise<void> {
  const ref = doc(col, id);
  await runTransaction(db, async (tx) => {
    const snap = await tx.get(ref);
    if (!snap.exists()) tx.set(ref, data);
  });
}

/**
 * Sincroniza un avance de partida con OCC (Optimistic Concurrency Control).
 *
 * Estrategia de conflicto: si otro worker ya escribió una versión más reciente,
 * se toma el máximo de avanceReal (el trabajo en construcción sólo avanza).
 * Se registra un flag `_conflictResolved: true` para auditoría.
 *
 * La colección `avances_partida` recibe el historial (inmutable) con el id de
 * la acción, en la misma transacción que actualiza `avanceReal`.
 */
async function syncAvancePartida(
  action: QueuedAction,
  organizationId: string,
): Promise<void> {
  const p = action.payload as AvancePartidaPayload;
  const col = resolveCollection("avance_partida", action.projectId);

  // Historial y avance en UNA transacción, con el id de la acción: un
  // reintento no duplica el historial ni vuelve a sumar el avance.
  const historialRef = doc(col, action.id);
  const partidaRef = doc(
    db,
    "proyectos",
    action.projectId,
    "partidas",
    p.partidaId,
  );

  await runTransaction(db, async (tx) => {
    const yaRegistrado = await tx.get(historialRef);
    const snap = await tx.get(partidaRef);
    if (yaRegistrado.exists()) return; // ya sincronizada en un intento anterior
    tx.set(historialRef, {
      ...(action.payload as object),
      organizationId,
      projectId: action.projectId,
      syncedAt: serverTimestamp(),
      wasOffline: action.wasOffline ?? true,
    });
    if (!snap.exists()) return; // partida eliminada concurrentemente: queda solo el historial

    const current = snap.data() as {
      avanceReal?: number;
      _version?: number;
    };
    const currentVersion = current._version ?? 0;
    const actionVersion = p._version ?? 0;

    if (currentVersion > actionVersion) {
      // ── CONFLICTO: versión remota más reciente ─────────────────────────────
      // Merge strategy: max progress (el avance de obra no retrocede)
      const mergedAvance = Math.max(current.avanceReal ?? 0, p.avanceReal);
      tx.update(partidaRef, {
        avanceReal: mergedAvance,
        _version: currentVersion + 1,
        _updatedAt: serverTimestamp(),
        _conflictResolved: true,
        _conflictResolutionStrategy: "max_progress",
        _conflictAt: new Date().toISOString(),
      });
    } else {
      // ── Sin conflicto: escritura normal ───────────────────────────────────
      tx.update(partidaRef, {
        avanceReal: p.avanceReal,
        _version: currentVersion + 1,
        _updatedAt: serverTimestamp(),
      });
    }
  });
}

/**
 * Fotos del parte ya subidas por una acción de la cola, para que un reintento
 * (el PUT falló después de subirlas) no las suba otra vez. Clave:
 * `${action.id}:${foto.id}`. Vive en memoria: tras recargar la página una foto
 * podría subirse de nuevo, con un nombre nuevo (ya no choca en Storage).
 */
const fotosParteSubidas = new Map<
  string,
  Awaited<ReturnType<typeof uploadParteDiarioFoto>>
>();

async function syncParteDiario(
  action: QueuedAction,
  organizationId: string,
): Promise<void> {
  const pendiente = action.payload as ParteDiarioEnCola;
  const user = auth.currentUser;
  if (!user) throw new Error("No autenticado para sincronizar el parte.");
  const data = structuredClone(pendiente.data) as Record<string, unknown>;
  const clima = (
    data.clima && typeof data.clima === "object" ? data.clima : {}
  ) as Record<string, unknown>;
  const fotosExistentes = Array.isArray(clima.fotos) ? clima.fotos : [];
  const fotosSubidas = await Promise.all(
    (pendiente.fotosPendientes ?? []).map(async (foto) => {
      const clave = `${action.id}:${foto.id}`;
      const yaSubida = fotosParteSubidas.get(clave);
      if (yaSubida) return yaSubida;
      const { uploadParteDiarioFoto: subirFoto } = await import("@/lib/services/storageService");
      const metadata = await subirFoto(
        organizationId,
        action.projectId,
        pendiente.fecha,
        foto.id,
        foto.file,
      );
      fotosParteSubidas.set(clave, metadata);
      return metadata;
    }),
  );
  data.clima = { ...clima, fotos: [...fotosExistentes, ...fotosSubidas] };
  const token = await user.getIdToken();
  const response = await fetch(
    `/api/proyectos/${encodeURIComponent(action.projectId)}/partes-diarios/${encodeURIComponent(pendiente.fecha)}`,
    {
      method: "PUT",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(data),
    },
  );
  if (!response.ok) {
    const result = (await response.json().catch(() => null)) as {
      error?: string;
    } | null;
    throw new Error(
      `RDO_API_RECHAZO: ${result?.error ?? "La API rechazó la sincronización del RDO."}`,
    );
  }
  for (const foto of pendiente.fotosPendientes ?? []) {
    fotosParteSubidas.delete(`${action.id}:${foto.id}`);
  }
}

// ── API publica ───────────────────────────────────────────────────────────────

export async function addToOfflineQueue(
  action: Omit<QueuedAction, "id" | "timestamp">,
) {
  const id = crypto.randomUUID();
  const queued: QueuedAction = {
    ...action,
    id,
    timestamp: Date.now(),
    retries: 0,
  };
  await localforage.setItem(id, queued);
  solicitarSyncDeFondo();
  return id;
}

/**
 * Pide al service worker un Background Sync («oprapro-outbox»): al volver la
 * señal, el SW avisa a las pestañas abiertas y estas vacían la cola. Donde el
 * navegador no lo soporta (Safari, Firefox) queda el evento «online».
 */
function solicitarSyncDeFondo(): void {
  try {
    if (typeof navigator === "undefined" || !("serviceWorker" in navigator)) return;
    void navigator.serviceWorker.ready
      .then((reg) => {
        const sync = (reg as ServiceWorkerRegistration & {
          sync?: { register: (tag: string) => Promise<void> };
        }).sync;
        return sync?.register("oprapro-outbox");
      })
      .catch(() => {
        /* sin Background Sync: se sincroniza con el evento «online» */
      });
  } catch {
    /* entorno sin service worker */
  }
}

type ResultadoCola = { synced: number; failed: number; abandoned: number };
let colaEnCurso: Promise<ResultadoCola> | null = null;

/**
 * Sincroniza la cola. Un solo proceso a la vez: si ya corre (evento «online»,
 * mensaje del service worker, otra pestaña), se reutiliza el mismo en vez de
 * leer la cola dos veces y enviar dos veces la misma acción. Entre pestañas se
 * usa Web Locks cuando el navegador lo tiene.
 */
export function processOfflineQueue(): Promise<ResultadoCola> {
  if (colaEnCurso) return colaEnCurso;
  const locks =
    typeof navigator !== "undefined"
      ? (navigator as Navigator & { locks?: LockManager }).locks
      : undefined;
  // `locks.request` devuelve la promesa del callback ya desenvuelta; los
  // tipos de lib.dom la declaran anidada, de ahí el paso por `unknown`.
  const correr: Promise<ResultadoCola> = locks
    ? (locks.request("obrapro-outbox", { ifAvailable: true }, (lock) =>
        lock ? procesarCola() : Promise.resolve({ synced: 0, failed: 0, abandoned: 0 }),
      ) as unknown as Promise<ResultadoCola>)
    : procesarCola();
  colaEnCurso = correr.finally(() => {
    colaEnCurso = null;
  });
  return colaEnCurso;
}

async function procesarCola(): Promise<ResultadoCola> {
  const keys = await localforage.keys();
  if (keys.length === 0) return { synced: 0, failed: 0, abandoned: 0 };

  const user = auth.currentUser;
  if (!user) return { synced: 0, failed: 0, abandoned: 0 };

  let organizationId: string;
  try {
    organizationId = await resolveOrgId(user.uid);
  } catch {
    return { synced: 0, failed: 0, abandoned: 0 };
  }

  let synced = 0;
  let failed = 0;
  let abandoned = 0;

  for (const key of keys) {
    const action = await localforage.getItem<QueuedAction>(key);
    if (!action) continue;

    // Abandonar acciones que superaron el límite de reintentos
    if ((action.retries ?? 0) >= MAX_RETRIES) {
      // Mantener en cola para revisión manual — no eliminar silenciosamente
      abandoned++;
      console.warn(
        `[offlineQueue] Acción ${action.id} (${action.type}) superó ${MAX_RETRIES} reintentos.`,
        "Requiere resolución manual.",
      );
      continue;
    }

    try {
      const col = resolveCollection(action.type, action.projectId);

      if (action.type === "avance_partida") {
        await syncAvancePartida(action, organizationId);
      } else if (action.type === "parte_diario") {
        await syncParteDiario(action, organizationId);
      } else {
        // Tipos append-only: idempotentes por el id de la acción
        await crearSiNoExiste(col, action.id, {
          ...(action.payload as object),
          organizationId,
          projectId: action.projectId,
          syncedAt: serverTimestamp(),
          wasOffline: true,
        });
      }

      await localforage.removeItem(key);
      synced++;
    } catch {
      // Incrementar contador de reintentos
      const updated: QueuedAction = {
        ...action,
        retries: (action.retries ?? 0) + 1,
      };
      await localforage.setItem(key, updated);
      failed++;
    }
  }

  return { synced, failed, abandoned };
}

export async function smartSave(
  action: Omit<QueuedAction, "id" | "timestamp">,
): Promise<{ status: "online" | "queued"; success: boolean }> {
  if (typeof navigator !== "undefined" && navigator.onLine) {
    try {
      const user = auth.currentUser;
      if (!user) throw new Error("No autenticado");

      const organizationId = await resolveOrgId(user.uid);

      if (action.type === "avance_partida") {
        // Crear acción temporal con id para reutilizar syncAvancePartida
        const tempAction: QueuedAction = {
          ...action,
          id: crypto.randomUUID(),
          timestamp: Date.now(),
          retries: 0,
          wasOffline: false,
        };
        await syncAvancePartida(tempAction, organizationId);
      } else if (action.type === "parte_diario") {
        const tempAction: QueuedAction = {
          ...action,
          id: crypto.randomUUID(),
          timestamp: Date.now(),
          retries: 0,
        };
        await syncParteDiario(tempAction, organizationId);
      } else {
        const col = resolveCollection(action.type, action.projectId);
        await crearSiNoExiste(col, crypto.randomUUID(), {
          ...(action.payload as object),
          organizationId,
          projectId: action.projectId,
          syncedAt: serverTimestamp(),
          wasOffline: false,
        });
      }

      return { status: "online", success: true };
    } catch (error) {
      if (
        action.type === "parte_diario" &&
        error instanceof Error &&
        error.message.startsWith("RDO_API_RECHAZO:")
      ) {
        throw new Error(error.message.slice("RDO_API_RECHAZO:".length).trim());
      }
      await addToOfflineQueue(action);
      return { status: "queued", success: true };
    }
  } else {
    await addToOfflineQueue(action);
    return { status: "queued", success: true };
  }
}

export async function getQueueLength(): Promise<number> {
  const keys = await localforage.keys();
  return keys.length;
}

/**
 * Purga la cola de mutaciones offline (`localforage` / IndexedDB, store
 * `sync_queue`) al cerrar sesión.
 *
 * Contexto de seguridad (auditoría 06-ago-2026, hallazgo P0-3): `signOut()`
 * en `AuthContext.tsx` nunca vaciaba esta cola. En un dispositivo compartido
 * (tablet de bodega, kiosko QR) el siguiente usuario que iniciaba sesión
 * heredaba en el navegador acciones pendientes de la organización anterior
 * — fuga de datos entre organizaciones vía almacenamiento local persistente.
 *
 * Debe invocarse ANTES de cerrar sesión, mientras `auth.currentUser` todavía
 * existe — `processOfflineQueue()` lo necesita para resolver el
 * `organizationId` de destino.
 *
 * Orden flush-primero, purge-después: si hay conexión, primero se intenta
 * sincronizar lo pendiente y sólo después se purga lo que quede. Un
 * trabajador pudo haber registrado avance de obra real estando offline —
 * descartar esa cola sin intentar sincronizarla primero perdería trabajo de
 * terreno real, un daño peor que el riesgo de fuga que esta función corrige.
 * El intento de sincronización es best-effort: cualquier falla se atrapa y
 * no bloquea el logout; lo que no se logre sincronizar se descarta igual,
 * dejando constancia exacta vía `console.warn` para que no se pierda en
 * silencio sin rastro.
 */
export async function clearOfflineQueue(): Promise<{
  flushed: number;
  discarded: number;
}> {
  const initialLength = await getQueueLength();
  if (initialLength === 0) {
    return { flushed: 0, discarded: 0 };
  }

  let flushed = 0;
  if (typeof navigator !== "undefined" && navigator.onLine) {
    try {
      const { synced } = await processOfflineQueue();
      flushed = synced;
    } catch {
      // Best-effort: la sincronización previa al logout nunca debe bloquearlo.
    }
  }

  const discarded = await getQueueLength();
  if (discarded > 0) {
    console.warn(
      `[offlineQueue] clearOfflineQueue: ${discarded} acción(es) sin sincronizar se descartarán del dispositivo al cerrar sesión.`,
    );
  }

  // Sólo el store "sync_queue" configurado arriba — NO dropInstance(), que
  // borra la base completa y puede quedar bloqueado si hay conexiones
  // IndexedDB abiertas.
  await localforage.clear();

  return { flushed, discarded };
}

/** Retorna acciones que superaron MAX_RETRIES — para mostrar en UI de conflictos */
export async function getAbandonedActions(): Promise<QueuedAction[]> {
  const keys = await localforage.keys();
  const results: QueuedAction[] = [];
  for (const key of keys) {
    const action = await localforage.getItem<QueuedAction>(key);
    if (action && (action.retries ?? 0) >= MAX_RETRIES) {
      results.push(action);
    }
  }
  return results;
}
