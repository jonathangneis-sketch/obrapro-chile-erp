"use client";
import { B2BButton } from "@/components/b2b/B2BButton";

import { useState } from "react";
import { motion } from "framer-motion";
import { FilePlus2, Loader2, ScrollText, Trash2 } from "lucide-react";
import { B2BBadge, B2BPanel } from "@/components/b2b";
import type { ResumenRevision } from "@/lib/domain/asistentes/contratos/tipos";
import { AVISO_IA } from "@/lib/ai/asistentes/tipos";
import { avisoClase, botonMiniClase, botonPrimarioClase, errorClase, etiquetaClase, fechaLegible, inputClase, num } from "./estilos";

interface Props {
  revisiones: ResumenRevision[];
  trabajando: boolean;
  error: string | null;
  onCrear: (titulo: string) => Promise<unknown>;
  onAbrir: (id: string) => Promise<unknown>;
  onEliminar: (id: string) => Promise<unknown>;
}

function FilaRevision({ r, trabajando, onAbrir, onEliminar }: { r: ResumenRevision; trabajando: boolean; onAbrir: Props["onAbrir"]; onEliminar: Props["onEliminar"] }) {
  const [confirmar, setConfirmar] = useState(false);
  return (
    <motion.li layout initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.175 }} className="min-w-0 border border-[var(--border-default)] bg-[var(--bg-surface)] p-4 @md:p-4">
      <div className="flex min-w-0 items-start gap-4">
        <ScrollText size={20} className="mt-2 shrink-0 text-[var(--text-muted)]" aria-hidden />
        <div className="min-w-0 flex-1">
          <h3 className="break-words font-display text-cuerpo font-semibold leading-snug text-[var(--text-primary)]">{r.titulo}</h3>
          <div className="mt-2 flex flex-wrap items-center gap-2">
            <B2BBadge tono={r.estado === "borrador" ? "neutro" : "ok"}>{r.estado === "borrador" ? "Borrador" : r.estado === "revisado" ? "Revisado" : "Emitido"}</B2BBadge>
            <B2BBadge>{r.analizada ? "Analizada" : "Sin analizar"}</B2BBadge>
          </div>
          <p className="mt-2 font-mono text-caption uppercase tracking-wider text-[var(--text-secondary)]">
            {num(r.documentos)} {r.documentos === 1 ? "documento" : "documentos"}
            {r.analizada && ` · ${num(r.riesgos)} ${r.riesgos === 1 ? "riesgo" : "riesgos"}`} · {fechaLegible(r.actualizadoEn)}
          </p>
        </div>
      </div>
      <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-[var(--border-subtle)] pt-4">
        <B2BButton type="button" className={botonPrimarioClase} disabled={trabajando} onClick={() => void onAbrir(r.id)}>
          Abrir
        </B2BButton>
        {confirmar ? (
          <div className="flex flex-wrap items-center gap-2" role="alertdialog" aria-label={`Confirmar eliminación de ${r.titulo}`}>
            <span className="text-caption text-[var(--text-secondary)]">¿Eliminar la revisión y el texto guardado de sus documentos?</span>
            <B2BButton
              type="button"
              className={botonPrimarioClase}
              disabled={trabajando}
              onClick={async () => {
                await onEliminar(r.id);
                setConfirmar(false);
              }}
            >
              Sí, eliminar
            </B2BButton>
            <B2BButton type="button" className={botonMiniClase} onClick={() => setConfirmar(false)}>
              Cancelar
            </B2BButton>
          </div>
        ) : (
          <B2BButton type="button" className={botonMiniClase} disabled={trabajando} onClick={() => setConfirmar(true)}>
            <Trash2 size={14} aria-hidden /> Eliminar
          </B2BButton>
        )}
      </div>
    </motion.li>
  );
}

export function ListaRevisiones({ revisiones, trabajando, error, onCrear, onAbrir, onEliminar }: Props) {
  const [titulo, setTitulo] = useState("");

  const crear = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!titulo.trim()) return;
    const r = await onCrear(titulo.trim());
    if (r) setTitulo("");
  };

  return (
    <div className="space-y-6">
      <p className={avisoClase} role="note">
        {AVISO_IA}
      </p>

      <B2BPanel relleno="normal">
        <form onSubmit={crear} className="space-y-4" aria-label="Nueva revisión de contrato">
          <div>
            <h2 className="font-display text-titulo font-semibold text-[var(--text-primary)]">Nueva revisión</h2>
            <p className="mt-2 text-caption leading-relaxed text-[var(--text-secondary)]">
              Una revisión agrupa los documentos de una misma licitación o contrato (bases, TDR, contrato, expediente, adendas y respuestas a consultas) para revisarlos juntos.
            </p>
          </div>
          <div>
            <label htmlFor="rc-titulo" className={etiquetaClase}>
              Nombre de la revisión
            </label>
            <div className="flex flex-col gap-2 @md:flex-row">
              <input id="rc-titulo" className={inputClase} value={titulo} maxLength={160} onChange={(e) => setTitulo(e.target.value)} placeholder="Ej.: Licitación Hospital Regional — bases y adenda 1" disabled={trabajando} />
              <B2BButton type="submit" className={`${botonPrimarioClase} shrink-0`} disabled={trabajando || !titulo.trim()}>
                {trabajando ? <Loader2 size={14} className="animate-spin" aria-hidden /> : <FilePlus2 size={14} aria-hidden />}
                Crear revisión
              </B2BButton>
            </div>
          </div>
        </form>
      </B2BPanel>

      {error && (
        <p className={errorClase} role="alert">
          {error}
        </p>
      )}

      {revisiones.length === 0 ? (
        <B2BPanel relleno="amplio" vacio className="text-center">
          <p className="font-mono text-caption font-bold uppercase tracking-[0.14em] text-[var(--text-secondary)]">Aún no hay revisiones en esta obra</p>
          <p className="mx-auto mt-2 max-w-xl text-caption leading-relaxed text-[var(--text-secondary)]">
            Crea una revisión, sube los documentos y el asistente señalará los riesgos con la cláusula y la página donde están, y lo que los documentos no dicen.
          </p>
        </B2BPanel>
      ) : (
        <ul className="grid gap-4 @2xl:grid-cols-2" aria-label="Revisiones de la obra">
          {revisiones.map((r) => (
            <FilaRevision key={r.id} r={r} trabajando={trabajando} onAbrir={onAbrir} onEliminar={onEliminar} />
          ))}
        </ul>
      )}
    </div>
  );
}
