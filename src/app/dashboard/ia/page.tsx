"use client";

/**
 * /dashboard/ia — Punto de entrada del ítem "IA ObraPro" del sidebar principal.
 *
 * El copiloto IA real vive dentro de cada proyecto (/dashboard/proyectos/[id]/ia
 * — ver useProjectAI.ts), porque necesita contexto de presupuesto, partes
 * diarios, RDIs y pagos de UN proyecto específico. El menú global no puede
 * enlazar directo a esa ruta dinámica, así que esta página resuelve el
 * proyecto activo y redirige, o — si no hay ninguno activo — ofrece elegirlo.
 *
 * Antes de esto, el ítem del sidebar apuntaba a esta misma ruta sin que
 * existiera ninguna página aquí: 404 directo desde el menú siempre visible.
 */

import React, { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Sparkles, ArrowRight, FolderOpen } from "lucide-react";
import { useProject } from "@/contexts/ProjectContext";

export default function IAEntryPage() {
  const router = useRouter();
  const { activeProject } = useProject();
  const [esperando, setEsperando] = useState(true);

  useEffect(() => {
    // Le damos un instante al ProjectContext para hidratar desde localStorage
    // antes de decidir si redirigir o mostrar el selector.
    const timer = setTimeout(() => {
      if (activeProject?.id) {
        router.replace(`/dashboard/proyectos/${activeProject.id}/ia`);
      } else {
        setEsperando(false);
      }
    }, 150);
    return () => clearTimeout(timer);
  }, [activeProject, router]);

  if (esperando) {
    return (
      <div className="flex items-center justify-center min-h-[60vh] flex-col gap-4">
        <div className="w-8 h-8 border-4 border-[var(--primary)] border-t-transparent rounded-full animate-spin" />
        <p className="text-[13px] text-[var(--text-muted)] font-bold">Abriendo IA ObraPro...</p>
      </div>
    );
  }

  return (
    <div className="flex items-center justify-center min-h-[70vh] p-6">
      <div className="max-w-md w-full text-center flex flex-col items-center gap-5 bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-[2rem] p-10">
        <div className="w-16 h-16 rounded-2xl flex items-center justify-center bg-[var(--primary)]/10 border border-[var(--primary)]/20 text-[var(--primary)]">
          <Sparkles size={28} strokeWidth={1.5} />
        </div>
        <div>
          <h1 className="text-xl font-black text-[var(--text-primary)] tracking-tight mb-2">
            IA ObraPro
          </h1>
          <p className="text-[13px] text-[var(--text-secondary)] leading-relaxed">
            El copiloto analiza presupuesto, partes diarios, RDIs y pagos de un proyecto específico.
            Elige un proyecto para empezar.
          </p>
        </div>
        <Link
          href="/dashboard/proyectos"
          className="flex items-center gap-2 px-5 py-3 bg-[var(--primary)] text-white rounded-xl text-[12px] font-bold uppercase tracking-wider hover:brightness-95 transition-all"
        >
          <FolderOpen size={15} /> Ver mis proyectos <ArrowRight size={15} />
        </Link>
      </div>
    </div>
  );
}
