import { db } from "@/lib/firebase";
import {
  collection,
  doc,
  writeBatch,
  increment,
  serverTimestamp,
} from "firebase/firestore";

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
   * @param options Opciones de auditoría.
   */
  async recordUsoEquipo(
    proyectoId: string,
    partidaId: string,
    maquinariaId: string,
    horas: number,
    precioHora: number,
    quien?: string,
    options?: {
      imputado?: boolean;
      errorMessage?: string | null;
    },
  ) {
    const monto = Math.round(horas * precioHora);
    const imputado = options?.imputado !== false && precioHora > 0;
    const uso = {
      partidaId,
      maquinariaId,
      horas,
      precioHora,
      monto: imputado ? monto : 0,
      quien: quien ?? null,
      imputado,
      errorMessage: options?.errorMessage ?? null,
      creadoEn: serverTimestamp(),
    } as const;

    const usoRef = doc(collection(db, `proyectos/${proyectoId}/activos_usos`));
    const partidaRef = doc(
      db,
      `proyectos/${proyectoId}/presupuesto_partidas`,
      partidaId,
    );
    const batch = writeBatch(db);
    batch.set(usoRef, uso);

    if (imputado) {
      batch.update(partidaRef, {
        costoIncurridoEquipos: increment(monto),
        costoIncurridoTotal: increment(monto),
      });
    }

    await batch.commit();
  },
};

export default activosService;
