"use client";
import { B2BButton } from "@/components/b2b/B2BButton";

import { motion } from "framer-motion";
import { Check, RotateCcw, Trash2 } from "lucide-react";
import { B2BBadge, B2BPanel } from "@/components/b2b";
import { ETIQUETA_ESTADO_RIESGO } from "@/lib/domain/asistentes/contratos/constantes";
import type { ConflictoContrato, DocumentoRevision } from "@/lib/domain/asistentes/contratos/tipos";
import { ChipSeveridad } from "./ChipSeveridad";
import { CitaContrato } from "./CitaContrato";
import { botonMiniClase } from "./estilos";

interface Props {
  conflictos: ConflictoContrato[];
  documentos: DocumentoRevision[];
  proyectoId: string;
  revisionId: string;
  editable: boolean;
  trabajando: boolean;
  onCambiar: (id: string, estado: "pendiente" | "revisado" | "descartado") => Promise<unknown>;
}

/** Contradicciones entre documentos: siempre con la cita de AMBOS lados. */
export function PanelConflictos({ conflictos, documentos, proyectoId, revisionId, editable, trabajando, onCambiar }: Props) {
  if (conflictos.length === 0) {
    return (
      <B2BPanel relleno="normal" vacio className="text-center">
        <p className="font-mono text-caption font-bold uppercase tracking-[0.14em] text-[var(--text-secondary)]">Sin conflictos detectados</p>
        <p className="mx-auto mt-2 max-w-xl text-caption leading-relaxed text-[var(--text-secondary)]">
          El asistente no encontró contradicciones entre los documentos entregados. Eso no garantiza que no existan: una adenda o una respuesta a consulta que falte en la revisión no se puede comparar.
        </p>
      </B2BPanel>
    );
  }
  return (
    <ul className="space-y-4">
      {conflictos.map((c) => {
        const descartado = c.estado === "descartado";
        return (
          <motion.li
            key={c.id}
            layout
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: descartado ? 0.65 : 1, y: 0 }}
            transition={{ duration: 0.175 }}
            className="min-w-0 border border-[var(--border-default)] bg-[var(--bg-surface)] p-4 @md:p-4"
            aria-label={`Conflicto: ${c.tema}`}
          >
            <div className="flex flex-wrap items-center gap-2">
              <ChipSeveridad severidad={c.severidad} />
              <B2BBadge>{c.entreDocumentos ? "Entre documentos" : "Dentro de un documento"}</B2BBadge>
              <B2BBadge tono={c.estado === "revisado" ? "ok" : "neutro"}>{ETIQUETA_ESTADO_RIESGO[c.estado]}</B2BBadge>
              {(!c.citaA.verificada || !c.citaB.verificada) && <B2BBadge tono="alerta">Cita no verificada</B2BBadge>}
            </div>
            <h3 className="mt-2 break-words font-display text-cuerpo font-semibold text-[var(--text-primary)]">{c.tema}</h3>
            <p className="mt-2 break-words text-caption leading-relaxed text-[var(--text-primary)]">{c.descripcion}</p>
            <div className="mt-4 grid gap-4 @2xl:grid-cols-2">
              <CitaContrato cita={c.citaA} documentos={documentos} proyectoId={proyectoId} revisionId={revisionId} rotulo="Lado A" />
              <CitaContrato cita={c.citaB} documentos={documentos} proyectoId={proyectoId} revisionId={revisionId} rotulo="Lado B" />
            </div>
            {c.accionSugerida && (
              <p className="mt-4 break-words text-caption leading-relaxed text-[var(--text-primary)]">
                <span className="font-mono text-caption font-bold uppercase tracking-widest text-[var(--text-muted)]">Acción sugerida · </span>
                {c.accionSugerida}
              </p>
            )}
            {editable && (
              <div className="mt-4 flex flex-wrap gap-2 border-t border-[var(--border-subtle)] pt-4">
                {descartado ? (
                  <B2BButton type="button" className={botonMiniClase} disabled={trabajando} onClick={() => onCambiar(c.id, "pendiente")}>
                    <RotateCcw size={14} aria-hidden /> Restaurar
                  </B2BButton>
                ) : (
                  <>
                    <B2BButton type="button" className={botonMiniClase} disabled={trabajando || c.estado === "revisado"} onClick={() => onCambiar(c.id, "revisado")}>
                      <Check size={14} aria-hidden /> Marcar revisado
                    </B2BButton>
                    <B2BButton type="button" className={botonMiniClase} disabled={trabajando} onClick={() => onCambiar(c.id, "descartado")}>
                      <Trash2 size={14} aria-hidden /> Descartar
                    </B2BButton>
                  </>
                )}
              </div>
            )}
          </motion.li>
        );
      })}
    </ul>
  );
}
