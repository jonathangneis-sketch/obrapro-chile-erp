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
      <p className="text-caption text-[var(--text-muted)]">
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
        <h3 className="font-mono text-caption font-bold uppercase tracking-widest text-[var(--text-primary)] @2xl:col-span-2">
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
          id="el-empalme-tension"
          label="Tensión del empalme"
          required
          help="En media tensión la memoria explicativa es obligatoria (RIC N°18 6.2.1.4) y se exigen los anexos de 6.2.3.2.8, cualquiera sea la potencia."
        >
          <B2BSelect
            value={estado.tensionEmpalme}
            onChange={(e) =>
              onEstado({
                tensionEmpalme:
                  e.target.value === "baja" || e.target.value === "media"
                    ? e.target.value
                    : "",
              })
            }
          >
            <option value="">Sin indicar</option>
            <option value="baja">Baja tensión</option>
            <option value="media">Media tensión</option>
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
        <B2BField
          id="el-alimentador-temp"
          label="Temperatura ambiente del alimentador (°C)"
          help="Opcional. Si no la declaras se calcula con 25 °C y la memoria lo indica."
          error={
            estado.alimentadorTempC.trim() !== "" &&
            !Number.isFinite(parseFloat(estado.alimentadorTempC.replace(",", ".")))
              ? "Indica un número."
              : undefined
          }
        >
          <B2BInput
            inputMode="decimal"
            placeholder="25"
            value={estado.alimentadorTempC}
            onChange={(e) => onEstado({ alimentadorTempC: e.target.value })}
          />
        </B2BField>
        <B2BField
          id="el-alimentador-cond"
          label="Conductores con carga en el ducto del alimentador"
          help="Opcional. Sin declarar se usan 2 (monofásico) o 3 (trifásico); el de tierra no cuenta (RIC N°04 Tabla 4.6)."
          error={
            estado.alimentadorCondDucto.trim() !== "" &&
            !(Math.floor(parseFloat(estado.alimentadorCondDucto)) >= 1)
              ? "Indica un entero desde 1."
              : undefined
          }
        >
          <B2BInput
            inputMode="numeric"
            placeholder="2 o 3"
            value={estado.alimentadorCondDucto}
            onChange={(e) => onEstado({ alimentadorCondDucto: e.target.value })}
          />
        </B2BField>
      </B2BPanel>

      <B2BPanel relleno="normal" className="grid gap-4">
        <h3 className="font-mono text-caption font-bold uppercase tracking-widest text-[var(--text-muted)]">
          Designación de los tableros · Anexo 18.4
        </h3>
        <p className="text-caption leading-snug text-[var(--text-muted)]">
          Nombre con que cada tablero figura en los planos. Va en la primera
          columna de los cuadros de carga. Sin declarar dice «Sin registro».
        </p>
        {(
          [
            ["tableroTDA", "el-tda", "Tablero de alumbrado (TDA)", "TDA-1"],
            ["tableroTDF", "el-tdf", "Tablero de fuerza (TDF)", "TDF-1"],
            ["tableroTDC", "el-tdc", "Tablero de calefacción (T.D.C.)", "TDC-1"],
          ] as const
        ).map(([campo, id, label, ejemplo]) => (
          <B2BField key={campo} id={id} label={label} help="Opcional.">
            <B2BInput
              placeholder={ejemplo}
              value={estado[campo]}
              onChange={(e) => onEstado({ [campo]: e.target.value })}
            />
          </B2BField>
        ))}
      </B2BPanel>
    </div>
  );
}
