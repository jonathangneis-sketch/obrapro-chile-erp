/**
 * ObraPro Chile — Cost Ledger · Reconciliation Service
 *
 * Implementa la Fase 9: Motor de Reconciliación Forense.
 * - Compara `cost_ledger` (la única fuente de verdad inmutable) con
 *   `presupuesto_partidas` (el rollup derivado).
 * - Detecta drift usando CostLedgerDriftDetector.
 * - Provee una función para corregir (sincronizar) el rollup hacia el
 *   valor del Ledger usando un writeBatch.
 *
 * ⚠ CORRECCIÓN AUTOMÁTICA BLOQUEADA (19-nov-2026). Revisado antes de
 * programarla como cron nocturno: el `cost_ledger` hoy solo recibe materiales
 * (bodega), compromisos de OC y, desde dic-2026, el costo de las liquidaciones
 * (`costoLaboralLiquidacionService`). La mano de obra ESTIMADA por asistencia
 * (`HRRepository`) y los equipos (`activosService`) suben
 * `costoIncurridoTotal` de la partida SIN escribir en el ledger. Si
 * `reconcileAndFixDrift` igualara el rollup a la suma del ledger, borraría de
 * cada partida todo el costo de mano de obra y equipos. Por eso lanza un error
 * en vez de corregir, hasta que esos tres caminos escriban también en el
 * ledger. `getDriftReport` sigue disponible pero, por la misma razón, marcará
 * como desvío toda partida con mano de obra o equipos: no usarlo para alertar.
 */
import {
  collection,
  getDocs,
  query,
  writeBatch,
  doc,
} from "firebase/firestore";
import { db } from "@/lib/firebase";
import { ICostLedgerRepository } from "../domain/repositories/CostLedgerRepository";
import {
  detectDrift,
  DriftReport,
  PartidaSnapshot,
} from "./CostLedgerDriftDetector";

/**
 * Se habilita solo cuando TODO costo que sube `costoIncurridoTotal` (materiales,
 * mano de obra, equipos, subcontratos) escriba también en el `cost_ledger`.
 */
export const CORRECCION_HABILITADA = false;

export class CostLedgerReconciliationService {
  constructor(private readonly ledgerRepo: ICostLedgerRepository) {}

  /**
   * Genera un reporte de diferencias entre el Ledger y el Rollup para una obra.
   * NO modifica la base de datos.
   */
  async getDriftReport(orgId: string, obraId: string): Promise<DriftReport> {
    const partidas = await this.getPartidasSnapshot(obraId);
    
    // Obtenemos todas las entradas del ledger para esta obra
    const entries = await this.ledgerRepo.list({
      orgId,
      obraId,
      incluirReversas: true, // Las reversas cambian la suma, se deben incluir
    });

    return detectDrift(obraId, partidas, entries);
  }

  /**
   * Genera el reporte y, si hay diferencias (drift), actualiza `presupuesto_partidas`
   * para que coincida exactamente con las sumas del `cost_ledger`.
   * @returns El reporte de drift encontrado antes de arreglarlo.
   */
  async reconcileAndFixDrift(orgId: string, obraId: string): Promise<DriftReport> {
    if (!CORRECCION_HABILITADA) {
      throw new Error(
        "La corrección automática del rollup está bloqueada: la mano de obra y los equipos " +
          "aún no escriben en el cost_ledger, y corregir borraría ese costo de las partidas. " +
          "Ver el comentario de CostLedgerReconciliationService.",
      );
    }
    const report = await this.getDriftReport(orgId, obraId);

    if (report.partidasConDrift === 0) {
      return report; // Nada que arreglar
    }

    const batch = writeBatch(db);
    
    for (const drift of report.drifts) {
      // Las fugas silenciosas (partidas en ledger pero no en rollup) 
      // no se pueden parchear en el rollup sin reconstruir toda la partida.
      // Por diseño, solo corregimos si la partida existe.
      if (drift.rollupComprometido === 0 && drift.rollupIncurrido === 0 && drift.deltaComprometido === -drift.ledgerComprometido) {
        console.warn(`[ReconciliationService] Partida fantasma detectada: ${drift.partidaId}. No se puede reconstruir automáticamente.`);
        continue;
      }

      const ref = doc(db, "proyectos", obraId, "presupuesto_partidas", drift.partidaId);
      
      batch.update(ref, {
        costoComprometido: drift.ledgerComprometido,
        costoIncurridoTotal: drift.ledgerIncurrido,
        // Al sobreescribir el costo directo, podríamos tener que recalcular 
        // GG/Utilidad/IVA. Esto se debería invocar en el cliente al cargar.
        // Pero el drift puramente financiero (costo ejecutado) queda saneado.
      });
    }

    await batch.commit();

    return report;
  }

  // ── Helpers ─────────────────────────────────────────────────────────────────

  private async getPartidasSnapshot(obraId: string): Promise<PartidaSnapshot[]> {
    const q = query(collection(db, "proyectos", obraId, "presupuesto_partidas"));
    const snap = await getDocs(q);
    
    return snap.docs.map(d => {
      const data = d.data();
      return {
        partidaId: d.id,
        costoComprometido: (data.costoComprometido as number) || 0,
        costoIncurridoTotal: (data.costoIncurridoTotal as number) || 0,
      };
    });
  }
}
