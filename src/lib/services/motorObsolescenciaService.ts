import { doc, getDoc, serverTimestamp, setDoc } from "firebase/firestore";
import { auth, db, isFirebaseReady } from "@/lib/firebase";
import type { HerramientaId } from "@/lib/services/estadoHerramientaService";

const ALERTA_LEGACY_028 = "resultados-previos-a-0-28-0";

function referenciaAviso(proyectoId: string, herramienta: HerramientaId) {
  return doc(
    db,
    "proyectos",
    proyectoId,
    "herramientas",
    herramienta,
    "alertas_motor",
    ALERTA_LEGACY_028,
  );
}

export const motorObsolescenciaService = {
  async avisoDescartado(
    proyectoId: string,
    herramienta: HerramientaId,
  ): Promise<boolean> {
    if (!isFirebaseReady) return false;
    const snapshot = await getDoc(referenciaAviso(proyectoId, herramienta));
    return snapshot.exists() && snapshot.data().descartado === true;
  },

  async descartarAviso(
    proyectoId: string,
    herramienta: HerramientaId,
  ): Promise<void> {
    if (!isFirebaseReady)
      throw new Error("Firebase no está disponible para registrar el aviso.");
    const usuarioId = auth?.currentUser?.uid;
    if (!usuarioId)
      throw new Error("La sesión actual no tiene un usuario autenticado.");
    await setDoc(
      referenciaAviso(proyectoId, herramienta),
      {
        tipo: ALERTA_LEGACY_028,
        herramienta,
        descartado: true,
        descartadoPor: usuarioId,
        descartadoEn: new Date().toISOString(),
        _ts: serverTimestamp(),
      },
      { merge: true },
    );
  },
};
