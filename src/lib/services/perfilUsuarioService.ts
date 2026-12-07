import {
  PerfilUsuarioRepository,
  type GuardarPerfilUsuarioInput,
  type PerfilUsuarioDatos,
  type PreferenciasUsuario,
} from "@/lib/repositories/PerfilUsuarioRepository";

export type {
  GuardarPerfilUsuarioInput,
  PerfilUsuarioDatos,
  PreferenciasUsuario,
};

/**
 * Servicio stateless de perfil de usuario para desacoplar la UI de Firestore.
 */
export const perfilUsuarioService = {
  async obtenerPerfil(uid: string): Promise<PerfilUsuarioDatos | null> {
    return PerfilUsuarioRepository.obtenerPorUid(uid);
  },

  async guardarPerfil(
    uid: string,
    datos: GuardarPerfilUsuarioInput,
  ): Promise<void> {
    await PerfilUsuarioRepository.guardarPerfil(uid, datos);
  },
};
