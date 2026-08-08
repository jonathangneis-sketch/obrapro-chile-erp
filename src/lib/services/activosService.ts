import { db } from "@/lib/firebase";
import { doc, addDoc, collection, updateDoc, increment } from "firebase/firestore";

/**
 * Servicio ligero para conectar Activos (maquinaria) con el Presupuesto Maestro.
 * - Registra un uso de equipo en `proyectos/{proyectoId}/activos_usos/{usoId}`
 * - Incrementa `costoIncurridoEquipos` y `costoIncurridoTotal` en la partida
 */
export const activosService = {
  /**
   * Registra el uso de una máquina en una partida del proyecto y actualiza costos.
   * @param proyectoId Id del proyecto
   * @param partidaId Id de la partida en `presupuesto_partidas`
   * @param maquinariaId Id de la máquina en `activos_maquinaria`
   * @param horas Número de horas operadas
   * @param precioHora Precio por hora (CLP)
   * @param quien Responsable / anotación breve
   */
  async recordUsoEquipo(
    proyectoId: string,
    partidaId: string,
    maquinariaId: string,
    horas: number,
    precioHora: number,
    quien?: string,
  ) {
    const monto = Math.round(horas * precioHora);

    // 1) crear documento de uso para trazabilidad
    await addDoc(collection(db, `proyectos/${proyectoId}/activos_usos`), {
      partidaId,
      maquinariaId,
      horas,
      precioHora,
      monto,
      quien: quien ?? null,
      creadoEn: new Date().toISOString(),
    });

    // 2) incrementar costos en la partida (costoIncurridoEquipos + costoIncurridoTotal)
    const partidaRef = doc(db, `proyectos/${proyectoId}/presupuesto_partidas`, partidaId);
    await updateDoc(partidaRef, {
      costoIncurridoEquipos: increment(monto),
      costoIncurridoTotal: increment(monto),
    });
  },
};

export default activosService;
