import { DomainEvent } from "../eventBus";
import { db } from "../../firebase";
import { doc, increment, updateDoc } from "firebase/firestore";

export async function onRemuneracionLiquidada(event: DomainEvent) {
  const payload = event.payload;
  const obraId = payload.obraId || event.context.obraId;

  if (!obraId) {
    console.log("[CostControlSubscriber] Evento sin obraId, no se puede afectar presupuesto:", event.eventId);
    return;
  }

  const costoEmpresa = payload.costoEmpresa;
  if (!costoEmpresa || costoEmpresa <= 0) {
    return;
  }

  try {
    // Buscar la partida donde cargar el costo. 
    // Como es un evento de liquidación, si no viene partida en el payload, usamos una genérica (ej: "mo_general").
    const partidaId = payload.partidaId || "mo_general"; 

    const partidaRef = doc(db, "proyectos", obraId, "presupuesto_partidas", partidaId);
    
    // Incrementamos el costo real
    await updateDoc(partidaRef, {
      costoIncurridoManoObra: increment(costoEmpresa),
      costoIncurridoTotal: increment(costoEmpresa)
    });

    console.log(`[CostControlSubscriber] Costo de liquidación ($${costoEmpresa}) cargado a partida ${partidaId} en obra ${obraId}`);
  } catch (error: any) {
    // Si la partida no existe, firebase lanzará NOT_FOUND. 
    if (error.code === 'not-found') {
       console.warn(`[CostControlSubscriber] Partida ${payload.partidaId || 'mo_general'} no encontrada en presupuesto de obra ${obraId}. No se imputó el costo.`);
    } else {
       console.error("[CostControlSubscriber] Fallo al actualizar presupuesto:", error);
    }
  }
}
