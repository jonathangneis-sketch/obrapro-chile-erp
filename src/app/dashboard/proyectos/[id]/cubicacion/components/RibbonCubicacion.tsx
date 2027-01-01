"use client";

import { Database, Save } from "lucide-react";
import { B2BButton } from "@/components/b2b/B2BButton";
import { B2BInput, B2BSelect } from "@/components/b2b/B2BInput";
import {
  PLANTILLAS,
  type EspecialidadId,
} from "@/lib/engines/cubicacionEngine";
import type { EspecificacionHormigon } from "@/types/cubicacion";

export type CubicacionTab = "Inicio" | "Calculadora NCh 353";

const TABS: CubicacionTab[] = ["Inicio", "Calculadora NCh 353"];

interface Props {
  activeTab: CubicacionTab;
  onTabChange: (tab: CubicacionTab) => void;
  nombrePresupuesto: string;
  onNombrePresupuestoChange: (value: string) => void;
  especialidadGral: string;
  onEspecialidadChange: (value: string) => void;
  partidaId: EspecialidadId;
  onPartidaChange: (value: EspecialidadId) => void;
  specBorrador: Partial<EspecificacionHormigon>;
  onSpecChange: (patch: Partial<EspecificacionHormigon>) => void;
  isHormigon: boolean;
  isSaving: boolean;
  canSave: boolean;
  onSave: () => void;
}

const ETIQUETA_GRUPO =
  "mb-2 block font-mono text-caption font-bold uppercase tracking-widest text-[var(--text-muted)]";

/**
 * Cinta de la planilla de cubicación. Las pestañas sin contenido se
 * retiraron: antes «Insertar», «Datos», «Revisar» y «Vista» dejaban la barra
 * vacía y parecían funciones disponibles.
 */
export function RibbonCubicacion({
  activeTab,
  onTabChange,
  nombrePresupuesto,
  onNombrePresupuestoChange,
  especialidadGral,
  onEspecialidadChange,
  partidaId,
  onPartidaChange,
  specBorrador,
  onSpecChange,
  isHormigon,
  isSaving,
  canSave,
  onSave,
}: Props) {
  return (
    <div className="shrink-0 border-b border-[var(--border-default)] bg-[var(--bg-surface)]">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2 px-2 py-2">
        <div className="flex shrink-0 items-center gap-2">
          <Database size={16} aria-hidden className="text-[var(--primary)]" />
          <span className="font-mono text-caption font-bold uppercase tracking-widest text-[var(--text-primary)]">
            Cubicación ERP
          </span>
        </div>

        <div className="flex min-w-0 flex-wrap gap-2">
          {TABS.map((tab) => (
            <B2BButton
              key={tab}
              type="button"
              tamano="sm"
              variant={activeTab === tab ? "primary" : "ghost"}
              onClick={() => onTabChange(tab)}
              aria-pressed={activeTab === tab}
            >
              {tab}
            </B2BButton>
          ))}
        </div>

        <div className="ml-auto min-w-0 w-full @md:w-56">
          <B2BInput
            value={nombrePresupuesto}
            onChange={(e) => onNombrePresupuestoChange(e.target.value)}
            aria-label="Nombre del presupuesto de cubicación"
            placeholder="Nombre del presupuesto"
          />
        </div>
      </div>

      {activeTab === "Inicio" && (
        <div className="flex items-stretch gap-4 overflow-x-auto border-t border-[var(--border-subtle)] px-2 py-2 [&>div]:shrink-0">
          <div className="flex flex-col gap-2 border-r border-[var(--border-default)] pr-4">
            <span className={ETIQUETA_GRUPO}>Especialidad y partida</span>
            <div className="flex gap-2">
              <div className="w-40">
                <B2BSelect
                  value={especialidadGral}
                  onChange={(e) => onEspecialidadChange(e.target.value)}
                  aria-label="Especialidad"
                >
                  <option>Hormigón Armado</option>
                  <option>Movimientos Tierra</option>
                  <option>Albañilería</option>
                </B2BSelect>
              </div>
              <div className="w-48">
                <B2BSelect
                  value={partidaId}
                  onChange={(e) =>
                    onPartidaChange(e.target.value as EspecialidadId)
                  }
                  aria-label="Partida de cubicación"
                >
                  {Object.keys(PLANTILLAS).map((key) => (
                    <option key={key} value={key}>
                      {PLANTILLAS[key as EspecialidadId].nombre}
                    </option>
                  ))}
                </B2BSelect>
              </div>
            </div>
          </div>

          <div className="flex flex-col gap-2 border-r border-[var(--border-default)] pr-4">
            <span className={ETIQUETA_GRUPO}>EETT. (especificaciones)</span>
            {isHormigon ? (
              <div className="flex gap-2">
                <div className="w-24">
                  <B2BSelect
                    value={specBorrador.gradoResistencia}
                    onChange={(e) =>
                      onSpecChange({
                        gradoResistencia: e.target
                          .value as EspecificacionHormigon["gradoResistencia"],
                      })
                    }
                    aria-label="Grado de resistencia del hormigón"
                  >
                    <option value="G20">G20</option>
                    <option value="G25">G25</option>
                    <option value="G30">G30</option>
                    <option value="G35">G35</option>
                  </B2BSelect>
                </div>
                <div className="w-20">
                  <B2BSelect
                    value={specBorrador.docilidad}
                    onChange={(e) =>
                      onSpecChange({
                        docilidad: e.target
                          .value as NonNullable<
                          EspecificacionHormigon["docilidad"]
                        >,
                      })
                    }
                    aria-label="Docilidad del hormigón"
                  >
                    <option value="S2">S2</option>
                    <option value="S3">S3</option>
                    <option value="S4">S4</option>
                  </B2BSelect>
                </div>
                <div className="w-24">
                  <B2BSelect
                    value={specBorrador.tamanoMaximoAridoMm}
                    onChange={(e) =>
                      onSpecChange({
                        tamanoMaximoAridoMm: Number(e.target.value),
                      })
                    }
                    aria-label="Tamaño máximo del árido"
                  >
                    <option value="20">20 mm</option>
                    <option value="40">40 mm</option>
                  </B2BSelect>
                </div>
              </div>
            ) : (
              <span className="py-2 text-caption text-[var(--text-muted)]">
                No aplica
              </span>
            )}
          </div>

          <div className="flex items-center">
            <B2BButton
              type="button"
              icon={Save}
              onClick={onSave}
              disabled={!canSave}
              cargando={isSaving}
            >
              Guardar
            </B2BButton>
          </div>
        </div>
      )}
    </div>
  );
}
