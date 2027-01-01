"use client";

import { mensajeErrorUsuario } from "@/lib/utils/mensajeError";
import { useEffect, useState } from "react";
import { Loader2 } from "lucide-react";
import { localizarExtracto } from "@/lib/domain/asistentes/expediente/presentacion";
import { expedienteApi, type PaginaJSON } from "@/lib/services/asistentes/expedienteClient";
import { errorClase } from "./estilos";
import { B2BPanel } from "@/components/b2b/B2BPanel";

/**
 * Texto de una página guardada del expediente («ver página»). Si se conoce el
 * extracto de la cita y aparece tal cual, se resalta con `<mark>`.
 */
export function VisorPagina({
  proyectoId,
  documentoId,
  pagina,
  extracto,
}: {
  proyectoId: string;
  documentoId: string;
  pagina: number;
  extracto?: string;
}) {
  // El resultado lleva la clave de lo que se pidió: si cambia la página, el
  // resultado viejo deja de aplicar sin necesidad de reiniciar el estado.
  const clave = `${documentoId}/${pagina}`;
  const [resultado, setResultado] = useState<{ clave: string; datos?: PaginaJSON; error?: string } | null>(null);
  const vigente = resultado?.clave === clave ? resultado : null;
  const datos = vigente?.datos ?? null;
  const error = vigente?.error ?? null;

  useEffect(() => {
    let cancelado = false;
    expedienteApi
      .verPagina(proyectoId, documentoId, pagina)
      .then((d) => !cancelado && setResultado({ clave, datos: d }))
      .catch((e: unknown) => {
        if (cancelado) return;
        const status = (e as { status?: number }).status;
        setResultado({
          clave,
          error:
            status === 404
              ? "No se encontró esa página: el documento ya no está en la biblioteca o la página no tiene texto guardado."
              : mensajeErrorUsuario(e, "No se pudo cargar la página."),
        });
      });
    return () => {
      cancelado = true;
    };
  }, [proyectoId, documentoId, pagina, clave]);

  if (error) return <p className={`${errorClase} mt-2`}>{error}</p>;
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
        {datos.titulo} (v{datos.version}) · página {datos.pagina} de {datos.totalPaginas}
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
      {datos.recortada && (
        <p className="border-t border-[var(--border-default)] px-4 py-2 text-caption text-[var(--text-secondary)]">
          El texto de esta página era demasiado largo y se recortó al guardarlo.
        </p>
      )}
    </B2BPanel>
  );
}
