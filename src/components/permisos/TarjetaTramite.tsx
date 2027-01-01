"use client";

import { AnimatePresence, motion } from "framer-motion";
import { ChevronDown, ChevronUp, Trash2 } from "lucide-react";
import { B2BButton } from "@/components/b2b/B2BButton";
import { B2BField } from "@/components/b2b/B2BField";
import { B2BInput, B2BSelect } from "@/components/b2b/B2BInput";
import { cn } from "@/lib/utils";
import type {
  EstadoTramite,
  Tramite,
} from "@/lib/services/tramitesService";
import {
  ENTIDADES,
  ESTADOS_TRAMITE,
  TIPOS_TRAMITE,
} from "@/components/permisos/tramites";

const ESTADOS = Object.keys(ESTADOS_TRAMITE) as EstadoTramite[];

const ESTILO_TEXTO_LARGO =
  "w-full min-h-20 resize-y border border-[var(--text-primary)] bg-transparent px-4 py-2 font-mono text-caption text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none focus:ring-1 focus:ring-[var(--text-primary)]";

interface Props {
  tramite: Tramite;
  abierto: boolean;
  onToggle: () => void;
  onActualizar: (id: string, campo: keyof Tramite, valor: unknown) => void;
  onEliminar: (id: string) => void;
}

/** Fila expandible del expediente DOM con edición y autoguardado. */
export default function TarjetaTramite({
  tramite,
  abierto,
  onToggle,
  onActualizar,
  onEliminar,
}: Props) {
  const estado = ESTADOS_TRAMITE[tramite.estado];
  const IconoEstado = estado.icon;
  const contenidoId = `tramite-${tramite.id}`;

  return (
    <motion.div
      initial={{ opacity: 0, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -6 }}
      className={cn(
        "overflow-hidden border bg-[var(--bg-surface)]",
        abierto
          ? "border-[var(--border-focus)]"
          : "border-[var(--border-default)]",
      )}
    >
      <button
        type="button"
        onClick={onToggle}
        aria-expanded={abierto}
        aria-controls={contenidoId}
        className="flex min-h-11 w-full items-center gap-4 px-4 py-2 text-left transition-colors hover:bg-[var(--bg-elevated)] @md:px-4"
      >
        <span
          className={cn(
            "inline-flex shrink-0 items-center gap-2 border px-2 py-0.5 font-mono text-caption font-bold uppercase tracking-widest",
            estado.clase,
          )}
        >
          <IconoEstado size={11} aria-hidden />
          {estado.label}
        </span>

        <span className="min-w-0 flex-1">
          <span className="block truncate text-caption font-bold text-[var(--text-primary)]">
            {tramite.nombre}
          </span>
          <span className="block truncate text-caption text-[var(--text-secondary)]">
            {tramite.entidad}
            {tramite.numero ? ` · N° ${tramite.numero}` : ""}
          </span>
        </span>

        <span className="hidden shrink-0 font-mono text-caption text-[var(--text-muted)] @md:block">
          {tramite.fechaIngreso ? `IN: ${tramite.fechaIngreso}` : "Sin fecha"}
        </span>

        {abierto ? (
          <ChevronUp
            size={14}
            className="shrink-0 text-[var(--text-muted)]"
            aria-hidden
          />
        ) : (
          <ChevronDown
            size={14}
            className="shrink-0 text-[var(--text-muted)]"
            aria-hidden
          />
        )}
      </button>

      <AnimatePresence initial={false}>
        {abierto && (
          <motion.div
            id={contenidoId}
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            className="overflow-hidden"
          >
            <div className="grid grid-cols-1 gap-4 border-t border-[var(--border-default)] px-4 pb-4 pt-4 @md:grid-cols-2 @3xl:grid-cols-3 @md:px-4">
              <B2BField
                id={`${contenidoId}-nombre`}
                label="Trámite"
                className="@md:col-span-2"
              >
                <B2BSelect
                  value={tramite.nombre}
                  onChange={(e) =>
                    onActualizar(tramite.id, "nombre", e.target.value)
                  }
                >
                  {!TIPOS_TRAMITE.includes(
                    tramite.nombre as (typeof TIPOS_TRAMITE)[number],
                  ) && (
                    <option value={tramite.nombre}>{tramite.nombre}</option>
                  )}
                  {TIPOS_TRAMITE.map((nombre) => (
                    <option key={nombre} value={nombre}>
                      {nombre}
                    </option>
                  ))}
                </B2BSelect>
              </B2BField>

              <B2BField
                id={`${contenidoId}-estado`}
                label="Estado"
              >
                <B2BSelect
                  value={tramite.estado}
                  onChange={(e) =>
                    onActualizar(tramite.id, "estado", e.target.value)
                  }
                >
                  {ESTADOS.map((clave) => (
                    <option key={clave} value={clave}>
                      {ESTADOS_TRAMITE[clave].label}
                    </option>
                  ))}
                </B2BSelect>
              </B2BField>

              <B2BField
                id={`${contenidoId}-entidad`}
                label="Entidad revisora"
              >
                <B2BSelect
                  value={tramite.entidad}
                  onChange={(e) =>
                    onActualizar(tramite.id, "entidad", e.target.value)
                  }
                >
                  {!ENTIDADES.includes(
                    tramite.entidad as (typeof ENTIDADES)[number],
                  ) && (
                    <option value={tramite.entidad}>{tramite.entidad}</option>
                  )}
                  {ENTIDADES.map((entidad) => (
                    <option key={entidad} value={entidad}>
                      {entidad}
                    </option>
                  ))}
                </B2BSelect>
              </B2BField>

              <B2BField
                id={`${contenidoId}-numero`}
                label="N° expediente"
              >
                <B2BInput
                  value={tramite.numero}
                  placeholder="Ej: 2024-000123"
                  onChange={(e) =>
                    onActualizar(tramite.id, "numero", e.target.value)
                  }
                />
              </B2BField>

              <B2BField
                id={`${contenidoId}-ingreso`}
                label="Ingreso DOM"
              >
                <B2BInput
                  type="date"
                  value={tramite.fechaIngreso}
                  onChange={(e) =>
                    onActualizar(tramite.id, "fechaIngreso", e.target.value)
                  }
                />
              </B2BField>

              <B2BField
                id={`${contenidoId}-vencimiento`}
                label="Vence (opcional)"
                help="Con la obra en ejecución, el inicio avisa 15 días antes."
              >
                <B2BInput
                  type="date"
                  value={tramite.fechaVencimiento ?? ""}
                  onChange={(e) =>
                    onActualizar(tramite.id, "fechaVencimiento", e.target.value)
                  }
                />
              </B2BField>

              <B2BField
                id={`${contenidoId}-notas`}
                label="Registro de observaciones"
                className="@md:col-span-2 @3xl:col-span-3"
              >
                <textarea aria-label="Detalle de documentos faltantes, actas de inspección, profesionales a cargo..."
                  value={tramite.notas}
                  onChange={(e) =>
                    onActualizar(tramite.id, "notas", e.target.value)
                  }
                  rows={3}
                  placeholder="Detalle de documentos faltantes, actas de inspección, profesionales a cargo..."
                  className={ESTILO_TEXTO_LARGO}
                />
              </B2BField>

              <div className="@md:col-span-2 @3xl:col-span-3 flex justify-end">
                <B2BButton
                  variant="ghost"
                  tamano="sm"
                  icon={Trash2}
                  onClick={() => onEliminar(tramite.id)}
                  className="text-[var(--status-error)] hover:bg-[color-mix(in_srgb,var(--status-error)_10%,transparent)]"
                >
                  Eliminar expediente
                </B2BButton>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  );
}
