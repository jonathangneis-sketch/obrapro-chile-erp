"use client";
import { B2BButton } from "@/components/b2b/B2BButton";

import { useState } from "react";
import { ArrowLeft, Pencil } from "lucide-react";
import { B2BBadge } from "@/components/b2b";
import { AVISO_IA } from "@/lib/ai/asistentes/tipos";
import type { useRevisorContratos } from "@/hooks/asistentes/useRevisorContratos";
import { contarNoVerificadasVigentes } from "@/lib/domain/asistentes/contratos/verificacion";
import { BarraAnalisis } from "./BarraAnalisis";
import { BarraEstadoInforme } from "./BarraEstadoInforme";
import { avisoClase, botonMiniClase, botonPrimarioClase, botonSecundarioClase, errorClase, inputClase } from "./estilos";
import { ListaRiesgos } from "./ListaRiesgos";
import { PanelConflictos } from "./PanelConflictos";
import { PanelDocumentos } from "./PanelDocumentos";
import { PanelImpacto } from "./PanelImpacto";
import { PanelNoEncontrado } from "./PanelNoEncontrado";
import { ResumenAnalisis } from "./ResumenAnalisis";

type Estado = ReturnType<typeof useRevisorContratos>;
type Pestana = "documentos" | "riesgos" | "conflictos" | "impacto" | "no_encontrado";

function TituloEditable({ titulo, editable, trabajando, onGuardar }: { titulo: string; editable: boolean; trabajando: boolean; onGuardar: (t: string) => Promise<unknown> }) {
  const [editando, setEditando] = useState(false);
  const [valor, setValor] = useState(titulo);
  if (!editando) {
    return (
      <div className="flex min-w-0 flex-wrap items-center gap-2">
        <h2 className="min-w-0 break-words font-display text-titulo font-semibold leading-tight text-[var(--text-primary)]">{titulo}</h2>
        {editable && (
          <B2BButton type="button" className={botonMiniClase} onClick={() => { setValor(titulo); setEditando(true); }} aria-label="Cambiar el nombre de la revisión">
            <Pencil size={14} aria-hidden /> Renombrar
          </B2BButton>
        )}
      </div>
    );
  }
  return (
    <form
      className="flex flex-col gap-2 @md:flex-row"
      onSubmit={async (e) => {
        e.preventDefault();
        if (!valor.trim()) return;
        const r = await onGuardar(valor.trim());
        if (r !== null) setEditando(false);
      }}
    >
      <input className={inputClase} value={valor} maxLength={160} onChange={(e) => setValor(e.target.value)} aria-label="Nombre de la revisión" autoFocus />
      <div className="flex gap-2">
        <B2BButton type="submit" className={botonPrimarioClase} disabled={trabajando || !valor.trim()}>Guardar</B2BButton>
        <B2BButton type="button" className={botonSecundarioClase} onClick={() => setEditando(false)}>Cancelar</B2BButton>
      </div>
    </form>
  );
}

export function RevisionDetalle({ proyectoId, x }: { proyectoId: string; x: Estado }) {
  const rev = x.actual;
  const [pestana, setPestana] = useState<Pestana | null>(null);
  const [generandoPdf, setGenerandoPdf] = useState(false);
  if (!rev) return null;

  const emitido = rev.estado === "emitido";
  const editable = !emitido;
  const analizada = rev.analizada;
  const incluidos = rev.documentos.filter((d) => !d.excluido);
  const subiendo = x.subidas.some((s) => s.estado === "en_cola" || s.estado === "subiendo" || s.estado === "procesando");
  const noVerificadas = analizada ? contarNoVerificadasVigentes(rev) : 0;

  let motivoBloqueo: string | null = null;
  if (rev.documentos.length === 0) motivoBloqueo = "Agrega al menos un documento para poder analizar.";
  else if (incluidos.length === 0) motivoBloqueo = "Ningún documento tiene texto extraíble (PDF escaneados: requieren OCR). Sube una versión con texto seleccionable.";
  else if (subiendo) motivoBloqueo = "Espera a que terminen las subidas.";

  const conflictosVigentes = (rev.conflictos ?? []).filter((c) => c.estado !== "descartado").length;
  const riesgosVigentes = (rev.riesgos ?? []).filter((r) => r.estado !== "descartado").length;

  const pestanas: Array<{ id: Pestana; etiqueta: string }> = [
    { id: "documentos", etiqueta: `Documentos (${rev.documentos.length})` },
    ...(analizada
      ? ([
          { id: "riesgos", etiqueta: `Riesgos (${riesgosVigentes})` },
          { id: "conflictos", etiqueta: `Conflictos (${conflictosVigentes})` },
          { id: "impacto", etiqueta: "Impacto" },
          { id: "no_encontrado", etiqueta: `No está (${(rev.noEncontrado ?? []).length})` },
        ] as Array<{ id: Pestana; etiqueta: string }>)
      : []),
  ];
  const activa: Pestana = pestana && pestanas.some((p) => p.id === pestana) ? pestana : analizada ? "riesgos" : "documentos";
  const parcial = rev.cobertura?.metodo === "seleccion_relevante";

  return (
    <div className="space-y-6">
      <div className="space-y-4">
        <B2BButton type="button" className={botonMiniClase} onClick={() => void x.cerrar()}>
          <ArrowLeft size={14} aria-hidden /> Todas las revisiones
        </B2BButton>
        <TituloEditable titulo={rev.titulo} editable={editable} trabajando={x.trabajando} onGuardar={x.renombrar} />
        <div className="flex flex-wrap items-center gap-2">
          <B2BBadge tono={rev.estado === "borrador" ? "neutro" : "ok"}>{rev.estado === "borrador" ? "Borrador" : rev.estado === "revisado" ? "Revisado" : "Emitido"}</B2BBadge>
          {rev.desactualizada && <B2BBadge tono="alerta">Análisis desactualizado</B2BBadge>}
        </div>
      </div>

      <p className={avisoClase} role="note">
        {AVISO_IA}
      </p>

      {x.errorAccion && (
        <p className={errorClase} role="alert">
          {x.errorAccion}
        </p>
      )}
      {x.avisoAnalisis && (
        <p className={avisoClase} role="status">
          {x.avisoAnalisis}
        </p>
      )}

      <BarraAnalisis
        analizada={analizada}
        desactualizada={rev.desactualizada}
        analizando={x.analizando}
        puedeAnalizar={incluidos.length > 0 && !subiendo}
        motivoBloqueo={motivoBloqueo}
        emitido={emitido}
        cuota={x.cuota}
        onAnalizar={(forzar) => void x.analizar(forzar)}
      />

      {analizada && <ResumenAnalisis revision={rev} />}

      <div role="tablist" aria-label="Secciones de la revisión" className="grid grid-cols-2 gap-2 border border-[var(--text-primary)] bg-[var(--bg-surface)] p-1 @md:grid-cols-3 @2xl:flex">
        {pestanas.map(({ id, etiqueta }) => {
          const sel = activa === id;
          return (
            <B2BButton
              key={id}
              type="button"
              role="tab"
              id={`rc-tab-${id}`}
              aria-selected={sel}
              aria-controls={`rc-panel-${id}`}
              onClick={() => setPestana(id)}
              className={`relative min-h-11 min-w-0 flex-1 truncate px-2 font-mono text-caption font-bold uppercase tracking-widest transition-colors @2xl:px-4 ${
                sel ? "bg-[var(--ink)] text-[var(--bg-surface)]" : "text-[var(--text-secondary)] hover:bg-[var(--bg-elevated)] hover:text-[var(--text-primary)]"
              }`}
            >
              {etiqueta}
              {sel && <span className="absolute inset-x-0 bottom-0 h-0.5 bg-[var(--primary)]" aria-hidden />}
            </B2BButton>
          );
        })}
      </div>

      <div role="tabpanel" id={`rc-panel-${activa}`} aria-labelledby={`rc-tab-${activa}`}>
        {activa === "documentos" && (
          <PanelDocumentos
            documentos={rev.documentos}
            subidas={x.subidas}
            editable={editable}
            trabajando={x.trabajando}
            onSubir={x.subir}
            onQuitar={x.quitarDocumento}
            onDescartarSubida={x.descartarSubida}
          />
        )}
        {activa === "riesgos" && (
          <ListaRiesgos
            riesgos={rev.riesgos ?? []}
            penalidades={rev.penalidades ?? []}
            documentos={rev.documentos}
            proyectoId={proyectoId}
            revisionId={rev.id}
            editable={editable}
            trabajando={x.trabajando}
            onCambiar={x.editarRiesgo}
          />
        )}
        {activa === "conflictos" && (
          <PanelConflictos
            conflictos={rev.conflictos ?? []}
            documentos={rev.documentos}
            proyectoId={proyectoId}
            revisionId={rev.id}
            editable={editable}
            trabajando={x.trabajando}
            onCambiar={x.editarConflicto}
          />
        )}
        {activa === "impacto" && (
          <PanelImpacto
            penalidades={rev.penalidades ?? []}
            impacto={rev.impacto}
            datosContrato={rev.datosContrato}
            documentos={rev.documentos}
            proyectoId={proyectoId}
            revisionId={rev.id}
          />
        )}
        {activa === "no_encontrado" && (
          <PanelNoEncontrado noEncontrado={rev.noEncontrado ?? []} documentos={rev.documentos} proyectoId={proyectoId} revisionId={rev.id} parcial={parcial} />
        )}
      </div>

      <BarraEstadoInforme
        estado={rev.estado}
        analizada={analizada}
        desactualizada={rev.desactualizada}
        noVerificadas={noVerificadas}
        trabajando={x.trabajando}
        generandoPdf={generandoPdf}
        onEstado={x.cambiarEstado}
        onInforme={async () => {
          setGenerandoPdf(true);
          try {
            await x.abrirInforme();
          } finally {
            setGenerandoPdf(false);
          }
        }}
      />
    </div>
  );
}
