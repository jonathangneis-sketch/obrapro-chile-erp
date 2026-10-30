"use client";

/**
 * Paso «Datos» del flujo guiado de Gas.
 * Reutiliza PasoDatosComunes (igual que Eléctrico) y agrega los campos
 * específicos de Gas: comuna/temperatura de diseño y licencia SEC del instalador.
 */

import { B2BField } from "@/components/b2b/B2BField";
import { B2BInput } from "@/components/b2b/B2BInput";
import { B2BPanel } from "@/components/b2b/B2BPanel";
import PasoDatosComunes from "@/components/engineering/flujo/PasoDatosComunes";
import { DATOS_REQUERIDOS_GAS } from "@/lib/gas/flujo";
import type { DatosProyectoIng } from "@/lib/ingenieria/datosProyecto";

interface Props {
  datos: DatosProyectoIng;
  temperaturaDiseno: string;
  onDatos: (cambios: Partial<DatosProyectoIng>) => void;
  onTemperaturaDiseno: (v: string) => void;
}

export default function PasoDatosGas({
  datos,
  temperaturaDiseno,
  onDatos,
  onTemperaturaDiseno,
}: Props) {
  return (
    <div className="grid gap-6">
      <PasoDatosComunes
        datos={datos}
        onChange={onDatos}
        requeridos={DATOS_REQUERIDOS_GAS}
        pedirLicencia
        prefijo="gas"
      />

      {/* Datos específicos de Gas */}
      <B2BPanel relleno="normal" className="grid gap-4 @xl:grid-cols-2">
        <p className="font-mono text-[10px] font-bold uppercase tracking-widest text-[var(--text-primary)] @xl:col-span-2">
          Parámetros de diseño
        </p>
        <B2BField
          id="gas-temp-diseno"
          label="Temperatura mínima de diseño (°C)"
          help="Usada para el cálculo del caudal en volumen estándar. Referencia: tabla climática SEC."
        >
          <B2BInput
            inputMode="decimal"
            value={temperaturaDiseno}
            placeholder="ej. 10"
            onChange={(e) => onTemperaturaDiseno(e.target.value)}
          />
        </B2BField>
      </B2BPanel>
    </div>
  );
}
