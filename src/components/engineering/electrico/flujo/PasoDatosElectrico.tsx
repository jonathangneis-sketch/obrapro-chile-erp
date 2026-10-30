"use client";

/** Paso «Datos»: datos comunes del proyecto más lo propio del eléctrico. */

import { B2BField } from "@/components/b2b/B2BField";
import { B2BInput, B2BSelect } from "@/components/b2b/B2BInput";
import { B2BPanel } from "@/components/b2b/B2BPanel";
import PasoDatosComunes from "@/components/engineering/flujo/PasoDatosComunes";
import {
  DATOS_REQUERIDOS_ELECTRICO,
  largoAlimentadorM,
  type EstadoFlujoElectrico,
} from "@/lib/electrico/flujo";
import type { DatosProyectoIng } from "@/lib/ingenieria/datosProyecto";

interface Props {
  datos: DatosProyectoIng;
  estado: EstadoFlujoElectrico;
  onDatos: (cambios: Partial<DatosProyectoIng>) => void;
  onEstado: (cambios: Partial<EstadoFlujoElectrico>) => void;
}

export default function PasoDatosElectrico({
  datos,
  estado,
  onDatos,
  onEstado,
}: Props) {
  return (
    <div className="grid gap-6">
      <p className="text-xs text-[var(--text-muted)]">
        Estos datos se comparten con las demás especialidades: se ingresan una
        sola vez.
      </p>
      <PasoDatosComunes
        datos={datos}
        onChange={onDatos}
        requeridos={DATOS_REQUERIDOS_ELECTRICO}
        pedirLicencia
        prefijo="el"
      />
      <B2BPanel relleno="normal" className="grid gap-4 @2xl:grid-cols-2">
        <h3 className="font-mono text-[10px] font-bold uppercase tracking-widest text-[var(--text-primary)] @2xl:col-span-2">
          Empalme
        </h3>
        <B2BField id="el-distribuidora" label="Distribuidora" required>
          <B2BInput
            value={estado.distribuidora}
            onChange={(e) => onEstado({ distribuidora: e.target.value })}
          />
        </B2BField>
        <B2BField id="el-empalme" label="Tipo de empalme" required>
          <B2BSelect
            value={estado.tipoEmpalme}
            onChange={(e) =>
              onEstado({
                tipoEmpalme:
                  e.target.value === "monofasico" ||
                  e.target.value === "trifasico"
                    ? e.target.value
                    : "",
              })
            }
          >
            <option value="">Sin indicar</option>
            <option value="monofasico">Monofásico 220 V</option>
            <option value="trifasico">Trifásico 380 V</option>
          </B2BSelect>
        </B2BField>
        <B2BField
          id="el-alimentador-largo"
          label="Largo del alimentador (m)"
          required
          help="Del empalme (medidor) al tablero. Obligatorio: con él se verifica la caída de tensión del alimentador y se habilitan la memoria, el DXF y el SVG."
          error={
            estado.alimentadorLargoM.trim() !== "" &&
            largoAlimentadorM(estado) === null
              ? "Indica un largo mayor que 0."
              : undefined
          }
          className="@2xl:col-span-2"
        >
          <B2BInput
            inputMode="decimal"
            placeholder="Ej.: 8"
            value={estado.alimentadorLargoM}
            onChange={(e) => onEstado({ alimentadorLargoM: e.target.value })}
          />
        </B2BField>
      </B2BPanel>
    </div>
  );
}
