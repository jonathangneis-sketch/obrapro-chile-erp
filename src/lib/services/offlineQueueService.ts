import localforage from 'localforage';
import {
  collection,
  addDoc,
  updateDoc,
  runTransaction,
  serverTimestamp,
  doc,
  getDoc,
} from 'firebase/firestore';
import { db } from '@/lib/firebase';
import { getAuth } from 'firebase/auth';

localforage.config({
  name: 'ObraProOfflineDB',
  storeName: 'sync_queue',
  driver: localforage.INDEXEDDB,
});

const MAX_RETRIES = 3;

// ── Tipos de accion ────────────────────────────────────────────────────────────

export type QueuedActionType =
  | 'parte_diario'
  | 'avance_partida'
  | 'material_consumido'
  | 'nc_obra';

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
  nivel: 'critica' | 'mayor' | 'menor';
  partidaId?: string;
  fotoUrls?: string[];
  registradoPor: string;
  fecha: string;
}

// ── Helpers internos ──────────────────────────────────────────────────────────

async function resolveOrgId(uid: string): Promise<string> {
  const userDoc = await getDoc(doc(db, 'users', uid));
  const orgId = userDoc.data()?.organizationId as string | undefined;
  if (!orgId) throw new Error('Sin organizacion - completa el onboarding primero.');
  return orgId;
}

function resolveCollection(type: QueuedActionType, projectId: string) {
  switch (type) {
    case 'parte_diario':
      return collection(db, 'proyectos', projectId, 'partes_diarios');
    case 'avance_partida':
      return collection(db, 'proyectos', projectId, 'avances_partida');
    case 'material_consumido':
      return collection(db, 'proyectos', projectId, 'movimientos_bodega');
    case 'nc_obra':
      return collection(db, 'proyectos', projectId, 'no_conformidades');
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
  organizationId: string
): Promise<void> {
  const p = action.payload as AvancePartidaPayload;
  const col = resolveCollection('avance_partida', action.projectId);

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
    'proyectos',
    action.projectId,
    'partidas',
    p.partidaId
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
        _conflictResolutionStrategy: 'max_progress',
        _conflictAt: new Date().toISOString(),
      });
    } else {
      // ── Sin conflicto: escritura normal ───────────────────────────────────
      tx.update(partidaRef, {
        avanceReal: p.avanceReal,
        _version: (currentVersion) + 1,
        _updatedAt: serverTimestamp(),
      });
    }
  });
}

// ── API publica ──────────────────────────────────────────────────────────