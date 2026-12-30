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
   * Guarda el acceso con un id determinístico. Las renovaciones del token
   * (cada hora) vuelven a pasar por `/api/auth/session` con el mismo
   * `auth_time`: con este id cuentan como el mismo acceso y no llenan el
   * historial. Devuelve `false` si ya estaba guardado.
   */
  async registrarUnaVez(id: string, acceso: AccesoPanel): Promise<boolean> {
    try {
      await adminDb().collection(COLECCION).doc(id).create(acceso);
      return true;
    } catch (err) {
      const e = err as { code?: unknown; message?: unknown };
      if (e?.code === 6 || /already exists/i.test(String(e?.message ?? ""))) return false;
      throw err;
    }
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
        dispositivo: comoStringONull(data.dispositivo),
        ubicacion: comoStringONull(data.ubicacion),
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
