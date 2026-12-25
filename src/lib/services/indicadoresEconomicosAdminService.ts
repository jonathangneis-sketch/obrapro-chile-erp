/**
 * Contraparte Admin SDK de `indicadoresEconomicosService.ts` — para usar
 * SOLO desde rutas de servidor (API routes, Server Actions) donde no hay
 * sesión de Firebase Auth de navegador. Leer `indicadores_economicos_chile`
 * con el SDK cliente desde ahí falla en silencio con PERMISSION_DENIED (la
 * regla es `allow read: if isAuth()`, y un proceso de servidor sin token de
 * usuario no cumple `isAuth()`) — el mismo error que ya se corrigió una vez
 * en NominaAdminRepository (jul-2026). Admin SDK ignora las reglas de
 * Firestore por diseño, así que este es el camino correcto desde servidor.
 *
 * Misma lógica de resolución de fecha que la versión cliente — comparten
 * `fechaIndicadorPeriodo.ts` para que ambas calculen "la fecha del período"
 * exactamente igual.
 */
import { adminDb } from "@/lib/firebaseAdmin";
import { resolverUTMRespaldo } from "@/lib/domain/hr/previredIndicadores";
import {
  conCamposInformativos,
  DIAS_RETROCESO_MAXIMO,
  esDatoDesactualizado,
  formatFechaISO,
  ultimoDiaDelPeriodo,
} from "@/lib/domain/hr/fechaIndicadorPeriodo";

const COL_INDICADORES = "indicadores_economicos_chile";

export interface IndicadorDiarioChile {
  fecha: string;
  uf: number;
  utm: number;
  usd: number;
  eur: number;
  ipc: number;
  fuente: string;
  actualizadoEn: string;
}

async function getDelDiaAdmin(fecha: string): Promise<IndicadorDiarioChile | null> {
  let cursor = new Date(fecha + "T00:00:00Z");
  const db = adminDb();
  for (let intento = 0; intento <= DIAS_RETROCESO_MAXIMO; intento++) {
    const key = formatFechaISO(cursor);
    try {
      const snap = await db.collection(COL_INDICADORES).doc(key).get();
      if (snap.exists) return conCamposInformativos(snap.data() as IndicadorDiarioChile);
    } catch (e) {
      console.error(`[indicadoresEconomicosAdminService] Error leyendo ${key}:`, e);
    }
    cursor = new Date(cursor.getTime() - 24 * 60 * 60 * 1000);
  }
  return null;
}

export const indicadoresEconomicosAdminService = {
  /**
   * UF/UTM del período "YYYY-MM" (último día del mes). Nunca inventa un
   * valor de UF: si Firestore no tiene ningún dato histórico cercano,
   * retorna `uf: 0` explícito para que el llamador bloquee el cálculo — el
   * mismo criterio "fail-closed" que ya usaba `PreviredService` con
   * mindicador.cl en vivo, solo que ahora la fuente es el historial.
   */
  async getDelPeriodo(periodo: string): Promise<{
    uf: number;
    utm: number;
    fuente: string;
    fechaDato: string | null;
    desactualizado: boolean;
  }> {
    const fechaCorte = formatFechaISO(ultimoDiaDelPeriodo(periodo));
    const indicador = await getDelDiaAdmin(fechaCorte);
    if (indicador) {
      return {
        uf: indicador.uf,
        utm: indicador.utm,
        fuente: indicador.fuente,
        fechaDato: indicador.fecha ?? null,
        desactualizado: esDatoDesactualizado(fechaCorte, indicador.fecha),
      };
    }
    console.warn(
      `[indicadoresEconomicosAdminService] Sin dato histórico para el período ${periodo} ` +
        `(fecha de corte ${fechaCorte}) — revisar que /api/cron/indicadores-chile esté corriendo.`,
    );
    return {
      uf: 0,
      utm: resolverUTMRespaldo(periodo).valor,
      fuente: "sin-dato-historico",
      fechaDato: null,
      desactualizado: true,
    };
  },
};
