import { DomainEvent } from "../eventBus";
import { db } from "../../firebase";
import { doc, writeBatch, increment } from "firebase/firestore";

interface RemuneracionLiquidadaCostPayload {
  obraId?: string;
  costoEmpresa?: number;
  partidaId?: string;
  liquidacionId?: string;
  mes?: string;
}

export async function onRemuneracionLiquidada(event: DomainEvent) {
  const { CostLedgerApplicationService } = await import(
    "../../finance/application/CostLedgerApplicationService"
  );
  const { FirestoreCostLedgerRepository } = await import(
    "../../finance/infrastructure/repositories/FirestoreCostLedgerRepository"
  );
  const { CostEntryCategory, CostEntryOriginType } = await import(
    "../../finance/domain/enums/CostLedgerTypes"
  );

  const payload = (event.payload ?? {}) as RemuneracionLiquidadaCostPayload;
  const obraId = payload.obraId || event.context.obraId;
  const orgId = event.context.tenantId;

  if (!obraId || !orgId) {
    console.log("[CostControlSubscriber] Evento sin obraId u orgId, no se puede afectar presupuesto:", event.eventId);
    return;
  }

  const costoEmpresa = payload.costoEmpresa;
  if (!costoEmpresa || costoEmpresa <= 0) {
    return;
  }

  try {
    const partidaId = payload.partidaId || "mo_general"; 

    const repo = new FirestoreCostLedgerRepository();
    const appService = new CostLedgerApplicationService(repo);

    // FASE A: Dual-write al Cost Ledger
    const result = await appService.recordActualCost({
      orgId,
      obraId,
      origenId: payload.liquidacionId || event.eventId, // prefer liquidacionId si existe
      origenTipo: CostEntryOriginType.LIQUIDACION,
      origenNumero: payload.mes || undefined, // Ej: "2026-07"
      categoria: CostEntryCategory.MANO_OBRA,
      monto: costoEmpresa,
      partidaId,
      fecha: new Date().toISOString().split("T")[0],
      creadoPor: event.context.actor?.userId || "sistema",
    });

    if (result.status === "CREATED") {
      // FASE A: Dual-write Rollup Legacy
      const batch = writeBatch(db);
      const partidaRef = doc(db, "proyectos", obraId, "presupuesto_partidas", partidaId);

      batch.update(partidaRef, {
        costoIncurridoManoObra: increment(costoEmpresa),
        costoIncurridoTotal: increment(costoEmpresa)
      });
      await batch.commit();
      console.log(`[CostControlSubscriber] Costo de liquidación ($${costoEmpresa}) cargado a partida ${partidaId} en obra ${obraId}`);

      // NOTA (2026-09-30): La generación de Cuentas por Pagar para
      // liquidaciones se maneja EXCLUSIVAMENTE en AccountsPayableSubscriber.
      // Antes existía aquí un bloque duplicado que también llamaba
      // `FinanzasRepository.crearFactura`, creando dos CxP por cada
      // liquidación. El único responsable de CxP de remuneraciones es
      // AccountsPayableSubscriber.onRemuneracionLiquidadaForPayables.
    } else if (result.status === "DEDUPLICATED") {
      console.log(`[CostControlSubscriber] Costo de liquidación duplicado, omitido (Key: ${result.idempotencyKey})`);
    }

  } catch (error: unknown) {
    if ((error as { code?: string })?.code === 'not-found') {
       console.warn(`[CostControlSubscriber] Partida ${payload.partidaId || 'mo_general'} no encontrada en presupuesto de obra ${obraId}. No se imputó el costo.`);
    } else {
       console.error("[CostControlSubscriber] Fallo al actualizar presupuesto:", error);
    }
  }
}
