"use client";

/**
 * Paso «Datos» del flujo guiado Térmico.
 * Reutiliza PasoDatosComunes (superficie, comuna, propietario, profesional).
 */

import PasoDatosComunes from "@/components/engineering/flujo/PasoDatosComunes";
import type { DatosProyectoIng } from "@/lib/ingenieria/datosProyecto";
import { DATOS_REQUERIDOS_TERMICO } from "@/lib/termico/flujo";

interface Props {
  datos: DatosProyectoIng;
  onDatos: (cambios: Partial<DatosProyectoIng>) => void;
}

export default function PasoDatosTermico({ datos, onDatos }: Props) {
  return (
    <div className="grid gap-6">
      <PasoDatosComunes
        datos={datos}
        onChange={onDatos}
        requeridos={DATOS_REQUERIDOS_TERMICO}
        pedirLicencia={false}
        prefijo="termico"
      />
    </div>
  );
}
