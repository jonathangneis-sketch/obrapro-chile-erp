"use client";

/**
 * Paso «Datos» del flujo guiado de Gas.
 * Reutiliza PasoDatosComunes (igual que Eléctrico). La temperatura de diseño
 * no se captura aquí: `MemoriaGas` la deriva de la comuna declarada en los
 * datos comunes, con la tabla de temperaturas del motor de gas.
 */

import PasoDatosComunes from "@/components/engineering/flujo/PasoDatosComunes";
import { DATOS_REQUERIDOS_GAS } from "@/lib/gas/flujo";
import type { DatosProyectoIng } from "@/lib/ingenieria/datosProyecto";

interface Props {
  datos: DatosProyectoIng;
  onDatos: (cambios: Partial<DatosProyectoIng>) => void;
}

export default function PasoDatosGas({ datos, onDatos }: Props) {
  return (
    <div className="grid gap-6">
      <PasoDatosComunes
        datos={datos}
        onChange={onDatos}
        requeridos={DATOS_REQUERIDOS_GAS}
        pedirLicencia
        prefijo="gas"
      />
    </div>
  );
}
