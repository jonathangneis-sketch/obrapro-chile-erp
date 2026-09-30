import { DomainEvent } from "../eventBus";
import { FinanzasRepository } from "../../repositories/FinanzasRepository";

export async function onRemuneracionLiquidadaForPayables(event: DomainEvent) {
  const payload = event.payload;
  const organizationId = event.context.tenantId;

  if (!organizationId) {
    console.log("[AccountsPayableSubscriber] Evento sin tenantId, omitiendo.");
    return;
  }

  const {
    liquidacionId,
    trabajadorNombre,
    trabajadorRut,
    periodo,
    liquido,
    previredTrabajador,
    previredEmpleador,
  } = payload;

  if (!liquidacionId || liquido === undefined) {
    return;
  }

  // 1. Crear Cuenta por Pagar (FacturaRecibida) para el Sueldo Líquido
  // Se establece fechaVencimiento al día 5 del mes siguiente al periodo.
  const [yyyy, mm] = periodo.split("-");
  const dVenc = new Date(parseInt(yyyy), parseInt(mm), 5); // mm es 0-indexed en Date, así que sumarle 1 es usar `parseInt(mm)` directamente, porque '08' -> 8 -> mes de Septiembre
  
  const vencimientoISO = dVenc.toISOString().slice(0, 10);
  const emisionISO = new Date().toISOString().slice(0, 10);

  try {
    // CxP Sueldo
    await FinanzasRepository.crearFactura(organizationId, {
      numeroFactura: `LIQ-${periodo}-${liquidacionId.slice(0, 5)}`, // pseudo-documento
      entidad: `${trabajadorNombre} (${trabajadorRut})`,
      tipo: "Recibida (Compra)", // Hack temporal hasta que CxP soporte "Remuneraciones"
      monto: liquido,
      fechaEmision: emisionISO,
      fechaVencimiento: vencimientoISO,
      estado: "Pendiente",
      origen: "nomina",
      periodo,
    });

    // 2. Crear Cuenta por Pagar para Previred
    const montoPrevired = (previredTrabajador || 0) + (previredEmpleador || 0);
    
    if (montoPrevired > 0) {
      // Previred vence el 13 del mes siguiente
      const dPrevired = new Date(parseInt(yyyy), parseInt(mm), 13);
      const vencPreviredISO = dPrevired.toISOString().slice(0, 10);

      await FinanzasRepository.crearFactura(organizationId, {
        numeroFactura: `PREV-${periodo}-${liquidacionId.slice(0, 5)}`,
        entidad: "PREVIRED",
        tipo: "Recibida (Compra)",
        monto: montoPrevired,
        fechaEmision: emisionISO,
        fechaVencimiento: vencPreviredISO,
        estado: "Pendiente",
        origen: "nomina",
        periodo,
      });
    }

    console.log(`[AccountsPayableSubscriber] Cuentas por pagar generadas para liq: ${liquidacionId}`);
  } catch (err) {
    console.error("[AccountsPayableSubscriber] Error creando Cuentas por Pagar:", err);
  }
}
