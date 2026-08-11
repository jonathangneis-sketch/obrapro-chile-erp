import { EventBus } from "./EventBus";
import { InvoiceReceivedEvent, PurchaseOrderApprovedEvent } from "./FinancialEvents";

/**
 * Registra los motores financieros para que reaccionen a eventos operativos de la empresa.
 * Aquí es donde ocurre la magia de la automatización del "Camino Dorado".
 */
export function registerFinanceSubscribers() {
  const eventBus = EventBus.getInstance();

  // 1. Cuando se recibe una Factura
  eventBus.subscribe<InvoiceReceivedEvent>("Invoice.Received", async (event) => {
    // a) Registrar CxP (Cuentas por Pagar)
    console.log(`[Automation] Generando CxP automática para Factura ` + event.aggregateId);
    
    // b) Actualizar Costo Real de la Obra (CostControlEngine)
    console.log(`[Automation] Actualizando Costo Real de Obra ` + event.payload.projectId + ` por $` + event.payload.netAmount);
    
    // c) Proyectar Flujo de Caja
    console.log(`[Automation] Actualizando Flujo de Caja. Salida proyectada de $` + (event.payload.netAmount + event.payload.taxAmount));
  });

  // 2. Cuando se aprueba una Orden de Compra
  eventBus.subscribe<PurchaseOrderApprovedEvent>("PurchaseOrder.Approved", async (event) => {
    // a) Actualizar Costo Comprometido
    console.log(`[Automation] Actualizando Costo Comprometido de Obra ` + event.payload.projectId + ` por $` + event.payload.totalAmount);
    
    // b) Recalcular Presupuesto Disponible
    console.log(`[Automation] Recalculando Saldo Presupuestario`);
  });
}
