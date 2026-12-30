/**
 * Seguridad de la cuenta — persistencia de equipos conocidos y avisos de inicio
 * de sesión (dic-2026). Solo Admin SDK: las tres colecciones quedan cerradas al
 * navegador por la regla final de `firestore.rules` (`/{document=**}` → false),
 * así que no hace falta desplegar reglas nuevas.
 *
 *  - `dispositivos_panel/{uid}_{dispositivoId}`: un navegador en el que el
 *    usuario ya inició sesión. El id del navegador viaja en la cookie
 *    HttpOnly `op_dispositivo`. Se crea con `create()`: si dos pestañas inician
 *    sesión a la vez, solo una gana y solo se avisa una vez.
 *  - `avisos_inicio_sesion/{avisoId}`: un correo «¿Fuiste tú?» enviado. El id
 *    sale del uid y del `auth_time` del token, así que un mismo inicio de sesión
 *    (con sus renovaciones de token cada hora) produce un único aviso.
 *  - `accesos_panel` se sigue escribiendo en `AccesoPanelRepository`.
 */
import { adminDb } from "@/lib/firebaseAdmin";

const DISPOSITIVOS = "dispositivos_panel";
const AVISOS = "avisos_inicio_sesion";

export interface DispositivoPanel {
  uid: string;
  dispositivoId: string;
  familia: string;
  descripcion: string;
  primeraVez: string;
  ultimaVez: string;
}

export type EstadoAviso = "enviado" | "protegiendo" | "protegido";

export interface AvisoInicioSesion {
  uid: string;
  email: string | null;
  organizationId: string | null;
  dispositivo: string;
  ubicacion: string | null;
  creadoEl: string;
  estado: EstadoAviso;
  protegidoEl?: string | null;
  protegiendoDesde?: string | null;
  adminAvisadoEl?: string | null;
}

export type ResultadoReserva = "reservado" | "ya_protegido" | "en_curso";

/** Una reserva «protegiendo» más vieja que esto se considera abandonada (la función murió). */
const RESERVA_VENCE_MS = 10 * 60_000;

/** Código gRPC de «ya existe» (lo que lanza `create()` sobre un id usado). */
function esYaExiste(err: unknown): boolean {
  const e = err as { code?: unknown; message?: unknown };
  return e?.code === 6 || e?.code === "already-exists" || /already exists/i.test(String(e?.message ?? ""));
}

const texto = (v: unknown, def = ""): string => (typeof v === "string" ? v : def);
const textoONull = (v: unknown): string | null => (typeof v === "string" ? v : null);

export class SeguridadCuentaRepository {
  /** ¿Este navegador ya está registrado para el usuario? Lectura directa por id. */
  async existeDispositivo(uid: string, dispositivoId: string): Promise<boolean> {
    const doc = await adminDb().collection(DISPOSITIVOS).doc(`${uid}_${dispositivoId}`).get();
    return doc.exists;
  }

  /** ¿El usuario tiene al menos un navegador registrado? */
  async tieneDispositivos(uid: string): Promise<boolean> {
    const snap = await adminDb().collection(DISPOSITIVOS).where("uid", "==", uid).limit(1).get();
    return !snap.empty;
  }

  async dispositivosDe(uid: string, limite = 100): Promise<DispositivoPanel[]> {
    const snap = await adminDb().collection(DISPOSITIVOS).where("uid", "==", uid).limit(limite).get();
    return snap.docs.map((d) => {
      const x = d.data();
      return {
        uid: texto(x.uid),
        dispositivoId: texto(x.dispositivoId),
        familia: texto(x.familia),
        descripcion: texto(x.descripcion),
        primeraVez: texto(x.primeraVez),
        ultimaVez: texto(x.ultimaVez),
      };
    });
  }

  /** `true` si lo creó; `false` si ya existía (otra pestaña ganó). */
  async crearDispositivo(d: DispositivoPanel): Promise<boolean> {
    try {
      await adminDb().collection(DISPOSITIVOS).doc(`${d.uid}_${d.dispositivoId}`).create(d);
      return true;
    } catch (err) {
      if (esYaExiste(err)) return false;
      throw err;
    }
  }

  async tocarDispositivo(uid: string, dispositivoId: string, fecha: string): Promise<void> {
    await adminDb().collection(DISPOSITIVOS).doc(`${uid}_${dispositivoId}`).set({ ultimaVez: fecha }, { merge: true });
  }

  /** `true` si lo creó (hay que mandar el correo); `false` si ya existía. */
  async crearAviso(id: string, aviso: AvisoInicioSesion): Promise<boolean> {
    try {
      await adminDb().collection(AVISOS).doc(id).create(aviso);
      return true;
    } catch (err) {
      if (esYaExiste(err)) return false;
      throw err;
    }
  }

  async obtenerAviso(id: string): Promise<AvisoInicioSesion | null> {
    const doc = await adminDb().collection(AVISOS).doc(id).get();
    if (!doc.exists) return null;
    const x = doc.data() ?? {};
    return {
      uid: texto(x.uid),
      email: textoONull(x.email),
      organizationId: textoONull(x.organizationId),
      dispositivo: texto(x.dispositivo),
      ubicacion: textoONull(x.ubicacion),
      creadoEl: texto(x.creadoEl),
      estado: x.estado === "protegido" ? "protegido" : x.estado === "protegiendo" ? "protegiendo" : "enviado",
      protegidoEl: textoONull(x.protegidoEl),
      protegiendoDesde: textoONull(x.protegiendoDesde),
      adminAvisadoEl: textoONull(x.adminAvisadoEl),
    };
  }

  /**
   * Reserva el aviso ANTES de tocar la cuenta (transacción). Así un enlace
   * reenviado o un doble clic no vuelven a cerrar sesiones ni a reemplazar la
   * contraseña que la persona ya eligió. Si la protección falla, se libera.
   */
  async reservarProteccion(id: string, ahora: Date): Promise<ResultadoReserva> {
    const ref = adminDb().collection(AVISOS).doc(id);
    return adminDb().runTransaction(async (tx) => {
      const doc = await tx.get(ref);
      const x = doc.data() ?? {};
      if (!doc.exists || x.estado === "protegido") return "ya_protegido";
      if (x.estado === "protegiendo" && typeof x.protegiendoDesde === "string") {
        const desde = Date.parse(x.protegiendoDesde);
        if (Number.isFinite(desde) && ahora.getTime() - desde < RESERVA_VENCE_MS) return "en_curso";
      }
      tx.update(ref, { estado: "protegiendo", protegiendoDesde: ahora.toISOString() });
      return "reservado";
    });
  }

  async confirmarProteccion(id: string, fecha: string): Promise<void> {
    await adminDb().collection(AVISOS).doc(id).update({ estado: "protegido", protegidoEl: fecha });
  }

  async liberarProteccion(id: string): Promise<void> {
    await adminDb().collection(AVISOS).doc(id).update({ estado: "enviado", protegiendoDesde: null });
  }

  /** Marca que ya se avisó al administrador. Devuelve `true` si esta llamada lo marcó. */
  async marcarAdminAvisado(id: string, fecha: string): Promise<boolean> {
    const ref = adminDb().collection(AVISOS).doc(id);
    return adminDb().runTransaction(async (tx) => {
      const doc = await tx.get(ref);
      if (!doc.exists || typeof doc.data()?.adminAvisadoEl === "string") return false;
      tx.update(ref, { adminAvisadoEl: fecha });
      return true;
    });
  }

  /** Nombre visible y miembros de la organización (para el correo y el aviso al administrador). */
  async organizacion(orgId: string): Promise<{ nombre: string | null; members: unknown } | null> {
    if (!orgId) return null;
    const doc = await adminDb().collection("organizaciones").doc(orgId).get();
    if (!doc.exists) return null;
    const x = doc.data() ?? {};
    const nombre = textoONull(x.razonSocial)?.trim() || textoONull(x.nombre)?.trim() || null;
    return { nombre, members: x.members };
  }
}

export const seguridadCuentaRepository = new SeguridadCuentaRepository();
