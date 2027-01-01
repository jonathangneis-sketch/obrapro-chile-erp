"use client";

import { mensajeErrorUsuario } from "@/lib/utils/mensajeError";
import { useEffect, useState } from "react";
import { Loader2 } from "lucide-react";
import { localizarExtracto } from "@/lib/domain/asistentes/contratos/presentacion";
import { contratosApi, type PaginaContratoJSON } from "@/lib/services/asistentes/contratosClient";
import { errorClase } from "./estilos";
import { B2BPanel } from "@/components/b2b/B2BPanel";

/**
 * Texto de una página guardada de la revisión («ver página»). Si se conoce el
 * extracto y aparece tal cual, se resalta; si no, se muestra la página sin
 * resaltar (nunca un resaltado inventado).
 */
export function VisorPaginaContrato({
  proyectoId,
  revisionId,
  documentoId,
  pagina,
  extracto,
}: {
  proyectoId: string;
  revisionId: string;
  documentoId: string;
  pagina: number;
  extracto?: string;
}) {
  // El resultado lleva la clave de lo que se pidió: si cambia la página, el resultado viejo deja de aplicar.
  const clave = `${revisionId}/${documentoId}/${pagina}`;
  const [resultado, setResultado] = useState<{ clave: string; datos?: PaginaContratoJSON; error?: string } | null>(null);
  const vigente = resultado?.clave === clave ? resultado : null;

  useEffect(() => {
    let cancelado = false;
    contratosApi
      .verPagina(proyectoId, revisionId, documentoId, pagina)
      .then((d) => !cancelado && setResultado({ clave, datos: d }))
      .catch((e: unknown) => {
        if (cancelado) return;
        const status = (e as { status?: number }).status;
        setResultado({
          clave,
          error:
            status === 404 || status === 400
              ? "No se encontró esa página: el documento ya no está en la revisión o la página no existe."
              : mensajeErrorUsuario(e, "No se pudo cargar la página."),
        });
      });
    return () => {
      cancelado = true;
    };
  }, [proyectoId, revisionId, documentoId, pagina, clave]);

  if (vigente?.error) return <p className={`${errorClase} mt-2`}>{vigente.error}</p>;
  const datos = vigente?.datos;
  if (!datos) {
    return (
      <p className="mt-2 flex items-center gap-2 text-caption text-[var(--text-muted)]" role="status">
        <Loader2 size={14} className="animate-spin" aria-hidden /> Cargando página…
      </p>
    );
  }

  const rango = extracto ? localizarExtracto(datos.texto, extracto) : null;
  return (
    <B2BPanel className="mt-2">
      <p className="border-b border-[var(--border-default)] px-4 py-2 font-mono text-caption font-bold uppercase tracking-widest text-[var(--text-muted)]">
        {datos.documento} · {datos.origen === "texto" ? "sección" : "página"} {datos.pagina} de {datos.totalPaginas}
      </p>
      <pre className="max-h-72 overflow-y-auto whitespace-pre-wrap break-words px-4 py-2 font-sans text-caption leading-relaxed text-[var(--text-primary)]">
        {rango ? (
          <>
            {datos.texto.slice(0, rango.inicio)}
            <mark className="bg-[var(--bg-elevated)] text-[var(--text-primary)] underline decoration-[var(--primary)] decoration-2 underline-offset-2">
              {datos.texto.slice(rango.inicio, rango.fin)}
            </mark>
            {datos.texto.slice(rango.fin)}
          </>
        ) : (
          datos.texto
        )}
      </pre>
    </B2BPanel>
  );
}
