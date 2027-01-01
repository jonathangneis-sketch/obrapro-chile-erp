"use client";

import React from "react";
import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { cn } from "@/lib/utils";
import { B2BPanel } from "@/components/b2b";

export interface PartidaMacroAvance {
  id: string;
  nombre: string;
  peso: number;
  avance: number;
  estado: "success" | "warning" | "error";
}

export interface MacroPartidasCardProps {
  projectId: string;
  partidas: PartidaMacroAvance[];
}

export function MacroPartidasCard({ projectId, partidas }: MacroPartidasCardProps) {
  return (
    <B2BPanel
      relleno="amplio"
      className="flex flex-col min-w-0"
    >
      <h3 className="text-titulo font-black font-mono uppercase text-[var(--text-primary)]">
        Macro partidas
      </h3>
      <p className="text-caption font-mono text-[var(--text-muted)] font-bold uppercase tracking-widest mt-2 mb-6 border-b-2 border-[var(--text-primary)] pb-4">
        Desglose de avance
      </p>

      <div className="flex-1 space-y-6 overflow-y-auto">
        {partidas.length === 0 && (
          <p className="font-mono text-caption text-[var(--text-muted)] uppercase text-center py-8">
            Sin partidas de presupuesto cargadas.
          </p>
        )}
        {partidas.map((partida) => (
          <div key={partida.id} className="group">
            <div className="flex justify-between items-end gap-4 mb-2">
              <div className="min-w-0">
                <h4 className="font-mono text-caption font-black uppercase text-[var(--text-primary)] break-words">
                  {partida.nombre}
                </h4>
                <span className="font-mono text-caption font-bold text-[var(--text-muted)] uppercase">
                  PESO: {partida.peso}%
                </span>
              </div>
              <span className="text-titulo font-black font-mono text-[var(--text-primary)] shrink-0 tabular-nums">
                {partida.avance}%
              </span>
            </div>
            <div className="h-4 w-full bg-[var(--bg-base)] border border-[var(--text-primary)] relative">
              <div
                style={{ width: `${partida.avance}%` }}
                className={cn(
                  "absolute top-0 left-0 h-full border-r border-[var(--text-primary)]",
                  partida.estado === "success"
                    ? "bg-[var(--status-success)]"
                    : partida.estado === "warning"
                      ? "bg-[color-mix(in_srgb,var(--status-warning)_40%,transparent)]"
                      : "bg-[var(--status-error)]",
                )}
              />
            </div>
          </div>
        ))}
      </div>

      <Link
        href={`/dashboard/proyectos/${projectId}/presupuesto`}
        className="w-full mt-8 py-4 border-2 border-[var(--text-primary)] bg-[var(--bg-elevated)] font-mono font-black uppercase text-caption hover:bg-[var(--bg-base)] transition-colors flex items-center justify-center gap-2 "
      >
        Ver presupuesto completo <ChevronRight size={16} />
      </Link>
    </B2BPanel>
  );
}

