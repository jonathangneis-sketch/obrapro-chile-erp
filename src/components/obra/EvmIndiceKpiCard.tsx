import React from "react";
import { B2BPanel } from "@/components/b2b";
import { cn } from "@/lib/utils";
import { Minus, TrendingUp, TrendingDown, CheckCircle2, AlertOctagon } from "lucide-react";

interface EvmIndiceKpiCardProps {
  titulo: string;
  subtitulo: string;
  valor: string;
  sinDato: boolean;
  esSpi?: boolean;
}

export function EvmIndiceKpiCard({
  titulo,
  subtitulo,
  valor,
  sinDato,
  esSpi,
}: EvmIndiceKpiCardProps) {
  const num = Number(valor);
  const esPositivo = num >= 1;

  return (
    <B2BPanel
      relleno="amplio"
      className="border-2 border-[var(--text-primary)] shadow-[4px_4px_0px_0px_rgba(0,0,0,1)] flex flex-col justify-between"
    >
      <div>
        <span
          className="font-mono text-xs font-black uppercase tracking-widest text-[var(--text-muted)] mb-4 block"
          title={subtitulo}
        >
          {titulo}
        </span>
        <span
          className={cn(
            "text-6xl font-black font-mono tracking-tighter leading-none",
            sinDato
              ? "text-[var(--text-muted)]"
              : esPositivo
                ? "text-[var(--status-success)]"
                : "text-[var(--status-error)]",
          )}
        >
          {valor}
        </span>
      </div>
      {sinDato ? (
        <div className="mt-6 flex items-center gap-2 font-mono text-xs font-bold uppercase p-2 border border-[var(--border-default)] text-[var(--text-muted)] bg-[var(--bg-base)]">
          <Minus size={16} />
          Sin datos aún
        </div>
      ) : (
        <div
          className={cn(
            "mt-6 flex items-center gap-2 font-mono text-xs font-bold uppercase p-2 border-2",
            esPositivo
              ? "border-[var(--status-success)] text-[var(--status-success)] bg-[color-mix(in_srgb,var(--status-success)_8%,transparent)]"
              : "border-[var(--status-error)] text-[var(--status-error)] bg-[color-mix(in_srgb,var(--status-error)_8%,transparent)]",
          )}
        >
          {esSpi ? (
            esPositivo ? <TrendingUp size={16} /> : <TrendingDown size={16} />
          ) : esPositivo ? (
            <CheckCircle2 size={16} />
          ) : (
            <AlertOctagon size={16} />
          )}
          {esSpi
            ? esPositivo ? "A RITMO" : "ATRASO CRÍTICO"
            : esPositivo ? "BAJO PPT" : "SOBRECOSTO"}
        </div>
      )}
    </B2BPanel>
  );
}
