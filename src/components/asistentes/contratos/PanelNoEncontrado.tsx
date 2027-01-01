"use client";
import { B2BButton } from "@/components/b2b/B2BButton";

import { useState } from "react";
import { Eye } from "lucide-react";
import { B2BPanel } from "@/components/b2b";
import { CATEGORIAS_RIESGO, ETIQUETA_CATEGORIA } from "@/lib/domain/asistentes/contratos/constantes";
import type { DocumentoRevision, NoEncontradoContrato } from "@/lib/domain/asistentes/contratos/tipos";
import { botonMiniClase } from "./estilos";
import { VisorPaginaContrato } from "./VisorPaginaContrato";

interface Props {
  noEncontrado: NoEncontradoContrato[];
  documentos: DocumentoRevision[];
  proyectoId: string;
  revisionId: string;
  parcial: boolean;
}

function Aparicion({ a, documentos, proyectoId, revisionId }: { a: NoEncontradoContrato["posiblesApariciones"][number]; documentos: DocumentoRevision[]; proyectoId: string; revisionId: string }) {
  const [ver, setVer] = useState(false);
  const palabra = documentos.find((d) => d.id === a.documentoId)?.origen === "texto" ? "sección" : "p.";
  return (
    <li>
      <B2BButton type="button" className={botonMiniClase} onClick={() => setVer((v) => !v)} aria-expanded={ver}>
        <Eye size={14} aria-hidden /> {a.documento}, {palabra} {a.pagina}
      </B2BButton>
      {ver && <VisorPaginaContrato proyectoId={proyectoId} revisionId={revisionId} documentoId={a.documentoId} pagina={a.pagina} />}
    </li>
  );
}

/** Lo que el asistente declara «no está en el documento». Nada se rellena ni se supone. */
export function PanelNoEncontrado({ noEncontrado, documentos, proyectoId, revisionId, parcial }: Props) {
  if (noEncontrado.length === 0) {
    return (
      <B2BPanel relleno="normal" vacio className="text-center">
        <p className="text-caption leading-relaxed text-[var(--text-secondary)]">El asistente encontró todos los temas de la lista de revisión en los documentos entregados.</p>
      </B2BPanel>
    );
  }
  return (
    <div className="space-y-4">
      <p className="text-caption leading-relaxed text-[var(--text-secondary)]">
        Temas de la lista de revisión que el asistente <strong>no halló</strong> en los documentos analizados. «No está» no significa «no aplica»: si afecta tu oferta, conviene formular una consulta.
        {parcial && " Como solo se analizó una selección de páginas, esto vale solo para esas páginas."}
      </p>
      {CATEGORIAS_RIESGO.filter((c) => noEncontrado.some((n) => n.categoria === c)).map((cat) => (
        <section key={cat} aria-label={ETIQUETA_CATEGORIA[cat]}>
          <h3 className="mb-2 font-mono text-caption font-bold uppercase tracking-widest text-[var(--text-secondary)]">{ETIQUETA_CATEGORIA[cat]}</h3>
          <ul className="space-y-2">
            {noEncontrado
              .filter((n) => n.categoria === cat)
              .map((n, i) => (
                <li key={`${cat}-${i}`} className="min-w-0 border border-dashed border-[var(--border-default)] bg-[var(--bg-surface)] p-4">
                  <p className="break-words text-caption font-semibold text-[var(--text-primary)]">No está en el documento: {n.tema}</p>
                  <p className="mt-2 break-words text-caption leading-relaxed text-[var(--text-secondary)]">{n.detalle}</p>
                  {n.posiblesApariciones.length > 0 && (
                    <div className="mt-2">
                      <p className="text-caption leading-relaxed text-[var(--status-error)]">
                        Ojo: hay páginas que mencionan términos de este tema. Revísalas antes de darlo por ausente.
                      </p>
                      <ul className="mt-2 flex flex-wrap gap-2">
                        {n.posiblesApariciones.map((a) => (
                          <Aparicion key={`${a.documentoId}-${a.pagina}`} a={a} documentos={documentos} proyectoId={proyectoId} revisionId={revisionId} />
                        ))}
                      </ul>
                    </div>
                  )}
                </li>
              ))}
          </ul>
        </section>
      ))}
    </div>
  );
}
