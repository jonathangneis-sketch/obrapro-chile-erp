import { eventBus } from "../eventBus";
import { onRemuneracionLiquidada } from "./CostControlSubscriber";
import { onComplianceFallido } from "./AlertsSubscriber";
import { onRemuneracionLiquidadaForPayables } from "./AccountsPayableSubscriber";

let registered = false;

export function registerEventHandlers() {
  if (registered) return;
  
  eventBus.subscribe("rrhh.remuneracion.liquidada.v1", onRemuneracionLiquidada);
  eventBus.subscribe("rrhh.remuneracion.liquidada.v1", onRemuneracionLiquidadaForPayables);
  eventBus.subscribe("rrhh.compliance.fallido.v1", onComplianceFallido);
  
  console.log("[EventHandlers] Suscriptores registrados correctamente en el EventBus.");
  registered = true;
}
