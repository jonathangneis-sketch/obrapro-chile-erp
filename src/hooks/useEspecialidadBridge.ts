"use client";

import { useState } from "react";
import { useSubscription } from "./useSubscription";

/**
 * Puente (Bridge) para conectar Ingeniería con Presupuesto (APU)
 * Maneja la lógica de validación de plan y exportación hacia APU.
 */
export function useEspecialidadBridge(proyectoId: string) {
  void proyectoId;
  const { isPro } = useSubscription();
  const canAutomateApu = isPro;
  const [isExporting, setIsExporting] = useState(false);
  const [lastExport] = useState<Date | null>(null);

  // ⚠ HALLAZGO (jul-2026): esta función fingía éxito — simulaba un delay de
  // red de 1.5s, solo hacía console.log() de los datos, y devolvía `true`
  // (éxito) sin escribir nada real en Firebase. Confirmado por grep: este
  // hook no se importa desde ninguna página (código huérfano, sin usuarios
  // reales afectados hoy), pero de conectarse tal cual habría mostrado un
  // "exportado con éxito" falso mientras los datos se perdían silenciosamente.
  // Se corrige para fallar honestamente en vez de fabricar un éxito. El envío
  // real Cubicación/APU → Presupuesto Maestro ya existe y funciona vía
  // presupuestoMaestroBridge.ts (enviarAPUAPresupuesto) — usar ese flujo real
  // en vez de este bridge cuando se conecte esta función a una pantalla.
  const exportarAPU = async (especialidad: string, data: unknown) => {
    void especialidad;
    void data;
    if (!canAutomateApu) {
      throw new Error("PLAN_LIMIT_REACHED");
    }

    setIsExporting(true);
    try {
      throw new Error(
        "NOT_IMPLEMENTED: useEspecialidadBridge.exportarAPU no tiene una " +
          "integración real con Firebase/APU todavía. Usar " +
          "presupuestoMaestroBridge.enviarAPUAPresupuesto para el flujo real.",
      );
    } catch (err) {
      console.error("[ERP Bridge] Error exportando APU:", err);
      throw err;
    } finally {
      setIsExporting(false);
    }
  };

  return {
    exportarAPU,
    isExporting,
    lastExport,
  };
}
