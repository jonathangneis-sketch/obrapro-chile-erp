"use client";

/**
 * Paso «Datos» del flujo guiado Sanitario.
 * Reutiliza PasoDatosComunes y agrega dotación y población de diseño.
 */

import { B2BField } from "@/components/b2b/B2BField";
import { B2BInput } from "@/components/b2b/B2BInput";
import { B2BPanel } from "@/components/b2b/B2BPanel";
import PasoDatosComunes from "@/components/engineering/flujo/PasoDatosComunes";
import type { DatosProyectoIng } from "@/lib/ingenieria/datosProyecto";
import { DATOS_REQUERIDOS_SANITARIO } from "@/lib/sanitario/flujo";

interface Props {
  datos: DatosProyectoIng;
  personas: number;
  dotacion: number;
  onDatos: (cambios: Partial<DatosProyectoIng>) => void;
  onParametrosConsumo: (personas: number, dotacion: number) => void;
}

export default function PasoDatosSanitario({
  datos,
  personas,
  dotacion,
  onDatos,
  onParametrosConsumo,
}: Props) {
  return (
    <div className="grid gap-6">
      <PasoDatosComunes
        datos={datos}
        onChange={onDatos}
        requeridos={DATOS_REQUERIDOS_SANITARIO}
        pedirLicencia
        prefijo="sanitario"
      />

      {/* Parámetros de consumo RIDAA */}
      <B2BPanel relleno="normal" className="grid gap-4 @xl:grid-cols-2">
        <p className="font-mono text-caption font-bold uppercase tracking-widest text-[var(--text-primary)] @xl:col-span-2">
          Población y Consumo (RIDAA Anexo N°3)
        </p>

        <B2BField
          id="sanitario-personas"
          label="Población de diseño (N° personas)"
          help="Número total de habitantes o usuarios permanentes estimados."
        >
          <B2BInput
            inputMode="numeric"
            value={personas > 0 ? String(personas) : ""}
            placeholder="ej. 4"
            onChange={(e) => {
              const val = parseInt(e.target.value, 10);
              onParametrosConsumo(isNaN(val) ? 0 : val, dotacion);
            }}
          />
        </B2BField>

        <B2BField
          id="sanitario-dotacion"
          label="Dotación diaria per cápita (L/hab/día)"
          help="Dotación de diseño según RIDAA. Vivienda: 150 a 200 L/hab/día."
        >
          <B2BInput
            inputMode="numeric"
            value={dotacion > 0 ? String(dotacion) : ""}
            placeholder="ej. 150"
            onChange={(e) => {
              const val = parseInt(e.target.value, 10);
              onParametrosConsumo(personas, isNaN(val) ? 0 : val);
            }}
          />
        </B2BField>
      </B2BPanel>
    </div>
  );
}
