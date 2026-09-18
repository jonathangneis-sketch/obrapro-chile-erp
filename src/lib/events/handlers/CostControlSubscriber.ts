import { DomainEvent } from "../eventBus";
import { db } from "../../firebase";
import { doc, writeBatch, increment } from "firebase/firestore";

export async function onRemuneracionLiquidada(event: DomainEvent) {
  const { CostLedgerApplicationService } = await import(
    "../../finance/application/CostLedgerApplicationService"
  );
  const { FirestoreCostLedgerRepository } = await import(
    "../../finance/infrastructure/repositories/FirestoreCostLedgerRepository"
  );
  const { CostEntryType, CostEntryCategory, CostEntryOriginType } = await import(
    "../../finance/domain/enums/CostLedgerTypes"
  );

  const payload = event.payload;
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

      // Generar Pasivo en Finanzas (Cuenta por Pagar)
      try {
        const { FinanzasRepository } = await import(
          "../../repositories/FinanzasRepository"
        );
        // Generamos un id idempotente para evitar cuentas por pagar duplicadas si el evento se reintenta
        // Para simplificar y aprovechar la unicidad del evento:
        await FinanzasRepository.crearFactura(orgId, {
          numeroFactura: `LIQ-${payload.periodo}-${payload.trabajadorRut?.slice(0, 8) || payload.trabajadorId.slice(0, 8)}`,
          entidad: payload.trabajadorNombre || "Nómina de Trabajadores",
          tipo: "Recibida (Remuneraciones)",
          monto: payload.liquido || costoEmpresa,
          fechaEmision: new Date().toISOString().split("T")[0],
          fechaVencimiento: new Date(new Date().getFullYear(), new Date().getMonth() + 1, 5).toISOString().split("T")[0], // 5 del mes siguiente
          estado: "Pendiente"
        });
        console.log(`[CostControlSubscriber] Cuenta por pagar generada en Finanzas para liquidación de ${payload.trabajadorNombre || payload.trabajadorId}`);
      } catch (err) {
        console.error("[CostControlSubscriber] Fallo al generar Cuenta por Pagar en Finanzas:", err);
      }
    } else if (result.status === "DEDUPLICATED") {
      console.log(`[CostControlSubscriber] Costo de liquidación duplicado, omitido (Key: ${result.idempotencyKey})`);
    }

  } catch (error: any) {
    if (error.code === 'not-found') {
       console.warn(`[CostControlSubscriber] Partida ${payload.partidaId || 'mo_general'} no encontrada en presupuesto de obra ${obraId}. No se imputó el costo.`);
    } else {
       console.error("[CostControlSubscriber] Fallo al actualizar presupuesto:", error);
    }
  }
}
