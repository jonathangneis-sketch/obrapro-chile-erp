"use client";

/**
 * Paso «Revisión» del flujo guiado Térmico.
 *
 * Muestra el estado de verificación normativa contra OGUC Art. 4.1.10 y DS N°15/2024.
 *
 * REGLA DE ORO NORMATIVA:
 * El motor declara que la tabla oficial del DS N°15/2024 (Reglamentación Térmica 2025)
 * está pendiente de transcripción y cotejo definitivo. Por ello, el resultado
 * se rotula con total honestidad como "Verificar — Referencia Técnica", nunca "Cumple".
 */

import { AlertTriangle, ShieldCheck } from "lucide-react";
import { B2BPanel } from "@/components/b2b/B2BPanel";
import VerificacionCondensacion from "@/components/engineering/thermal/VerificacionCondensacion";

export default function PasoRevisionTermico() {
  return (
    <div className="grid gap-6">
      {/* Aviso de honestidad técnica sobre DS N°15/2024 */}
      <B2BPanel className="border-[var(--status-warning)] bg-[color-mix(in_srgb,var(--status-warning)_8%,transparent)] p-4 text-xs text-[var(--text-secondary)]">
        <div className="flex items-start gap-2">
          <AlertTriangle
            size={16}
            className="mt-0.5 shrink-0 text-[var(--status-warning)]"
          />
          <div>
            <p className="font-bold text-[var(--status-warning)]">
              Estado de verificación normativa: Verificar (Referencia técnica)
            </p>
            <p className="mt-1">
              Las exigencias de transmitancia térmica U y riesgo de condensación según la
              nueva Reglamentación Térmica (DS N°15/2024 MINVU, vigente desde nov-2025)
              requieren cotejo oficial con las tablas publicadas del Diario Oficial.
              Los cálculos son de referencia preliminar y deben ser ratificados por el
              arquitecto patrocinante en el expediente DOM.
            </p>
          </div>
        </div>
      </B2BPanel>

      {/* Verificación de Condensación Intersticial y Superficial */}
      <div className="border border-[var(--border-default)]">
        <VerificacionCondensacion
          capas={[
            {
              id: "rev-c1",
              nombre: "Hormigón Armado",
              espesormM: 0.15,
              lambdaWmK: 1.63,
            },
            {
              id: "rev-c2",
              nombre: "Lana de Roca 50mm",
              espesormM: 0.05,
              lambdaWmK: 0.038,
            },
          ]}
          tipo="MURO"
          tExteriorDefault={5}
        />
      </div>
    </div>
  );
}
