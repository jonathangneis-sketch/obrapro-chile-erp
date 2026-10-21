/**
 * Accesos al panel de empresas — persistencia (Parte C, punto 8).
 *
 * Regla dura del proyecto: Firestore solo se toca desde repositorios. La
 * colección es raíz (`accesos_panel`) y solo la escribe el Admin SDK; las
 * `firestore.rules` la niegan al cliente a propósito, porque un acceso ocurre
 * antes de que exista una organización en el token.
 */
import { adminDb } from "@/lib/firebaseAdmin";
import type { AccesoPanel } from "@/lib/auth/registroAccesos";

const COLECCION = "accesos_panel";

function comoString(valor: unknown, porDefecto = ""): string {
  return typeof valor === "string" ? valor : porDefecto;
}

function comoStringONull(valor: unknown): string | null {
  return typeof valor === "string" ? valor : null;
}

export class AccesoPanelRepository {
  /** Guarda una entrada de acceso. */
  async registrar(acceso: AccesoPanel): Promise<void> {
    await adminDb().collection(COLECCION).add(acceso);
  }

  /**
   * Últimos accesos de un usuario, del más reciente al más antiguo.
   *
   * Filtra por `uid` en la consulta (no en memoria): el uid sale del token
   * verificado, así que nadie puede pedir los accesos de otro.
   */
  async listarPorUsuario(uid: string, limite = 20): Promise<AccesoPanel[]> {
    const snap = await adminDb()
      .collection(COLECCION)
      .where("uid", "==", uid)
      .orderBy("fecha", "desc")
      .limit(limite)
      .get();

    return snap.docs.map((d) => {
      const data = d.data();
      return {
        uid: comoString(data.uid),
        email: comoStringONull(data.email),
        ip: comoStringONull(data.ip),
        userAgent: comoStringONull(data.userAgent),
        huellaDispositivo: comoString(data.huellaDispositivo),
        dispositivoConocido: data.dispositivoConocido === true,
        proveedor: comoStringONull(data.proveedor),
        fecha: comoString(data.fecha),
      };
    });
  }

  /**
   * Huellas de dispositivo ya vistas por este usuario, para decidir si un
   * acceso nuevo viene de un equipo conocido.
   */
  async huellasPrevias(uid: string, limite = 50): Promise<string[]> {
    const snap = await adminDb()
      .collection(COLECCION)
      .where("uid", "==", uid)
      .orderBy("fecha", "desc")
      .limit(limite)
      .get();

    const huellas = new Set<string>();
    for (const d of snap.docs) {
      const h = d.data().huellaDispositivo;
      if (typeof h === "string" && h) huellas.add(h);
    }
    return [...huellas];
  }
}

export const accesoPanelRepository = new AccesoPanelRepository();
