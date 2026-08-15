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
   */
  async recordUsoEquipo(params: {
    orgId: string;
    proyectoId: string;
    partidaId: string;
    maquinariaId: string;
    horas: number;
    precioHora: number;
    quien?: string;
    imputado?: boolean;
    errorMessage?: string | null;
  }) {
    const { orgId, proyectoId, partidaId, maquinariaId, horas, precioHora, quien } = params;
    
    const { CostLedgerApplicationService } = await import(
      "@/lib/finance/application/CostLedgerApplicationService"
    );
    const { FirestoreCostLedgerRepository } = await import(
      "@/lib/finance/infrastructure/repositories/FirestoreCostLedgerRepository"
    );
    const { CostEntryType, CostEntryCategory, CostEntryOriginType } = await import(
      "@/lib/finance/domain/enums/CostLedgerTypes"
    );

    const monto = Math.round(horas * precioHora);
    const imputado = params.imputado !== false && precioHora > 0;
    
    const usoRef = doc(collection(db, `proyectos/${proyectoId}/activos_usos`));
    const usoId = usoRef.id;

    const uso = {
      id: usoId,
      partidaId,
      maquinariaId,
      horas,
      precioHora,
      monto: imputado ? monto : 0,
      quien: quien ?? null,
      imputado,
      errorMessage: params.errorMessage ?? null,
      creadoEn: serverTimestamp(),
    } as const;

    const batch = writeBatch(db);
    batch.set(usoRef, uso);

    if (imputado) {
      const repo = new FirestoreCostLedgerRepository();
      const appService = new CostLedgerApplicationService(repo);

      // FASE A: Dual-write al Cost Ledger
      const result = await appService.recordActualCost({
        orgId,
        obraId: proyectoId,
        origenId: usoId,
        origenTipo: CostEntryOriginType.USO_EQUIPO,
        categoria: CostEntryCategory.EQUIPOS,
        monto,
        partidaId,
        fecha: new Date().toISOString().split("T")[0],
        creadoPor: quien || "sistema",
      });

      if (result.status === "CREATED") {
        // FASE A: Dual-write Rollup Legacy
        const partidaRef = doc(
          db,
          `proyectos/${proyectoId}/presupuesto_partidas`,
          partidaId,
        );
        batch.update(partidaRef, {
          costoIncurridoEquipos: increment(monto),
          costoIncurridoTotal: increment(monto),
        });
      }
    }

    await batch.commit();
  },
};

export default activosService;
