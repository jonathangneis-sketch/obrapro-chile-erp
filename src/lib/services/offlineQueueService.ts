import localforage from "localforage";
import {
  collection,
  addDoc,
  runTransaction,
  serverTimestamp,
  doc,
  getDoc,
} from "firebase/firestore";
import { db } from "@/lib/firebase";
import { auth } from "@/lib/firebase";
import { uploadParteDiarioFoto } from "@/lib/services/storageService";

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
 * Sincroniza un avance de partida con OCC (Optimistic Concurrency Control).
 *
 * Estrategia de conflicto: si otro worker ya escribió una versión más reciente,
 * se toma el máximo de avanceReal (el trabajo en construcción sólo avanza).
 * Se registra un flag `_conflictResolved: true` para auditoría.
 *
 * La colección `avances_partida` siempre recibe un addDoc (historial inmutable).
 * Sólo el campo `avanceReal` del documento partida se actualiza con transacción.
 */
async function syncAvancePartida(
  action: QueuedAction,
  organizationId: string,
): Promise<void> {
  const p = action.payload as AvancePartidaPayload;
  const col = resolveCollection("avance_partida", action.projectId);

  // 1. Registro de historial — siempre addDoc, sin conflicto posible
  await addDoc(col, {
    ...(action.payload as object),
    organizationId,
    projectId: action.projectId,
    syncedAt: serverTimestamp(),
    wasOffline: true,
  });

  // 2. Actualización del campo avanceReal en la partida con OCC
  const partidaRef = doc(
    db,
    "proyectos",
    action.projectId,
    "partidas",
    p.partidaId,
  );

  await runTransaction(db, async (tx) => {
    const snap = await tx.get(partidaRef);
    if (!snap.exists()) return; // partida eliminada concurrentemente, ignorar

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
    (pendiente.fotosPendientes ?? []).map((foto) =>
      uploadParteDiarioFoto(
        organizationId,
        action.projectId,
        pendiente.fecha,
        foto.id,
        foto.file,
      ).then((metadata) => metadata),
    ),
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
  return id;
}

export async function processOfflineQueue() {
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
        // Tipos append-only: no hay conflicto posible
        await addDoc(col, {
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
        await addDoc(col, {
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
