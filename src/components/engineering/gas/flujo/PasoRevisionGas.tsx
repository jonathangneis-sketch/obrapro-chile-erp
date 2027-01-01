"use client";

/**
 * Paso «Revisión DS66» del flujo guiado de Gas.
 *
 * Embebe VerificacionDS66 con todos los chequeos normativos de DS N°66/2007 SEC.
 * Si LIMITES_PERDIDA_VERIFICADOS_CONTRA_TABLA_VIII es false, informa con total
 * honestidad que los límites de la Tabla VIII no están contrastados oficialmente,
 * mostrando "Verificar" y recordando que la inscripción oficial exige firma de
 * instalador SEC autorizado.
 */

import { useMemo } from "react";
import { AlertTriangle } from "lucide-react";
import { B2BPanel } from "@/components/b2b/B2BPanel";
import { TrazabilidadNormativa } from "@/components/engineering/flujo/TrazabilidadNormativa";
import { deriveArtefactos } from "@/components/engineering/gas/MemoriaGas";
import VerificacionDS66 from "@/components/engineering/gas/VerificacionDS66";
import { useEstadoHerramienta } from "@/hooks/useEstadoHerramienta";
import { datosRevisionGas } from "@/lib/gas/estadoRedGas";
import { LIMITES_PERDIDA_VERIFICADOS_CONTRA_TABLA_VIII } from "@/lib/engines/gas";
import type { TipoGas } from "@/lib/gas/flujo";

interface Props {
  projectId: string;
  tipoGas: TipoGas | "";
}

export default function PasoRevisionGas({ projectId, tipoGas }: Props) {
  // Sólo lectura: la red se edita en el paso «Red» (MemoriaGas).
  const { estado: guardado, cargando } = useEstadoHerramienta<unknown>(
    projectId,
    "gas-proyecto",
    null,
  );
  const datos = useMemo(
    () => datosRevisionGas(guardado, deriveArtefactos),
    [guardado],
  );
  const gasType =
    datos.gasType ??
    (tipoGas === "GN" || tipoGas === "GLP" || tipoGas === "GC" ? tipoGas : "GLP");

  return (
    <div className="grid gap-6">
      <TrazabilidadNormativa especialidad="gas" />
      {/* Advertencia de honestidad técnica sobre Tabla VIII */}
      {!LIMITES_PERDIDA_VERIFICADOS_CONTRA_TABLA_VIII && (
        <B2BPanel relleno="normal" className="border-[var(--status-warning)] bg-[color-mix(in_srgb,var(--status-warning)_8%,transparent)] text-caption text-[var(--text-secondary)]">
          <div className="flex items-start gap-2">
            <AlertTriangle
              size={16}
              className="mt-2 shrink-0 text-[var(--status-warning)]"
            />
            <div>
              <p className="font-bold text-[var(--status-warning)]">
                Estado de verificación normativa: Verificar
              </p>
              <p className="mt-2">
                La Tabla VIII del DS N°66/2007 SEC (pérdidas de presión admisibles por etapa)
                requiere cotejo con la versión oficial vigente. Los resultados se rotulan
                como <strong>referencia técnica</strong> y no constituyen inscripción SEC
                directa sin la validación y firma de un instalador autorizado.
              </p>
            </div>
          </div>
        </B2BPanel>
      )}

      {!cargando && !datos.hayRed && (
        <B2BPanel relleno="normal" className="text-caption text-[var(--text-secondary)]">
          Sin registro de red: no hay tramos guardados. Define la red en el paso
          «Red»; hasta entonces los chequeos que dependen de ella quedan en
          «Verificar».
        </B2BPanel>
      )}

      {/* Componente histórico VerificacionDS66 */}
      <div className="border border-[var(--border-default)]">
        <VerificacionDS66
          projectId={projectId}
          tramos={datos.tramos}
          gasType={gasType}
          potenciaTotalKw={datos.potenciaTotalKw}
          maxVelocidadMs={datos.maxVelocidadMs}
        />
      </div>
    </div>
  );
}
