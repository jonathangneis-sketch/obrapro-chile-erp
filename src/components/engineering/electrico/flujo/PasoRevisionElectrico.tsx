"use client";

/** Paso «Revisión»: verificación contra los pliegos RIC; el cortocircuito va en «avanzado» en vivienda. */

import CortocircuitoRIC from "@/components/engineering/electrico/CortocircuitoRIC";
import VerificacionRIC from "@/components/engineering/electrico/VerificacionRIC";
import type { DatosRealesRIC } from "@/lib/electrico/semillaVerificacion";
import { DetallePlegable } from "@/components/engineering/flujo/LineaConcepto";

export default function PasoRevisionElectrico({
  projectId,
  cortocircuitoVisible,
  semilla,
}: {
  projectId: string;
  cortocircuitoVisible: boolean;
  semilla: DatosRealesRIC;
}) {
  return (
    <div className="grid gap-6">
      <p className="text-xs text-[var(--text-muted)]">
        La verificación parte con la superficie, la potencia y los circuitos de
        tu cuadro de cargas. Lo que solo el proyectista puede declarar (tablero,
        empalme, alimentador, esquema de tierra) parte sin declarar y no cuenta
        como cumplido hasta que lo completes.
      </p>
      <VerificacionRIC projectId={projectId} semilla={semilla} />
      {cortocircuitoVisible ? (
        <CortocircuitoRIC projectId={projectId} />
      ) : (
        <DetallePlegable titulo="Avanzado · Cortocircuito (RIC N°02)">
          <CortocircuitoRIC projectId={projectId} />
        </DetallePlegable>
      )}
    </div>
  );
}
