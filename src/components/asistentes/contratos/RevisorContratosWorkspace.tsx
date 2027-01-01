"use client";

import Link from "next/link";
import { Loader2, Lock } from "lucide-react";
import { B2BPanel } from "@/components/b2b";
import { useAuth } from "@/contexts/AuthContext";
import { useRevisorContratos } from "@/hooks/asistentes/useRevisorContratos";
import { errorClase } from "./estilos";
import { ListaRevisiones } from "./ListaRevisiones";
import { RevisionDetalle } from "./RevisionDetalle";

/** Espacio de trabajo del Revisor de contratos: lista de revisiones y detalle de la abierta. */
export function RevisorContratosWorkspace({ proyectoId }: { proyectoId: string }) {
  const { user } = useAuth();
  const x = useRevisorContratos(proyectoId, !!user);

  if (x.estado === "cargando") {
    return (
      <p className="flex items-center gap-2 py-10 text-cuerpo text-[var(--text-secondary)]" role="status">
        <Loader2 size={16} className="animate-spin" aria-hidden /> Cargando las revisiones…
      </p>
    );
  }
  if (x.estado === "sin_plan") {
    return (
      <B2BPanel relleno="amplio" vacio className="text-center">
        <Lock size={22} className="mx-auto text-[var(--text-muted)]" aria-hidden />
        <p className="mt-4 font-display text-titulo font-semibold text-[var(--text-primary)]">Los asistentes no están incluidos en tu plan</p>
        <p className="mx-auto mt-2 max-w-md text-cuerpo leading-relaxed text-[var(--text-secondary)]">Actualiza tu plan en Facturación para usar el Revisor de contratos.</p>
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

  if (x.actual) return <RevisionDetalle proyectoId={proyectoId} x={x} />;

  return (
    <ListaRevisiones
      revisiones={x.revisiones}
      trabajando={x.trabajando}
      error={x.errorAccion}
      onCrear={x.crear}
      onAbrir={x.abrir}
      onEliminar={x.eliminar}
    />
  );
}
