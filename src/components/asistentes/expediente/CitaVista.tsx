"use client";

import { useState } from "react";
import { Eye } from "lucide-react";
import type { CitaVerificada } from "@/lib/ai/asistentes/citas";
import { razonNoVerificada, textoParaMostrar } from "@/lib/domain/asistentes/expediente/presentacion";
import { B2BBadge } from "@/components/b2b";
import { botonSecundarioClase } from "./estilos";
import { VisorPagina } from "./VisorPagina";

/**
 * Una cita del asistente con su extracto y su estado. Una cita que el servidor
 * no pudo comprobar se muestra SIEMPRE, marcada «No verificada» y con la razón.
 */
export function CitaVista({ cita, proyectoId }: { cita: CitaVerificada; proyectoId: string }) {
  const [verPagina, setVerPagina] = useState<number | null>(null);
  const razon = razonNoVerificada(cita);
  const alternativa = !cita.verificada && cita.paginaEncontrada ? cita.paginaEncontrada : null;

  const alternar = (n: number) => setVerPagina((actual) => (actual === n ? null : n));

  return (
    <figure
      className="min-w-0 border-l-2 bg-[var(--bg-base)] p-4"
      style={{ borderColor: cita.verificada ? "var(--text-primary)" : "var(--status-error)" }}
    >
      <div className="flex flex-wrap items-center gap-x-2 gap-y-2">
        <B2BBadge tono={cita.verificada ? "ok" : "alerta"}>{cita.verificada ? "Verificada" : "No verificada"}</B2BBadge>
        <figcaption className="min-w-0 break-words font-mono text-caption font-bold uppercase tracking-wider text-[var(--text-secondary)]">
          {cita.documento} · p. {cita.pagina}
        </figcaption>
      </div>
      <blockquote className="mt-2 break-words text-caption leading-relaxed text-[var(--text-primary)]">
        «{textoParaMostrar(cita)}»
      </blockquote>
      {razon && <p className="mt-2 text-caption leading-relaxed text-[var(--status-error)]">{razon}</p>}
      {!cita.verificada && (
        <p className="mt-2 text-caption text-[var(--text-muted)]">Esto es lo que citó el asistente; el servidor no pudo comprobarlo en el documento.</p>
      )}
      <div className="mt-2 flex flex-wrap gap-2">
        <button type="button" className={botonSecundarioClase} onClick={() => alternar(cita.pagina)} aria-expanded={verPagina === cita.pagina}>
          <Eye size={14} aria-hidden /> {verPagina === cita.pagina ? "Ocultar" : "Ver"} página {cita.pagina}
        </button>
        {alternativa && (
          <button type="button" className={botonSecundarioClase} onClick={() => alternar(alternativa)} aria-expanded={verPagina === alternativa}>
            <Eye size={14} aria-hidden /> {verPagina === alternativa ? "Ocultar" : "Ver"} página {alternativa}
          </button>
        )}
      </div>
      {verPagina !== null && (
        <VisorPagina
          proyectoId={proyectoId}
          documentoId={cita.documentoId}
          pagina={verPagina}
          extracto={cita.verificada && verPagina === cita.pagina ? cita.extracto : alternativa === verPagina ? cita.extracto ?? cita.cita : undefined}
        />
      )}
    </figure>
  );
}
