/**
 * Recorrido de introducción: dónde se guarda que el usuario ya lo vio.
 *
 * Hogar canónico: `usuarios/{uid}.preferences.recorridoIntro` (mismo
 * documento y mismo campo `preferences` que el tema, ver
 * `src/lib/theme/persistTheme.ts`). Copia en localStorage para decidir al
 * instante, sin esperar la red.
 *
 * Nada de esto es crítico: si Firestore o el almacenamiento fallan, lo peor que
 * pasa es que el recorrido se ofrezca otra vez. Por eso todo error se traga
 * con un aviso en consola, nunca se propaga a la pantalla.
 */

import { doc, getDoc, setDoc } from "firebase/firestore";
import { db, isFirebaseReady } from "@/lib/firebase";
import {
  estadoMasReciente,
  normalizarEstado,
  type EstadoRecorrido,
} from "./logica";

export interface PuertosRecorrido {
  leerRemoto: (uid: string) => Promise<unknown>;
  escribirRemoto: (uid: string, estado: EstadoRecorrido) => Promise<void>;
  almacenamiento: Pick<Storage, "getItem" | "setItem"> | null;
}

export const claveLocalRecorrido = (uid: string) =>
  `obrapro_recorrido_intro_${uid}`;

export function crearRecorridoService(puertos: PuertosRecorrido) {
  function leerLocal(uid: string): EstadoRecorrido | null {
    try {
      const raw = puertos.almacenamiento?.getItem(claveLocalRecorrido(uid));
      return raw ? normalizarEstado(JSON.parse(raw)) : null;
    } catch {
      return null;
    }
  }

  function escribirLocal(uid: string, estado: EstadoRecorrido): void {
    try {
      puertos.almacenamiento?.setItem(
        claveLocalRecorrido(uid),
        JSON.stringify(estado),
      );
    } catch {
      // Navegación privada o cuota llena: se sigue con el remoto.
    }
  }

  return {
    /** Estado más reciente entre la copia local y Firestore. */
    async cargar(uid: string): Promise<EstadoRecorrido | null> {
      const local = leerLocal(uid);
      let remoto: EstadoRecorrido | null = null;
      try {
        remoto = normalizarEstado(await puertos.leerRemoto(uid));
      } catch (err) {
        console.warn("[Recorrido] No se pudo leer el estado remoto:", err);
      }
      const estado = estadoMasReciente(local, remoto);
      if (estado && estado !== local) escribirLocal(uid, estado);
      return estado;
    },

    async guardar(uid: string, estado: EstadoRecorrido): Promise<void> {
      escribirLocal(uid, estado);
      try {
        await puertos.escribirRemoto(uid, estado);
      } catch (err) {
        console.warn("[Recorrido] No se pudo guardar el estado remoto:", err);
      }
    },
  };
}

export type RecorridoService = ReturnType<typeof crearRecorridoService>;

/** Implementación de producción (Firestore + localStorage del navegador). */
export const recorridoService: RecorridoService = crearRecorridoService({
  async leerRemoto(uid) {
    if (!isFirebaseReady) return null;
    const snap = await getDoc(doc(db, "usuarios", uid));
    return snap.exists()
      ? (snap.data()?.preferences?.recorridoIntro ?? null)
      : null;
  },
  async escribirRemoto(uid, estado) {
    if (!isFirebaseReady) return;
    await setDoc(
      doc(db, "usuarios", uid),
      { preferences: { recorridoIntro: estado } },
      { merge: true },
    );
  },
  almacenamiento: (() => {
    try {
      return typeof window !== "undefined" ? window.localStorage : null;
    } catch {
      return null;
    }
  })(),
});
