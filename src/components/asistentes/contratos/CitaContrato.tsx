"use client";
import { B2BButton } from "@/components/b2b/B2BButton";

import { useState } from "react";
import { Eye } from "lucide-react";
import { B2BBadge } from "@/components/b2b";
import { razonNoVerificada, textoDeCitaParaMostrar, ubicacionCita } from "@/lib/domain/asistentes/contratos/presentacion";
import type { CitaGuardada, DocumentoRevision } from "@/lib/domain/asistentes/contratos/tipos";
import { botonMiniClase } from "./estilos";
import { VisorPaginaContrato } from "./VisorPaginaContrato";

/**
 * Una cita del asistente con su extracto y su estado. Una cita que el servidor
 * no pudo comprobar se muestra SIEMPRE, marcada «No verificada» y con la razón:
 * nunca se oculta ni se presenta como cierta.
 */
export function CitaContrato({
  cita,
  documentos,
  proyectoId,
  revisionId,
  rotulo,
}: {
  cita: CitaGuardada;
  documentos: ReadonlyArray<DocumentoRevision>;
  proyectoId: string;
  revisionId: string;
  /** Texto corto sobre la cita (p. ej. «Lado A»). */
  rotulo?: string;
}) {
  const [verPagina, setVerPagina] = useState<number | null>(null);
  const razon = razonNoVerificada(cita);
  const alternativa = !cita.verificada && cita.paginaEncontrada ? cita.paginaEncontrada : null;
  const doc = documentos.find((d) => d.id === cita.documentoId);
  const palabraPagina = doc?.origen === "texto" ? "sección" : "página";
  const alternar = (n: number) => setVerPagina((actual) => (actual === n ? null : n));

  return (
    <figure
      className="min-w-0 border-l-2 bg-[var(--bg-base)] p-4"
      style={{ borderColor: cita.verificada ? "var(--text-primary)" : "var(--status-error)" }}
    >
      <div className="flex flex-wrap items-center gap-x-2 gap-y-2">
        {rotulo && <span className="font-mono text-caption font-bold uppercase tracking-widest text-[var(--text-secondary)]">{rotulo}</span>}
        <B2BBadge tono={cita.verificada ? "ok" : "alerta"}>{cita.verificada ? "Verificada" : "No verificada"}</B2BBadge>
        <figcaption className="min-w-0 break-words font-mono text-caption font-bold uppercase tracking-wider text-[var(--text-secondary)]">
          {ubicacionCita(cita, documentos)}
        </figcaption>
      </div>
      <blockquote className="mt-2 break-words text-caption leading-relaxed text-[var(--text-primary)]">«{textoDeCitaParaMostrar(cita)}»</blockquote>
      {razon && <p className="mt-2 text-caption leading-relaxed text-[var(--status-error)]">{razon}</p>}
      {!cita.verificada && (
        <p className="mt-2 text-caption text-[var(--text-muted)]">Esto es lo que citó el asistente; el servidor no pudo comprobarlo en el documento. Contrástalo con el original antes de usarlo.</p>
      )}
      <div className="mt-2 flex flex-wrap gap-2">
        <B2BButton type="button" className={botonMiniClase} onClick={() => alternar(cita.pagina)} aria-expanded={verPagina === cita.pagina}>
          <Eye size={14} aria-hidden /> {verPagina === cita.pagina ? "Ocultar" : "Ver"} {palabraPagina} {cita.pagina}
        </B2BButton>
        {alternativa && (
          <B2BButton type="button" className={botonMiniClase} onClick={() => alternar(alternativa)} aria-expanded={verPagina === alternativa}>
            <Eye size={14} aria-hidden /> {verPagina === alternativa ? "Ocultar" : "Ver"} {palabraPagina} {alternativa}
          </B2BButton>
        )}
      </div>
      {verPagina !== null && (
        <VisorPaginaContrato
          proyectoId={proyectoId}
          revisionId={revisionId}
          documentoId={cita.documentoId}
          pagina={verPagina}
          extracto={verPagina === cita.pagina && cita.verificada ? cita.extracto ?? cita.cita : verPagina === alternativa ? cita.cita : undefined}
        />
      )}
    </figure>
  );
}
