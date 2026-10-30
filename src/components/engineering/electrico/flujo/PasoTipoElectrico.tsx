"use client";

/** Paso «Tipo»: qué instalación es y con qué clase de licencia se firma. */

import { B2BField } from "@/components/b2b/B2BField";
import { B2BSelect } from "@/components/b2b/B2BInput";
import { B2BPanel } from "@/components/b2b/B2BPanel";
import { PLANTILLAS_ELECTRICAS } from "@/lib/electrico/flujo";
import {
  CLASES_LICENCIA,
  etiquetaLicencia,
  normalizarClaseLicencia,
  type ClaseLicencia,
  type EvaluacionLicencia,
} from "@/lib/ingenieria/licenciaSEC";

interface Props {
  plantilla: string | null;
  licencia: ClaseLicencia;
  evaluacion: EvaluacionLicencia;
  onPlantilla: (id: string) => void;
  onLicencia: (clase: ClaseLicencia) => void;
}

export default function PasoTipoElectrico({
  plantilla,
  licencia,
  evaluacion,
  onPlantilla,
  onLicencia,
}: Props) {
  return (
    <div className="grid gap-6">
      <fieldset className="grid gap-3">
        <legend className="mb-2 font-mono text-[10px] font-bold uppercase tracking-widest text-[var(--text-muted)]">
          Tipo de instalación
        </legend>
        <div className="grid gap-3 @2xl:grid-cols-3">
          {PLANTILLAS_ELECTRICAS.map((p) => {
            const activa = p.id === plantilla;
            return (
              <label key={p.id} className="block cursor-pointer">
                <input
                  type="radio"
                  name="plantilla-electrica"
                  value={p.id}
                  checked={activa}
                  onChange={() => onPlantilla(p.id)}
                  className="peer sr-only"
                />
                <B2BPanel
                  className={`h-full p-4 transition-colors peer-focus-visible:outline peer-focus-visible:outline-2 peer-focus-visible:outline-[var(--text-primary)] ${
                    activa
                      ? "border-[var(--text-primary)] bg-[var(--bg-elevated)]"
                      : "hover:bg-[var(--bg-elevated)]"
                  }`}
                  marcas={activa}
                >
                  <span className="block font-mono text-xs font-bold uppercase tracking-wider text-[var(--text-primary)]">
                    {p.nombre}
                  </span>
                  <span className="mt-2 block text-sm text-[var(--text-secondary)]">
                    {p.descripcion}
                  </span>
                </B2BPanel>
              </label>
            );
          })}
        </div>
      </fieldset>

      <B2BPanel relleno="normal" className="grid gap-3 @2xl:max-w-md">
        <B2BField
          id="licencia-instalador"
          label="Clase de licencia del instalador"
          help="Define el límite de potencia que se avisa en el cuadro de cargas."
        >
          <B2BSelect
            value={licencia}
            onChange={(e) =>
              onLicencia(normalizarClaseLicencia(e.target.value))
            }
          >
            {CLASES_LICENCIA.map((c) => (
              <option key={c} value={c}>
                {etiquetaLicencia(c)}
              </option>
            ))}
          </B2BSelect>
        </B2BField>
        {!evaluacion.verificado && (
          <p className="text-xs text-[var(--text-muted)]">
            Límite por licencia: verificar con la SEC.
          </p>
        )}
        {evaluacion.estado === "excede" && (
          <p role="alert" className="text-xs text-[var(--status-warning)]">
            {evaluacion.mensaje}
          </p>
        )}
      </B2BPanel>
    </div>
  );
}
