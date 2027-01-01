"use client";

import { useState } from "react";
import Link from "next/link";
import { GitCompare, Library, Loader2, Lock, MessageSquareText } from "lucide-react";
import { B2BPanel } from "@/components/b2b";
import { useAuth } from "@/contexts/AuthContext";
import { useExpediente } from "@/hooks/asistentes/useExpediente";
import { BibliotecaExpediente } from "./BibliotecaExpediente";
import { ChatExpediente } from "./ChatExpediente";
import { CompararExpediente } from "./CompararExpediente";
import { errorClase, num } from "./estilos";

type Pestana = "preguntar" | "comparar" | "biblioteca";

const PESTANAS: Array<{ id: Pestana; etiqueta: string; icono: typeof Library }> = [
  { id: "preguntar", etiqueta: "Preguntar", icono: MessageSquareText },
  { id: "comparar", etiqueta: "Comparar", icono: GitCompare },
  { id: "biblioteca", etiqueta: "Biblioteca", icono: Library },
];

/** Espacio de trabajo del Cerebro del expediente: Preguntar, Comparar y Biblioteca. */
export function ExpedienteWorkspace({ proyectoId }: { proyectoId: string }) {
  const { user } = useAuth();
  const x = useExpediente(proyectoId, !!user);
  const [pestana, setPestana] = useState<Pestana | null>(null);

  if (x.estado === "cargando") {
    return (
      <p className="flex items-center gap-2 py-10 text-cuerpo text-[var(--text-secondary)]" role="status">
        <Loader2 size={16} className="animate-spin" aria-hidden /> Cargando el expediente…
      </p>
    );
  }
  if (x.estado === "sin_plan") {
    return (
      <B2BPanel relleno="amplio" vacio className="text-center">
        <Lock size={22} className="mx-auto text-[var(--text-muted)]" aria-hidden />
        <p className="mt-4 font-display text-titulo font-semibold text-[var(--text-primary)]">Los asistentes no están incluidos en tu plan</p>
        <p className="mx-auto mt-2 max-w-md text-cuerpo leading-relaxed text-[var(--text-secondary)]">
          Actualiza tu plan en Facturación para usar el Cerebro del expediente.
        </p>
        <Link
          href="/dashboard/billing"
          className="mx-auto mt-4 inline-flex min-h-11 items-center border border-[var(--text-primary)] bg-[var(--ink)] px-4 font-mono text-caption font-bold uppercase tracking-widest text-[var(--bg-surface)]"
        >
          Ver planes
        </Link>
      </B2BPanel>
    );
  }
  if (x.estado === "error") {
    return (
      <p className={errorClase} role="alert">
        {x.errorCarga}
      </p>
    );
  }

  // Sin documentos, lo primero es subirlos; con documentos, preguntar.
  const activa: Pestana = pestana ?? (x.documentos.length === 0 ? "biblioteca" : "preguntar");

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 @2xl:flex-row @2xl:items-center @2xl:justify-between">
        <div role="tablist" aria-label="Secciones del expediente" className="grid grid-cols-1 @sm:grid-cols-3 gap-2 border border-[var(--text-primary)] bg-[var(--bg-surface)] p-1 @2xl:w-auto">
          {PESTANAS.map(({ id, etiqueta, icono: Icono }) => {
            const seleccionada = activa === id;
            return (
              <button
                key={id}
                type="button"
                role="tab"
                id={`pestana-${id}`}
                aria-selected={seleccionada}
                aria-controls={`panel-${id}`}
                onClick={() => setPestana(id)}
                className={`relative flex min-h-11 min-w-0 items-center justify-center gap-2 px-2 font-mono text-caption font-bold uppercase tracking-widest transition-colors @2xl:px-6 ${
                  seleccionada ? "bg-[var(--ink)] text-[var(--bg-surface)]" : "text-[var(--text-secondary)] hover:bg-[var(--bg-elevated)] hover:text-[var(--text-primary)]"
                }`}
              >
                <Icono size={14} className="shrink-0" aria-hidden />
                <span className="truncate">{etiqueta}</span>
                {seleccionada && <span className="absolute inset-x-0 bottom-0 h-0.5 bg-[var(--primary)]" aria-hidden />}
              </button>
            );
          })}
        </div>
        {x.cuota && (
          <p className="font-mono text-caption uppercase tracking-wider text-[var(--text-secondary)]">
            Consultas del mes: <span className="font-bold text-[var(--text-primary)]">{num(x.cuota.usado)}</span>
            {x.cuota.limite !== null ? ` de ${num(x.cuota.limite)}` : " · sin tope"}
          </p>
        )}
      </div>

      <div role="tabpanel" id={`panel-${activa}`} aria-labelledby={`pestana-${activa}`}>
        {activa === "preguntar" && (
          <ChatExpediente
            proyectoId={proyectoId}
            documentos={x.documentos}
            mensajes={x.mensajes}
            trabajando={x.trabajando}
            error={x.errorAccion}
            onPreguntar={x.preguntar}
            onNuevaConversacion={x.nuevaConversacion}
            onIrABiblioteca={() => setPestana("biblioteca")}
          />
        )}
        {activa === "comparar" && (
          <CompararExpediente
            proyectoId={proyectoId}
            documentos={x.documentos}
            trabajando={x.trabajando}
            error={x.errorAccion}
            onComparar={x.comparar}
            onIrABiblioteca={() => setPestana("biblioteca")}
          />
        )}
        {activa === "biblioteca" && (
          <BibliotecaExpediente
            proyectoId={proyectoId}
            documentos={x.documentos}
            cupos={x.cupos}
            trabajando={x.trabajando}
            error={x.errorAccion}
            onSubir={x.subir}
            onEliminar={x.eliminar}
            onLimpiarError={x.limpiarError}
          />
        )}
      </div>
    </div>
  );
}
