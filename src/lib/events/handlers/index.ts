import { eventBus } from "../eventBus";
import { onComplianceFallido } from "./AlertsSubscriber";

let registered = false;

export function registerEventHandlers() {
  if (registered) return;
  
  // `rrhh.remuneracion.liquidada.v1` ya NO dispara escrituras de costo ni de
  // cuentas por pagar desde el navegador (fallaban en silencio cuando liquidaba
  // RR.HH.: las reglas de `cost_ledger` y `finanzas_facturacion` los niegan). Eso
  // lo hace el servidor: POST /api/rrhh/liquidaciones/[id]/costo
  // (`costoLaboralLiquidacionService`). El evento queda solo como bitácora.
  eventBus.subscribe("rrhh.compliance.fallido.v1", onComplianceFallido);
  
  console.log("[EventHandlers] Suscriptores registrados correctamente en el EventBus.");
  registered = true;
}
