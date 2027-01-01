"use client";

/**
 * Paso «Revisión»: verificación contra los pliegos RIC, unilineal del T.D.A.
 * (RIC N°18 6.3.15) y cubicación de materiales (RIC N°18 6.2.5); el
 * cortocircuito va en «avanzado» en vivienda.
 */

import { useState } from "react";
import CortocircuitoRIC from "@/components/engineering/electrico/CortocircuitoRIC";
import VerificacionRIC from "@/components/engineering/electrico/VerificacionRIC";
import type { TableroAuditResult } from "@/lib/engines/electric";
import type { ProyectoRIC } from "@/lib/electrico/pliegos/verificador";
import type { DatosRealesRIC } from "@/lib/electrico/semillaVerificacion";
import { DetallePlegable } from "@/components/engineering/flujo/LineaConcepto";
import { TrazabilidadNormativa } from "@/components/engineering/flujo/TrazabilidadNormativa";
import type { CircuitRow } from "@/hooks/useElectricalState";
import type { ProteccionGuardada } from "@/lib/electrico/protecciones";
import type { CajetinUnilineal } from "@/lib/electrico/cajetin";
import type { EstimacionIcc } from "@/lib/electrico/iccTablero";
import CubicacionMateriales from "./CubicacionMateriales";
import UnilinealTablero from "./UnilinealTablero";

export default function PasoRevisionElectrico({
  projectId,
  cortocircuitoVisible,
  semilla,
  audit,
  rows,
  proteccionGeneral,
  alimentadorLargoM,
  cajetin,
  icc,
}: {
  projectId: string;
  cortocircuitoVisible: boolean;
  semilla: DatosRealesRIC;
  /** Resultado del motor del cuadro de cargas (circuitos dimensionados). */
  audit: TableroAuditResult | null;
  rows?: CircuitRow[];
  proteccionGeneral?: ProteccionGuardada;
  alimentadorLargoM?: number | null;
  cajetin?: CajetinUnilineal;
  icc?: EstimacionIcc;
}) {
  const [proyecto, setProyecto] = useState<ProyectoRIC | null>(null);
  return (
    <div className="grid gap-6">
      <TrazabilidadNormativa especialidad="electrico" />
      <p className="text-caption text-[var(--text-muted)]">
        La verificación parte con la superficie, la potencia y los circuitos de
        tu cuadro de cargas. Lo que solo el proyectista puede declarar (tablero,
        empalme, alimentador, esquema de tierra) parte sin declarar y no cuenta
        como cumplido hasta que lo completes.
      </p>
      <div className="grid gap-4">
        <DetallePlegable titulo="Esquema unilineal del T.D.A. · RIC N°18 6.3.15">
          <UnilinealTablero
            audit={audit}
            proyecto={proyecto}
            rows={rows}
            proteccionGeneral={proteccionGeneral}
            alimentadorLargoM={alimentadorLargoM}
            cajetin={cajetin}
            icc={icc}
          />
        </DetallePlegable>
        <DetallePlegable titulo="Cubicación de materiales · RIC N°18 6.2.5">
          <CubicacionMateriales audit={audit} />
        </DetallePlegable>
      </div>
      <VerificacionRIC
        projectId={projectId}
        semilla={semilla}
        alCambiarProyecto={setProyecto}
      />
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
