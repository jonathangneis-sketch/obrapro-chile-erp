/**
 * Lo que ObraPro guarda en el equipo y cómo se borra al cerrar sesión.
 *
 * ── Por qué (30-dic-2026) ────────────────────────────────────────────────────
 *
 * Firestore guarda en IndexedDB una copia de todo lo que la persona leyó
 * (estados de pago, presupuestos, fichas) para poder mostrarlo sin señal. Al
 * cerrar sesión esa copia quedaba en el navegador: en una tablet de bodega o
 * un computador de faena compartido, la siguiente persona tenía en el disco los
 * datos de la empresa anterior. Las reglas de Firestore no la protegen, porque
 * ya está fuera del servidor.
 *
 * Al cerrar sesión ahora se borra esa copia, junto con las páginas que guardó
 * el service worker. Los archivos de la app (JS/CSS con hash) se conservan:
 * no tienen datos y hacen que el siguiente inicio sea rápido.
 *
 * ── Y sin perder trabajo ─────────────────────────────────────────────────────
 *
 * Borrar la copia también borra las escrituras que no alcanzaron a salir. Por
 * eso, antes de cerrar sesión, `revisarPendientes` mira si queda algo por
 * enviar; si no hay señal, `AuthContext.signOut` avisa y pide confirmar. Con
 * señal se sube primero la cola y, si algo no se pudo enviar, también avisa.
 */

import { toast } from "sonner";
import { getQueueLength, processOfflineQueue } from "@/lib/services/offlineQueueService";
import { leerCambios } from "@/lib/offline/cambiosPendientes";

/** Con señal, cuánto se espera a que Firestore envíe lo pendiente al salir. */
const ESPERA_ENVIO_MS = 5000;

function enLinea(): boolean {
  return typeof navigator === "undefined" ? true : navigator.onLine !== false;
}

async function conTope<T>(promesa: Promise<T>, ms: number): Promise<T | "tope"> {
  let plazo: ReturnType<typeof setTimeout> | undefined;
  const tope = new Promise<"tope">((r) => {
    plazo = setTimeout(() => r("tope"), ms);
  });
  try {
    return await Promise.race([promesa, tope]);
  } finally {
    clearTimeout(plazo);
  }
}

export interface Pendientes {
  /** Registros en la cola propia (parte diario, avance, materiales, NC). */
  enCola: number;
  /** Escrituras de Firestore hechas en esta pestaña sin confirmar. */
  porEnviar: number;
  sinSenal: boolean;
}

export async function revisarPendientes(): Promise<Pendientes> {
  let enCola = 0;
  try {
    enCola = await getQueueLength();
  } catch {
    enCola = 0;
  }
  return { enCola, porEnviar: leerCambios().porEnviar, sinSenal: !enLinea() };
}

export function totalPendientes(p: Pendientes): number {
  return p.enCola + p.porEnviar;
}

/**
 * Borra la copia local de Firestore y las páginas guardadas.
 *
 * Deja la instancia de Firestore terminada: después hay que recargar la página
 * (lo hace `signOut`). Nunca lanza: si algo falla (otra pestaña abierta con la
 * misma base, modo privado), se registra y el cierre de sesión sigue.
 *
 * @returns true si no queda copia de Firestore en el equipo.
 */
export async function borrarDatosDelEquipo(): Promise<boolean> {
  try {
    const m = await import("@/lib/pwa/registrarServiceWorker");
    await m.limpiarPaginasGuardadas();
  } catch {
    /* sin service worker: nada que borrar */
  }

  try {
    const [{ db, isFirebaseReady }, fs] = await Promise.all([
      import("@/lib/firebase"),
      import("firebase/firestore"),
    ]);
    if (!isFirebaseReady || !db) return true; // sin Firebase no hay copia
    // Con señal se da un momento para que salga lo último que quedó en cola.
    if (enLinea()) {
      await conTope(fs.waitForPendingWrites(db).catch(() => undefined), ESPERA_ENVIO_MS);
    }
    await fs.terminate(db);
    await fs.clearIndexedDbPersistence(db);
    return true;
  } catch (error) {
    // `failed-precondition`: otra pestaña de ObraPro sigue abierta con la base
    // y el navegador no deja borrarla. Queda hasta el próximo cierre de sesión
    // con una sola pestaña; `signOut` lo avisa para que se cierren las demás.
    console.warn("[datosDelEquipo] No se pudo borrar la copia local de Firestore:", error);
    return false;
  }
}

/**
 * Paso 1 del cierre de sesión. Si quedan cambios que se perderían (sin señal,
 * o con señal pero sin poder enviarlos), avisa y ofrece «Cerrar igual».
 * Devuelve true si avisó: entonces el cierre se detiene hasta que la persona
 * confirme.
 */
export async function avisarPendientesSinSenal(cerrarIgual: () => void): Promise<boolean> {
  try {
    let pendientes = await revisarPendientes();
    if (!pendientes.sinSenal) {
      if (pendientes.enCola === 0) return false;
      await conTope(processOfflineQueue().catch(() => undefined), ESPERA_ENVIO_MS);
      pendientes = await revisarPendientes();
    }
    // Con señal, lo de Firestore sale solo: solo cuenta lo que quedó en la cola.
    const n = pendientes.sinSenal ? totalPendientes(pendientes) : pendientes.enCola;
    if (n === 0) return false;
    const mensaje = pendientes.sinSenal
      ? n === 1
        ? "Hay 1 cambio que aún no sale de este equipo. Si cierras sesión sin señal, se pierde."
        : `Hay ${n} cambios que aún no salen de este equipo. Si cierras sesión sin señal, se pierden.`
      : n === 1
        ? "Hay 1 cambio que no se pudo enviar. Si cierras sesión, se pierde."
        : `Hay ${n} cambios que no se pudieron enviar. Si cierras sesión, se pierden.`;
    toast.warning(mensaje, { duration: 15000, action: { label: "Cerrar igual", onClick: cerrarIgual } });
    return true;
  } catch {
    return false; // si no se puede revisar, se cierra sesión como siempre
  }
}

/**
 * Paso final del cierre de sesión (después de `signOut` de Firebase): borra la
 * copia local y recarga la misma dirección. Firestore queda terminado, así que
 * la app tiene que partir de nuevo; el panel lleva al inicio por sí solo y
 * páginas como /unirse conservan su enlace de invitación.
 */
export async function borrarDatosYRecargar(): Promise<void> {
  const borrado = await borrarDatosDelEquipo();
  if (!borrado) {
    toast.info("Cierra las otras pestañas de ObraPro para borrar los datos guardados en este equipo.");
  }
  // Si hubo aviso, se deja leer antes de recargar.
  window.setTimeout(() => window.location.reload(), borrado ? 0 : 3500);
}
