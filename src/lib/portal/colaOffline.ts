/**
 * src/lib/portal/colaOffline.ts
 *
 * Cola de almacenamiento local para marcajes de asistencia sin conexión en obra.
 * Diseñado para faenas sin cobertura satelital/celular.
 *
 * Arquitectura:
 * - Almacenamiento prioritario en IndexedDB (soporta fotos comprimidas sin límite de 5MB).
 * - Fallback automático y transparente a localStorage si IndexedDB no está disponible.
 * - Fallback en memoria si ambos fallan (SSR o restricciones extremas de sandbox).
 * - Estricto orden FIFO por timestamp de captura.
 * - Idempotencia mediante IDs únicos por marca.
 */

import type { TipoMarca } from "@/components/portal/asistencia/marcas";

export interface UbicacionOffline {
  lat: number;
  lng: number;
  precision: number;
}

export interface MarcaOffline {
  id: string;
  trabajadorId?: string | null;
  tipo: TipoMarca;
  timestampOfflineMs: number;
  geolocalizacion: UbicacionOffline | null;
  fotoComprobacion?: string | null;
  creadoEn: number;
  intentos: number;
  ultimoError?: string | null;
  /**
   * Presente cuando el servidor rechazó la marca de forma definitiva: ya no se
   * reintenta y se le muestra al trabajador como «no registrada» hasta que la
   * descarte.
   */
  rechazo?: { motivo: string; en: number } | null;
}

const STORAGE_KEY_LS = "obrapro:portal:asistencia_offline_queue";
const DB_NAME = "ObraProPortalDB";
const STORE_NAME = "marcajes_offline";
const DB_VERSION = 1;

// Memoria volátil para SSR o entornos sin Web Storage
let memoriaFallback: MarcaOffline[] = [];

function generarId(): string {
  if (
    typeof crypto !== "undefined" &&
    typeof crypto.randomUUID === "function"
  ) {
    return crypto.randomUUID();
  }
  return `off_${Date.now()}_${Math.random().toString(36).substring(2, 9)}`;
}

// ── Adaptador IndexedDB ────────────────────────────────────────────────────────

function abrirDB(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof window === "undefined" || !window.indexedDB) {
      reject(new Error("IndexedDB no disponible"));
      return;
    }
    const request = window.indexedDB.open(DB_NAME, DB_VERSION);

    request.onupgradeneeded = (event) => {
      const db = (event.target as IDBOpenDBRequest).result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        const store = db.createObjectStore(STORE_NAME, { keyPath: "id" });
        store.createIndex("timestampOfflineMs", "timestampOfflineMs", {
          unique: false,
        });
        store.createIndex("trabajadorId", "trabajadorId", { unique: false });
      }
    };

    request.onsuccess = () => resolve(request.result);
    request.onerror = () =>
      reject(request.error || new Error("Error abriendo IndexedDB"));
  });
}

async function guardarEnIDB(item: MarcaOffline): Promise<void> {
  const db = await abrirDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, "readwrite");
    const store = tx.objectStore(STORE_NAME);
    const req = store.put(item);
    req.onsuccess = () => resolve();
    req.onerror = () => reject(req.error);
  });
}

async function leerTodosDeIDB(): Promise<MarcaOffline[]> {
  const db = await abrirDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, "readonly");
    const store = tx.objectStore(STORE_NAME);
    const req = store.getAll();
    req.onsuccess = () => {
      const resultados = (req.result as MarcaOffline[]) || [];
      // Orden cronológico FIFO
      resultados.sort((a, b) => a.timestampOfflineMs - b.timestampOfflineMs);
      resolve(resultados);
    };
    req.onerror = () => reject(req.error);
  });
}

async function eliminarDeIDB(id: string): Promise<void> {
  const db = await abrirDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, "readwrite");
    const store = tx.objectStore(STORE_NAME);
    const req = store.delete(id);
    req.onsuccess = () => resolve();
    req.onerror = () => reject(req.error);
  });
}

async function limpiarIDB(): Promise<void> {
  const db = await abrirDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, "readwrite");
    const store = tx.objectStore(STORE_NAME);
    const req = store.clear();
    req.onsuccess = () => resolve();
    req.onerror = () => reject(req.error);
  });
}

// ── Adaptador LocalStorage Fallback ─────────────────────────────────────────────

function leerDeLS(): MarcaOffline[] {
  if (typeof window === "undefined" || !window.localStorage) {
    return [...memoriaFallback].sort(
      (a, b) => (a.timestampOfflineMs || 0) - (b.timestampOfflineMs || 0),
    );
  }
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY_LS);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    parsed.sort(
      (a, b) => (a.timestampOfflineMs || 0) - (b.timestampOfflineMs || 0),
    );
    return parsed;
  } catch {
    return [...memoriaFallback].sort(
      (a, b) => (a.timestampOfflineMs || 0) - (b.timestampOfflineMs || 0),
    );
  }
}

function guardarEnLS(items: MarcaOffline[]): void {
  memoriaFallback = items;
  if (typeof window === "undefined" || !window.localStorage) return;
  try {
    window.localStorage.setItem(STORAGE_KEY_LS, JSON.stringify(items));
  } catch {
    /* Si localStorage está lleno o bloqueado, la memoria fallback persiste durante la sesión */
  }
}

// ── API Pública Unificada ──────────────────────────────────────────────────────

/**
 * Guarda un marcaje capturado en terreno sin cobertura.
 */
export async function guardarMarcaOffline(
  datos: Omit<MarcaOffline, "id" | "creadoEn" | "intentos">,
): Promise<MarcaOffline> {
  const item: MarcaOffline = {
    ...datos,
    id: generarId(),
    creadoEn: Date.now(),
    intentos: 0,
  };

  try {
    await guardarEnIDB(item);
    return item;
  } catch {
    // Fallback a localStorage
    const actuales = leerDeLS();
    actuales.push(item);
    guardarEnLS(actuales);
    return item;
  }
}

/** Todo lo guardado (pendientes y rechazadas), en orden cronológico (FIFO). */
async function leerTodas(): Promise<MarcaOffline[]> {
  let todas: MarcaOffline[] = [];
  try {
    todas = await leerTodosDeIDB();
  } catch {
    todas = leerDeLS();
  }

  todas.sort(
    (a, b) => (a.timestampOfflineMs || 0) - (b.timestampOfflineMs || 0),
  );
  return todas;
}

const delTrabajador = (marcas: MarcaOffline[], trabajadorId?: string | null) =>
  trabajadorId
    ? marcas.filter(
        (m) => !m.trabajadorId || m.trabajadorId === trabajadorId,
      )
    : marcas;

/**
 * Devuelve las marcas en cola pendientes de sincronizar en orden cronológico (FIFO).
 * Opcionalmente filtrado por el trabajador autenticado. No incluye las que el
 * servidor rechazó (ver `obtenerMarcasRechazadas`).
 */
export async function obtenerMarcasOffline(
  trabajadorId?: string | null,
): Promise<MarcaOffline[]> {
  return delTrabajador(await leerTodas(), trabajadorId).filter((m) => !m.rechazo);
}

/** Marcas que el servidor no registró y que el trabajador aún no descarta. */
export async function obtenerMarcasRechazadas(
  trabajadorId?: string | null,
): Promise<MarcaOffline[]> {
  return delTrabajador(await leerTodas(), trabajadorId).filter((m) => m.rechazo);
}

async function actualizarMarca(
  id: string,
  cambiar: (marca: MarcaOffline) => void,
): Promise<void> {
  const items = await leerTodas();
  const item = items.find((m) => m.id === id);
  if (!item) return;
  cambiar(item);

  try {
    await guardarEnIDB(item);
  } catch {
    guardarEnLS(items);
  }
}

/** Saca la marca de la cola de envío y la conserva como «no registrada». */
export async function marcarRechazoOffline(
  id: string,
  motivo: string,
): Promise<void> {
  await actualizarMarca(id, (m) => {
    m.rechazo = { motivo, en: Date.now() };
  });
}

/**
 * Elimina una marca de la cola una vez confirmada su sincronización por el servidor.
 */
export async function eliminarMarcaOffline(id: string): Promise<void> {
  try {
    await eliminarDeIDB(id);
  } catch {
    const filtradas = leerDeLS().filter((m) => m.id !== id);
    guardarEnLS(filtradas);
  }
}

/**
 * Registra un intento fallido de sincronización y su causa.
 */
export async function registrarFalloSincronizacion(
  id: string,
  errorMensaje?: string,
): Promise<void> {
  await actualizarMarca(id, (m) => {
    m.intentos += 1;
    m.ultimoError = errorMensaje || "Error de conexión con el servidor";
  });
}

/**
 * Cantidad de marcajes pendientes en la cola local.
 */
export async function contarPendientesOffline(
  trabajadorId?: string | null,
): Promise<number> {
  const marcas = await obtenerMarcasOffline(trabajadorId);
  return marcas.length;
}

/**
 * Vacía la cola local (usado en tests o cierre definitivo de sesión).
 */
export async function limpiarColaOffline(): Promise<void> {
  memoriaFallback = [];
  try {
    await limpiarIDB();
  } catch {
    // ok
  }
  if (typeof window !== "undefined" && window.localStorage) {
    try {
      window.localStorage.removeItem(STORAGE_KEY_LS);
    } catch {
      // ok
    }
  }
}

/**
 * ¿El servidor rechazó la marca de forma DEFINITIVA (no se reintenta)?
 *
 * Solo los rechazos de negocio lo son (400 tipo inválido, 409 duplicada, 422 sin
 * obra asignada…). Estos 4xx son TRANSITORIOS y la marca debe quedarse en la cola
 * para reintentarse: 401 (sesión vencida al volver la conexión), 403 (p. ej.
 * cambio de clave pendiente), 408 (tiempo agotado), 425 y 429 (demasiadas
 * solicitudes). Antes todo 4xx se borraba y la asistencia del trabajador se
 * perdía sin aviso.
 */
export function esRechazoDefinitivoDeMarca(status: number): boolean {
  if (status < 400 || status >= 500) return false;
  return ![401, 403, 408, 425, 429].includes(status);
}
