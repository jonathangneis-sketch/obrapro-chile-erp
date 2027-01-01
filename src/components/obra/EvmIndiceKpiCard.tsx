import React from "react";
import { B2BPanel } from "@/components/b2b";
import { cn } from "@/lib/utils";
import { formatIndiceEVM } from "@/lib/formato";
import type { LecturaIndice } from "@/lib/domain/proyectos/desviacionEVM";
import { Minus, TrendingUp, TrendingDown, CheckCircle2, AlertOctagon } from "lucide-react";

interface EvmIndiceKpiCardProps {
  titulo: string;
  subtitulo: string;
  /** Misma lectura que la ficha de obra: valor, umbral y texto salen de un solo lugar. */
  lectura: LecturaIndice | undefined;
  esSpi?: boolean;
}

export function EvmIndiceKpiCard({
  titulo,
  subtitulo,
  lectura,
  esSpi,
}: EvmIndiceKpiCardProps) {
  const sinDato = !lectura || lectura.estado === "sin_dato";
  const esAlerta = lectura?.estado === "alerta";
  const tono = sinDato
    ? "text-[var(--text-muted)]"
    : esAlerta
      ? "text-[var(--status-error)]"
      : lectura.estado === "parcial"
        ? "text-[var(--status-warning)]"
        : "text-[var(--status-success)]";
  const Icono = sinDato
    ? Minus
    : esAlerta
      ? esSpi ? TrendingDown : AlertOctagon
      : esSpi ? TrendingUp : CheckCircle2;

  return (
    <B2BPanel
      relleno="amplio"
      className="flex flex-col justify-between"
    >
      <div>
        <span
          className="font-mono text-caption font-black uppercase tracking-widest text-[var(--text-muted)] mb-4 block"
          title={subtitulo}
        >
          {titulo}
        </span>
        <span
          className={cn(
            "text-titulo font-black font-mono tracking-tighter leading-none",
            tono,
          )}
        >
          {formatIndiceEVM(lectura?.valor)}
        </span>
      </div>
      <div
        className={cn(
          "mt-6 flex items-center gap-2 p-2 border border-current font-mono text-caption font-bold bg-[var(--bg-base)]",
          tono,
        )}
      >
        <Icono size={16} className="shrink-0" aria-hidden />
        {lectura?.texto ?? "Sin datos aún"}
      </div>
    </B2BPanel>
  );
}
