import { addDoc, collection, serverTimestamp } from "firebase/firestore";
import { db } from "@/lib/firebase";
import { EstadoDePago } from "@/types/finanzas";

/**
 * Convierte un Estado de Pago (EDP) aprobado en una Cuenta por Cobrar (CxC).
 * Registra el hito en Firestore para seguimiento financiero y cobranza.
 */
export async function edpToCxc(edp: EstadoDePago) {
  if (!edp.organizationId) {
    throw new Error("El EDP no tiene un organizationId asociado.");
  }

  const cxcRef = collection(db, "cuentas_por_cobrar");

  const docData = {
    organizationId: edp.organizationId,
    projectId: edp.projectId,
    origen: "ESTADO_DE_PAGO",
    referenciaId: edp.id,
    
    // Detalles del pago
    montoNeto: edp.montoNetoCobrado,
    montoIva: edp.montoIvaCobrado,
    montoTotal: edp.montoTotalCobrado,
    montoLiquidoAPagar: edp.montoLiquidoAPagar,
    retenciones: edp.montoRetencionGarantia,
    
    // Trazabilidad
    numeroEdp: edp.numeroEdp,
    nombreCorto: edp.nombreCorto,
    
    // Estado inicial de la CxC
    estadoCobranza: "pendiente",
    fechaEmisionCxC: new Date().toISOString(),
    creadoPor: edp.creadoPor,
    _ts: serverTimestamp(),
  };

  try {
    const newDoc = await addDoc(cxcRef, docData);
    return newDoc.id;
  } catch (error) {
    console.error("Error al convertir EDP a CxC:", error);
    throw new Error("No se pudo registrar la Cuenta por Cobrar.");
  }
}
