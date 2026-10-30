/**
 * Parámetros legales vivos — lectura desde el cliente.
 *
 * Lee las versiones que el cron `/api/cron/parametros-legales` guardó en
 * `parametros_legales/previred-YYYY-MM` y entrega los valores de la
 * liquidación del período. Si no hay versión utilizable devuelve `null` y el
 * llamador usa los valores del código (que siguen ahí como respaldo).
 */
import { db, isFirebaseReady } from "@/lib/firebase";
import { doc, getDoc } from "firebase/firestore";
import {
  parametrosParaLiquidacion,
  periodosCandidatos,
  type ParametrosLiquidacionVivos,
  type ParametrosPreviredPeriodo,
} from "@/lib/domain/hr/parametrosPrevired";

const COL = "parametros_legales";

export const parametrosLegalesService = {
  /** Valores vigentes para el período "YYYY-MM", o `null` si no hay versión válida. */
  async getParaLiquidacion(periodo: string): Promise<ParametrosLiquidacionVivos | null> {
    if (!isFirebaseReady) return null;
    const versiones: ParametrosPreviredPeriodo[] = [];
    for (const p of periodosCandidatos(periodo)) {
      try {
        const snap = await getDoc(doc(db, COL, `previred-${p}`));
        if (snap.exists()) versiones.push(snap.data() as ParametrosPreviredPeriodo);
      } catch (e) {
        console.error(`[parametrosLegalesService] no se pudo leer previred-${p}`, e);
      }
    }
    return parametrosParaLiquidacion(periodo, versiones);
  },
};
