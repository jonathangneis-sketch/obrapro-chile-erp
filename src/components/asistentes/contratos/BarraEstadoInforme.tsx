"use client";
import { B2BButton } from "@/components/b2b/B2BButton";

import { useState } from "react";
import { FileDown, Loader2 } from "lucide-react";
import { B2BBadge, B2BPanel } from "@/components/b2b";
import type { EstadoAsistente } from "@/lib/ai/asistentes/tipos";
import { botonPrimarioClase, botonSecundarioClase } from "./estilos";

const TEXTO_ESTADO: Record<EstadoAsistente, string> = {
  borrador: "Borrador",
  revisado: "Revisado",
  emitido: "Emitido",
};

interface Props {
  estado: EstadoAsistente;
  analizada: boolean;
  desactualizada: boolean;
  noVerificadas: number;
  trabajando: boolean;
  generandoPdf: boolean;
  onEstado: (estado: EstadoAsistente, reconoce?: boolean) => Promise<unknown>;
  onInforme: () => void;
}

/** Estado del informe (borrador → revisado → emitido) y descarga del PDF. Pasar a «revisado» exige reconocer las citas no verificadas. */
export function BarraEstadoInforme({ estado, analizada, desactualizada, noVerificadas, trabajando, generandoPdf, onEstado, onInforme }: Props) {
  const [reconoce, setReconoce] = useState(false);
  const [confirmarEmitir, setConfirmarEmitir] = useState(false);
  const bloqueado = !analizada || desactualizada;

  return (
    <B2BPanel relleno="normal" className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <h3 className="font-display text-titulo font-semibold text-[var(--text-primary)]">Estado del informe</h3>
        <B2BBadge tono={estado === "borrador" ? "neutro" : "ok"}>{TEXTO_ESTADO[estado]}</B2BBadge>
      </div>
      <p className="text-caption leading-relaxed text-[var(--text-secondary)]">
        {estado === "borrador" && "Es un borrador generado con ayuda de IA. Revisa los riesgos y sus citas; cuando estés conforme, márcalo como revisado."}
        {estado === "revisado" && "Una persona revisó este informe. Puedes emitirlo (queda sin cambios) o volver a borrador para seguir editando."}
        {estado === "emitido" && "Informe emitido: ya no admite cambios. Para otra versión, crea una nueva revisión."}
      </p>

      {estado === "borrador" && analizada && (
        <div className="space-y-2">
          {noVerificadas > 0 && (
            <label className="flex min-h-11 cursor-pointer items-start gap-2 border border-[var(--status-error)] p-4 text-caption leading-relaxed text-[var(--text-primary)]">
              <input type="checkbox" className="mt-2 h-4 w-4 shrink-0 accent-[var(--ink)]" checked={reconoce} onChange={(e) => setReconoce(e.target.checked)} />
              <span>
                Hay <strong>{noVerificadas}</strong> cita(s) vigentes <strong>no verificadas</strong>. Las revisé en el documento original (o descarté esos riesgos) y quiero continuar.
              </span>
            </label>
          )}
          <B2BButton
            type="button"
            className={botonPrimarioClase}
            disabled={trabajando || bloqueado || (noVerificadas > 0 && !reconoce)}
            onClick={() => onEstado("revisado", noVerificadas > 0 ? reconoce : undefined)}
          >
            Marcar como revisado
          </B2BButton>
          {desactualizada && <p className="text-caption text-[var(--text-secondary)]">Actualiza el análisis antes de marcarlo como revisado.</p>}
        </div>
      )}

      {estado === "revisado" && (
        <div className="flex flex-wrap items-center gap-2">
          {confirmarEmitir ? (
            <div className="flex flex-wrap items-center gap-2" role="alertdialog" aria-label="Confirmar emisión">
              <span className="text-caption text-[var(--text-secondary)]">Emitir es definitivo: el informe queda sin cambios.</span>
              <B2BButton type="button" className={botonPrimarioClase} disabled={trabajando} onClick={() => onEstado("emitido")}>
                Sí, emitir
              </B2BButton>
              <B2BButton type="button" className={botonSecundarioClase} onClick={() => setConfirmarEmitir(false)}>
                Cancelar
              </B2BButton>
            </div>
          ) : (
            <>
              <B2BButton type="button" className={botonPrimarioClase} disabled={trabajando || bloqueado} onClick={() => setConfirmarEmitir(true)}>
                Emitir informe
              </B2BButton>
              <B2BButton type="button" className={botonSecundarioClase} disabled={trabajando} onClick={() => onEstado("borrador")}>
                Volver a borrador
              </B2BButton>
            </>
          )}
        </div>
      )}

      <div className="border-t border-[var(--border-subtle)] pt-4">
        <B2BButton type="button" className={botonSecundarioClase} disabled={generandoPdf || trabajando} onClick={onInforme}>
          {generandoPdf ? <Loader2 size={14} className="animate-spin" aria-hidden /> : <FileDown size={14} aria-hidden />}
          Informe PDF
        </B2BButton>
        <p className="mt-2 text-caption leading-relaxed text-[var(--text-muted)]">
          El PDF lleva la marca ObraPro, el logo de tu empresa, el aviso de IA y de que no es asesoría legal. Un borrador sale marcado como «no emitido».
        </p>
      </div>
    </B2BPanel>
  );
}
