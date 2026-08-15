/**
 * ObraPro Chile — Cost Ledger · Reconciliation Service
 *
 * Implementa la Fase 9: Motor de Reconciliación Forense.
 * - Compara `cost_ledger` (la única fuente de verdad inmutable) con
 *   `presupuesto_partidas` (el rollup derivado).
 * - Detecta drift usando CostLedgerDriftDetector.
 * - Provee una función para corregir (sincronizar) el rollup hacia el
 *   valor del Ledger usando un writeBatch.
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
