import { DomainEvent } from "../eventBus";
import { db } from "../../firebase";
import { collection, doc, setDoc } from "firebase/firestore";

interface ComplianceFallidoPayload {
  trabajadorId?: string;
  faltantes?: string[];
  contexto?: string;
}

export async function onComplianceFallido(event: DomainEvent) {
  const payload = (event.payload ?? {}) as ComplianceFallidoPayload;
  const context = event.context;

  try {
    const alertId = `alrt_${event.eventId}`;
    const alertRef = doc(collection(db, "alertas_operativas"), alertId);
    
    await setDoc(alertRef, {
      tipo: "COMPLIANCE_FALLIDO",
      severidad: "ALTA",
      mensaje: `Fallo de compliance detectado para trabajador ${payload.trabajadorId}`,
      detalles: payload.faltantes || [],
      contexto: payload.contexto || "activacion",
      trabajadorId: payload.trabajadorId,
      obraId: context.obraId || null,
      tenantId: context.tenantId,
      actor: context.actor,
      leida: false,
      creadaEn: event.timestamp
    });

    console.log(`[AlertsSubscriber] Alerta creada para trabajador ${payload.trabajadorId} (Fallo: ${payload.faltantes?.join(", ")})`);
  } catch (error) {
    console.error("[AlertsSubscriber] Fallo al crear alerta de compliance:", error);
  }
}
