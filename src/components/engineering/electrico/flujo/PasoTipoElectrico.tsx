"use client";

/** Paso «Tipo»: qué instalación es y con qué clase de licencia se firma. */

import { B2BField } from "@/components/b2b/B2BField";
import { B2BSelect } from "@/components/b2b/B2BInput";
import { B2BPanel } from "@/components/b2b/B2BPanel";
import {
  TIPOS_PROYECTO_ELECTRICO,
  tipoProyectoPorId,
  type GrupoTipoProyecto,
} from "@/lib/electrico/tipoProyecto";
import ExigenciasDocumentales from "./ExigenciasDocumentales";
import AlcanceLicencia from "./AlcanceLicencia";
import {
  CLASES_INSTALADOR,
  etiquetaClaseInstalador,
  normalizarClaseInstalador,
  type ClaseInstalador,
  type EvaluacionLicenciaElectrica,
} from "@/lib/electrico/licenciaInstalador";
import type { EstadoFlujoElectrico } from "@/lib/electrico/flujo";

/** De mayor a menor alcance en la lista desplegable. */
const CLASES_EN_LISTA: readonly ClaseInstalador[] = [...CLASES_INSTALADOR].reverse();

const GRUPOS: readonly GrupoTipoProyecto[] = [
  "Vivienda",
  "Edificios y conjuntos",
  "Comercio y servicios",
  "Industria y recintos especiales",
];

interface Props {
  plantilla: string | null;
  /** Potencia instalada del cuadro de cargas (kW), para los documentos exigibles. */
  potenciaKw?: number;
  /** Empalme en media tensión declarado en «Datos»; null = sin declarar. */
  empalmeMT?: boolean | null;
  licencia: ClaseInstalador | "";
  alimentadores: EstadoFlujoElectrico["alimentadores"];
  evaluacion: EvaluacionLicenciaElectrica;
  onPlantilla: (id: string) => void;
  onLicencia: (clase: ClaseInstalador | "") => void;
  onAlimentadores: (valor: EstadoFlujoElectrico["alimentadores"]) => void;
}

export default function PasoTipoElectrico({
  plantilla,
  potenciaKw = 0,
  empalmeMT = null,
  licencia,
  alimentadores,
  evaluacion,
  onPlantilla,
  onLicencia,
  onAlimentadores,
}: Props) {
  const tipoElegido = tipoProyectoPorId(plantilla);
  return (
    <div className="grid gap-6">
      <fieldset className="grid gap-6">
        <legend className="mb-2 font-mono text-caption font-bold uppercase tracking-widest text-[var(--text-muted)]">
          Tipo de proyecto
        </legend>
        {GRUPOS.map((grupo) => (
          <div key={grupo} className="grid gap-4">
            <p className="text-caption font-semibold text-[var(--text-secondary)]">
              {grupo}
            </p>
            <div className="grid gap-4 @2xl:grid-cols-3">
              {TIPOS_PROYECTO_ELECTRICO.filter((p) => p.grupo === grupo).map(
                (p) => {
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
                        relleno="compacto"
                        className={`h-full transition-colors peer-focus-visible:outline peer-focus-visible:outline-2 peer-focus-visible:outline-[var(--text-primary)] ${
                          activa
                            ? "border-[var(--text-primary)] bg-[var(--bg-elevated)]"
                            : "hover:bg-[var(--bg-elevated)]"
                        }`}
                        marcas={activa}
                      >
                        <span className="block font-mono text-caption font-bold uppercase tracking-wider text-[var(--text-primary)]">
                          {p.nombre}
                        </span>
                        <span className="mt-2 block text-cuerpo text-[var(--text-secondary)]">
                          {p.descripcion}
                        </span>
                        {p.pliegosPropios.length > 0 && (
                          <span className="mt-2 block text-caption text-[var(--text-muted)]">
                            Verifica: {p.pliegosPropios.join(" · ")}
                          </span>
                        )}
                      </B2BPanel>
                    </label>
                  );
                },
              )}
            </div>
          </div>
        ))}
        {tipoElegido?.notaDemanda && (
          <p className="text-caption text-[var(--text-muted)]">
            {tipoElegido.notaDemanda}
          </p>
        )}
      </fieldset>

      <ExigenciasDocumentales
        tipoId={plantilla}
        potenciaKw={potenciaKw}
        empalmeMT={empalmeMT}
      />

      <B2BPanel relleno="normal" className="grid gap-4 @2xl:grid-cols-2">
        <B2BField
          id="licencia-instalador"
          label="Clase de licencia del instalador"
          help="Quién firma el proyecto. Cada clase solo puede proyectar, ejecutar o dirigir ciertos tipos de instalación (DS 92 art. 7°)."
        >
          <B2BSelect
            value={licencia}
            onChange={(e) =>
              onLicencia(normalizarClaseInstalador(e.target.value))
            }
          >
            <option value="">Por declarar</option>
            {CLASES_EN_LISTA.map((c) => (
              <option key={c} value={c}>
                {etiquetaClaseInstalador(c)}
              </option>
            ))}
          </B2BSelect>
        </B2BField>
        <B2BField
          id="alimentadores-instalacion"
          label="Alimentadores o subalimentadores"
          help="Sin alimentadores la instalación es tipo F o G (hasta 10 kW de alumbrado, 5 kW de calefacción y fuerza). Con ellos es tipo D o E."
        >
          <B2BSelect
            value={alimentadores}
            onChange={(e) =>
              onAlimentadores(
                e.target.value === "no" || e.target.value === "si"
                  ? e.target.value
                  : "",
              )
            }
          >
            <option value="">Por declarar</option>
            <option value="no">Sin alimentadores (un solo tablero)</option>
            <option value="si">Con alimentadores o subalimentadores</option>
          </B2BSelect>
        </B2BField>
      </B2BPanel>
      <AlcanceLicencia licencia={licencia} evaluacion={evaluacion} />
    </div>
  );
}
