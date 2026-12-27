import { doc, getDoc, setDoc } from "firebase/firestore";
import { db } from "@/lib/firebase";

export interface PreferenciasUsuario {
  idioma: string;
  notificaciones: boolean;
  zonaHoraria: string;
}

export interface PerfilUsuarioDatos {
  preferencias?: Partial<PreferenciasUsuario>;
  cargo?: string;
  biography?: string;
  /** RUT de la persona, con formato 12.345.678-5. Lo exige el cierre del parte diario. */
  rut?: string;
}

export interface GuardarPerfilUsuarioInput {
  preferencias: PreferenciasUsuario;
  cargo: string;
  jobTitle: string;
  biography: string;
  /** Solo se envía cuando hay un RUT válido: nunca se borra uno ya guardado. */
  rut?: string;
}

/**
 * Repositorio del perfil personal del usuario en la colección `usuarios/{uid}`.
 * Encapsula las lecturas y escrituras directas sobre Firestore para la pantalla de perfil.
 */
export class PerfilUsuarioRepository {
  static async obtenerPorUid(uid: string): Promise<PerfilUsuarioDatos | null> {
    const snap = await getDoc(doc(db, "usuarios", uid));
    if (!snap.exists()) return null;

    const data = snap.data();
    const rawPrefs = data.preferencias;
    let preferencias: Partial<PreferenciasUsuario> | undefined;
    if (rawPrefs && typeof rawPrefs === "object" && !Array.isArray(rawPrefs)) {
      const obj = rawPrefs as Record<string, unknown>;
      preferencias = {
        ...(typeof obj.idioma === "string" ? { idioma: obj.idioma } : {}),
        ...(typeof obj.notificaciones === "boolean"
          ? { notificaciones: obj.notificaciones }
          : {}),
        ...(typeof obj.zonaHoraria === "string"
          ? { zonaHoraria: obj.zonaHoraria }
          : {}),
      };
    }

    const cargoRaw = data.cargo || data.jobTitle;
    const cargo = typeof cargoRaw === "string" ? cargoRaw : undefined;
    const biography =
      typeof data.biography === "string" ? data.biography : undefined;
    const rut = typeof data.rut === "string" ? data.rut : undefined;

    return {
      ...(preferencias ? { preferencias } : {}),
      ...(cargo !== undefined ? { cargo } : {}),
      ...(biography !== undefined ? { biography } : {}),
      ...(rut !== undefined ? { rut } : {}),
    };
  }

  static async guardarPerfil(
    uid: string,
    datos: GuardarPerfilUsuarioInput,
  ): Promise<void> {
    await setDoc(doc(db, "usuarios", uid), datos, { merge: true });
  }
}
