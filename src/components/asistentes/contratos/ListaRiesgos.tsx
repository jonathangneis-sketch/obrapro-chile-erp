"use client";
import { B2BButton } from "@/components/b2b/B2BButton";

import { useMemo, useState } from "react";
import { B2BPanel } from "@/components/b2b";
import {
  CATEGORIAS_RIESGO,
  ETIQUETA_CATEGORIA,
  ETIQUETA_SEVERIDAD,
  SEVERIDADES,
  type CategoriaRiesgo,
  type Severidad,
} from "@/lib/domain/asistentes/contratos/constantes";
import type { CambiosRiesgo } from "@/lib/domain/asistentes/contratos/edicion";
import { contarPorCategoria, contarPorSeveridad, filtrarRiesgos, ordenarRiesgos } from "@/lib/domain/asistentes/contratos/filtros";
import type { DocumentoRevision, PenalidadContrato, RiesgoContrato } from "@/lib/domain/asistentes/contratos/tipos";
import { etiquetaClase, inputClase } from "./estilos";
import { TarjetaRiesgo } from "./TarjetaRiesgo";

interface Props {
  riesgos: RiesgoContrato[];
  penalidades: PenalidadContrato[];
  documentos: DocumentoRevision[];
  proyectoId: string;
  revisionId: string;
  editable: boolean;
  trabajando: boolean;
  onCambiar: (id: string, cambios: CambiosRiesgo) => Promise<unknown>;
}

/** Riesgos con filtros por severidad y categoría (el filtrado y los conteos son funciones puras del dominio). */
export function ListaRiesgos({ riesgos, penalidades, documentos, proyectoId, revisionId, editable, trabajando, onCambiar }: Props) {
  const [severidad, setSeveridad] = useState<Severidad | "todas">("todas");
  const [categoria, setCategoria] = useState<CategoriaRiesgo | "todas">("todas");
  const [soloNoVerificados, setSoloNoVerificados] = useState(false);
  const [verDescartados, setVerDescartados] = useState(false);

  const porSeveridad = useMemo(() => contarPorSeveridad(riesgos), [riesgos]);
  const porCategoria = useMemo(() => contarPorCategoria(riesgos), [riesgos]);
  const vigentes = riesgos.filter((r) => r.estado !== "descartado").length;
  const descartados = riesgos.length - vigentes;
  const noVerificados = riesgos.filter((r) => r.estado !== "descartado" && !r.cita.verificada).length;

  const visibles = useMemo(
    () => ordenarRiesgos(filtrarRiesgos(riesgos, { severidad, categoria, soloNoVerificados, incluirDescartados: verDescartados })),
    [riesgos, severidad, categoria, soloNoVerificados, verDescartados],
  );

  if (riesgos.length === 0) {
    return (
      <B2BPanel relleno="normal" vacio className="text-center">
        <p className="font-mono text-[11px] font-bold uppercase tracking-[0.14em] text-[var(--text-secondary)]">El análisis no registra riesgos</p>
        <p className="mx-auto mt-2 max-w-xl text-[13px] leading-relaxed text-[var(--text-secondary)]">
          No encontró cláusulas riesgosas con cita en los documentos entregados. Revisa «No está en los documentos»: lo que el asistente no halló también es información.
        </p>
      </B2BPanel>
    );
  }

  const opciones: Array<{ valor: Severidad | "todas"; etiqueta: string; n: number }> = [
    { valor: "todas", etiqueta: "Todas", n: vigentes },
    ...SEVERIDADES.map((s) => ({ valor: s, etiqueta: ETIQUETA_SEVERIDAD[s], n: porSeveridad[s] })),
  ];

  return (
    <div className="space-y-4">
      <div className="space-y-3 border border-[var(--border-default)] bg-[var(--bg-surface)] p-3 @md:p-4" role="group" aria-label="Filtros de riesgos">
        <div>
          <span className={etiquetaClase} id="rc-filtro-sev">Severidad</span>
          <div className="grid grid-cols-4 gap-1 border border-[var(--text-primary)] bg-[var(--bg-surface)] p-1" role="radiogroup" aria-labelledby="rc-filtro-sev">
            {opciones.map((o) => (
              <B2BButton
                key={o.valor}
                type="button"
                role="radio"
                aria-checked={severidad === o.valor}
                onClick={() => setSeveridad(o.valor)}
                className={`min-h-11 min-w-0 px-1 font-mono text-[10px] font-bold uppercase tracking-wider transition-colors @md:px-3 ${
                  severidad === o.valor ? "bg-[var(--ink)] text-[var(--bg-surface)]" : "text-[var(--text-secondary)] hover:bg-[var(--bg-elevated)] hover:text-[var(--text-primary)]"
                }`}
              >
                {o.etiqueta} <span className="tabular-nums">({o.n})</span>
              </B2BButton>
            ))}
          </div>
        </div>
        <div className="grid gap-3 @md:grid-cols-[minmax(0,1fr)_auto] @md:items-end">
          <div>
            <label htmlFor="rc-filtro-cat" className={etiquetaClase}>Categoría</label>
            <select id="rc-filtro-cat" className={inputClase} value={categoria} onChange={(e) => setCategoria(e.target.value as CategoriaRiesgo | "todas")}>
              <option value="todas">Todas las categorías ({vigentes})</option>
              {CATEGORIAS_RIESGO.map((c) => (
                <option key={c} value={c}>
                  {ETIQUETA_CATEGORIA[c]} ({porCategoria[c] ?? 0})
                </option>
              ))}
            </select>
          </div>
          <div className="flex flex-col gap-1">
            <label className="flex min-h-11 cursor-pointer items-center gap-2 text-[13px] text-[var(--text-primary)]">
              <input type="checkbox" className="h-4 w-4 accent-[var(--ink)]" checked={soloNoVerificados} onChange={(e) => setSoloNoVerificados(e.target.checked)} />
              Solo con cita no verificada ({noVerificados})
            </label>
            {descartados > 0 && (
              <label className="flex min-h-11 cursor-pointer items-center gap-2 text-[13px] text-[var(--text-primary)]">
                <input type="checkbox" className="h-4 w-4 accent-[var(--ink)]" checked={verDescartados} onChange={(e) => setVerDescartados(e.target.checked)} />
                Mostrar descartados ({descartados})
              </label>
            )}
          </div>
        </div>
      </div>

      <p className="font-mono text-[10.5px] uppercase tracking-wider text-[var(--text-secondary)]" role="status" aria-live="polite">
        Mostrando {visibles.length} de {verDescartados ? riesgos.length : vigentes}
      </p>

      {visibles.length === 0 ? (
        <B2BPanel relleno="normal" vacio className="text-center">
          <p className="text-[13px] text-[var(--text-secondary)]">Ningún riesgo coincide con los filtros.</p>
        </B2BPanel>
      ) : (
        <ul className="space-y-3">
          {visibles.map((r) => (
            <TarjetaRiesgo
              key={r.id}
              riesgo={r}
              penalidad={r.impacto.penalidadId ? penalidades.find((p) => p.parametro.id === r.impacto.penalidadId) : undefined}
              documentos={documentos}
              proyectoId={proyectoId}
              revisionId={revisionId}
              editable={editable}
              trabajando={trabajando}
              onCambiar={onCambiar}
            />
          ))}
        </ul>
      )}
    </div>
  );
}
