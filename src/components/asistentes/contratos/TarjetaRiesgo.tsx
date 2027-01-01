"use client";
import { B2BButton } from "@/components/b2b/B2BButton";

import { useState } from "react";
import { motion } from "framer-motion";
import { Check, Pencil, RotateCcw, Trash2 } from "lucide-react";
import { B2BBadge } from "@/components/b2b";
import {
  ETIQUETA_CATEGORIA,
  ETIQUETA_ESTADO_RIESGO,
  ETIQUETA_SEVERIDAD,
  ETIQUETA_TIPO_IMPACTO,
  SEVERIDADES,
  type Severidad,
} from "@/lib/domain/asistentes/contratos/constantes";
import type { CambiosRiesgo } from "@/lib/domain/asistentes/contratos/edicion";
import { formatearMonto } from "@/lib/domain/asistentes/contratos/presentacion";
import type { DocumentoRevision, PenalidadContrato, RiesgoContrato } from "@/lib/domain/asistentes/contratos/tipos";
import { ChipSeveridad } from "./ChipSeveridad";
import { CitaContrato } from "./CitaContrato";
import { botonMiniClase, botonPrimarioClase, botonSecundarioClase, etiquetaClase, inputClase } from "./estilos";

interface Props {
  riesgo: RiesgoContrato;
  penalidad?: PenalidadContrato;
  documentos: DocumentoRevision[];
  proyectoId: string;
  revisionId: string;
  editable: boolean;
  trabajando: boolean;
  onCambiar: (id: string, cambios: CambiosRiesgo) => Promise<unknown>;
}

/** Una línea con el impacto que CALCULÓ el código, o el motivo por el que no se pudo. */
function ImpactoCalculado({ p }: { p: PenalidadContrato }) {
  const i = p.impacto;
  if (i.estado === "unidad_no_determinada" && i.unidad === null) {
    return <>Unidad no determinada: el texto no deja claro si el monto está en pesos, UF u otra unidad; no se calcula en dinero.</>;
  }
  const partes: string[] = [];
  if (i.topeMonto !== null && i.unidad !== null) partes.push(`tope ${formatearMonto(i.topeMonto, i.unidad)}`);
  else if (i.topePorcentaje !== null) partes.push(`tope ${i.topePorcentaje.toLocaleString("es-CL")} % de la base`);
  else if (i.topeMonto === null && i.estado === "calculado") partes.push("sin tope declarado");
  if (i.diasHastaTope !== null) partes.push(`se alcanza a los ${i.diasHastaTope} días de atraso`);
  if (i.montoPorPeriodo !== null && i.unidad !== null && i.periodoDias === 1) partes.push(`${formatearMonto(i.montoPorPeriodo, i.unidad)} por día`);
  if (partes.length === 0) return <>No hay datos suficientes para calcular el monto (ver «Impacto en dinero y plazo»).</>;
  return (
    <>
      {partes.join(" · ")}
      {!p.incluidaEnTotales ? " (fuera de los totales: " + (p.motivoExclusion ?? "cita no respaldada").toLowerCase() + ")" : ""}.
    </>
  );
}

export function TarjetaRiesgo({ riesgo, penalidad, documentos, proyectoId, revisionId, editable, trabajando, onCambiar }: Props) {
  const [editando, setEditando] = useState(false);
  const [titulo, setTitulo] = useState(riesgo.titulo);
  const [descripcion, setDescripcion] = useState(riesgo.descripcion);
  const [accion, setAccion] = useState(riesgo.accionSugerida);
  const [severidad, setSeveridad] = useState<Severidad>(riesgo.severidad);
  const [nota, setNota] = useState(riesgo.nota ?? "");
  const descartado = riesgo.estado === "descartado";

  const abrirEdicion = () => {
    setTitulo(riesgo.titulo);
    setDescripcion(riesgo.descripcion);
    setAccion(riesgo.accionSugerida);
    setSeveridad(riesgo.severidad);
    setNota(riesgo.nota ?? "");
    setEditando(true);
  };

  const guardar = async (e: React.FormEvent) => {
    e.preventDefault();
    const cambios: CambiosRiesgo = {};
    if (titulo.trim() && titulo.trim() !== riesgo.titulo) cambios.titulo = titulo.trim();
    if (descripcion.trim() && descripcion.trim() !== riesgo.descripcion) cambios.descripcion = descripcion.trim();
    if (accion.trim() !== riesgo.accionSugerida) cambios.accionSugerida = accion.trim();
    if (severidad !== riesgo.severidad) cambios.severidad = severidad;
    if (nota.trim() !== (riesgo.nota ?? "")) cambios.nota = nota.trim();
    if (Object.keys(cambios).length > 0) {
      const r = await onCambiar(riesgo.id, cambios);
      if (r === null) return; // el error ya se muestra arriba; se deja el formulario abierto
    }
    setEditando(false);
  };

  return (
    <motion.li
      layout
      initial={{ opacity: 0, y: 6 }}
      animate={{ opacity: descartado ? 0.65 : 1, y: 0 }}
      transition={{ duration: 0.175 }}
      className="min-w-0 border border-[var(--border-default)] bg-[var(--bg-surface)] p-4 @md:p-4"
      aria-label={`Riesgo: ${riesgo.titulo}`}
    >
      <div className="flex flex-wrap items-center gap-2">
        <ChipSeveridad severidad={riesgo.severidad} />
        <B2BBadge>{ETIQUETA_CATEGORIA[riesgo.categoria]}</B2BBadge>
        <B2BBadge tono={riesgo.estado === "revisado" ? "ok" : "neutro"}>{ETIQUETA_ESTADO_RIESGO[riesgo.estado]}</B2BBadge>
        {riesgo.editado && <B2BBadge>Editado</B2BBadge>}
        {!riesgo.cita.verificada && <B2BBadge tono="alerta">Cita no verificada</B2BBadge>}
      </div>

      {editando ? (
        <form onSubmit={guardar} className="mt-4 space-y-4" aria-label={`Editar riesgo ${riesgo.titulo}`}>
          <div>
            <label htmlFor={`t-${riesgo.id}`} className={etiquetaClase}>Título</label>
            <input id={`t-${riesgo.id}`} className={inputClase} value={titulo} maxLength={200} onChange={(e) => setTitulo(e.target.value)} />
          </div>
          <div>
            <label htmlFor={`d-${riesgo.id}`} className={etiquetaClase}>Descripción</label>
            <textarea id={`d-${riesgo.id}`} className={`${inputClase} min-h-24`} value={descripcion} maxLength={2000} onChange={(e) => setDescripcion(e.target.value)} />
          </div>
          <div>
            <label htmlFor={`a-${riesgo.id}`} className={etiquetaClase}>Acción sugerida</label>
            <textarea id={`a-${riesgo.id}`} className={`${inputClase} min-h-20`} value={accion} maxLength={1000} onChange={(e) => setAccion(e.target.value)} />
          </div>
          <div className="grid gap-4 @md:grid-cols-2">
            <div>
              <label htmlFor={`s-${riesgo.id}`} className={etiquetaClase}>Severidad</label>
              <select id={`s-${riesgo.id}`} className={inputClase} value={severidad} onChange={(e) => setSeveridad(e.target.value as Severidad)}>
                {SEVERIDADES.map((s) => (
                  <option key={s} value={s}>{ETIQUETA_SEVERIDAD[s]}</option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor={`n-${riesgo.id}`} className={etiquetaClase}>Nota propia</label>
              <input id={`n-${riesgo.id}`} className={inputClase} value={nota} maxLength={1000} onChange={(e) => setNota(e.target.value)} placeholder="Opcional" />
            </div>
          </div>
          <p className="text-caption leading-relaxed text-[var(--text-muted)]">
            La cita y su verificación no se pueden editar. Si la cita está mal, descarta este riesgo.
          </p>
          <div className="flex flex-wrap gap-2">
            <B2BButton type="submit" className={botonPrimarioClase} disabled={trabajando || !titulo.trim() || !descripcion.trim()}>
              Guardar cambios
            </B2BButton>
            <B2BButton type="button" className={botonSecundarioClase} onClick={() => setEditando(false)}>
              Cancelar
            </B2BButton>
          </div>
        </form>
      ) : (
        <>
          <h3 className="mt-2 break-words font-display text-cuerpo font-semibold leading-snug text-[var(--text-primary)]">{riesgo.titulo}</h3>
          <p className="mt-2 break-words font-mono text-caption font-bold uppercase tracking-wider text-[var(--text-secondary)]">{riesgo.clausula}</p>
          <p className="mt-2 break-words text-caption leading-relaxed text-[var(--text-primary)]">{riesgo.descripcion}</p>

          <dl className="mt-4 space-y-2 text-caption leading-relaxed">
            <div>
              <dt className="font-mono text-caption font-bold uppercase tracking-widest text-[var(--text-muted)]">{ETIQUETA_TIPO_IMPACTO[riesgo.impacto.tipo]}</dt>
              <dd className="break-words text-[var(--text-primary)]">
                {riesgo.impacto.descripcion || "—"}
                {penalidad && (
                  <span className="mt-2 block text-[var(--text-secondary)]">
                    Calculado por el sistema: <ImpactoCalculado p={penalidad} />
                  </span>
                )}
              </dd>
            </div>
            {riesgo.accionSugerida && (
              <div>
                <dt className="font-mono text-caption font-bold uppercase tracking-widest text-[var(--text-muted)]">Acción sugerida</dt>
                <dd className="break-words text-[var(--text-primary)]">{riesgo.accionSugerida}</dd>
              </div>
            )}
            {riesgo.nota && (
              <div>
                <dt className="font-mono text-caption font-bold uppercase tracking-widest text-[var(--text-muted)]">Nota</dt>
                <dd className="break-words text-[var(--text-primary)]">{riesgo.nota}</dd>
              </div>
            )}
            {riesgo.severidadOriginal && riesgo.severidadOriginal !== riesgo.severidad && (
              <p className="text-caption text-[var(--text-muted)]">Severidad original del asistente: {ETIQUETA_SEVERIDAD[riesgo.severidadOriginal].toLowerCase()}.</p>
            )}
          </dl>

          <div className="mt-4">
            <CitaContrato cita={riesgo.cita} documentos={documentos} proyectoId={proyectoId} revisionId={revisionId} />
          </div>

          {editable && (
            <div className="mt-4 flex flex-wrap gap-2 border-t border-[var(--border-subtle)] pt-4">
              {descartado ? (
                <B2BButton type="button" className={botonMiniClase} disabled={trabajando} onClick={() => onCambiar(riesgo.id, { estado: "pendiente" })}>
                  <RotateCcw size={14} aria-hidden /> Restaurar
                </B2BButton>
              ) : (
                <>
                  {riesgo.estado !== "revisado" && (
                    <B2BButton type="button" className={botonMiniClase} disabled={trabajando} onClick={() => onCambiar(riesgo.id, { estado: "revisado" })}>
                      <Check size={14} aria-hidden /> Marcar revisado
                    </B2BButton>
                  )}
                  {riesgo.estado === "revisado" && (
                    <B2BButton type="button" className={botonMiniClase} disabled={trabajando} onClick={() => onCambiar(riesgo.id, { estado: "pendiente" })}>
                      <RotateCcw size={14} aria-hidden /> Volver a pendiente
                    </B2BButton>
                  )}
                  <B2BButton type="button" className={botonMiniClase} disabled={trabajando} onClick={abrirEdicion}>
                    <Pencil size={14} aria-hidden /> Editar
                  </B2BButton>
                  <B2BButton type="button" className={botonMiniClase} disabled={trabajando} onClick={() => onCambiar(riesgo.id, { estado: "descartado" })}>
                    <Trash2 size={14} aria-hidden /> Descartar
                  </B2BButton>
                </>
              )}
            </div>
          )}
        </>
      )}
    </motion.li>
  );
}
