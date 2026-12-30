"use client";

import Link from "next/link";
import {
  AlertTriangle,
  ArrowRight,
  BookOpen,
  CheckCircle2,
  ShieldCheck,
  Zap,
} from "lucide-react";
import { B2BBadge, B2BPanel } from "@/components/b2b";
import { HREF_PLANES } from "@/config/navegacion";
import { planLimits, type Plan } from "@/types/billing";

const ESPECIALIDADES = [
  {
    icono: Zap,
    titulo: "RIC",
    detalle:
      "Instalaciones eléctricas, tableros, puesta a tierra y demandas.",
  },
  {
    icono: BookOpen,
    titulo: "OGUC",
    detalle: "Urbanismo, construcciones, habitabilidad y accesibilidad.",
  },
  {
    icono: ShieldCheck,
    titulo: "NCh",
    detalle: "Normas técnicas chilenas de diseño, cálculo y ensayo.",
  },
  {
    icono: CheckCircle2,
    titulo: "RIDAA",
    detalle: "Residuos, emisiones y obligaciones ambientales de obra.",
  },
  {
    icono: AlertTriangle,
    titulo: "Prevención",
    detalle: "Seguridad en faena, sustancias peligrosas y señalización.",
  },
];

/**
 * Contexto del Asistente Normativo: qué cubre, cómo responde y qué incluye el
 * plan. Se separa de la conversación para que el chat pueda evolucionar sin
 * arrastrar el panel comercial.
 */
export function PanelLateralNormativo({
  plan,
  nombrePlan,
}: {
  plan: Plan;
  nombrePlan: string;
}) {
  const incluyeIA = planLimits(plan).ia;

  return (
    <aside className="min-w-0 space-y-4">
      <B2BPanel relleno="normal">
        <p className="font-mono text-[10px] font-bold uppercase tracking-[0.18em] text-[var(--text-secondary)]">
          Especialidades cubiertas
        </p>
        <ul className="mt-3 space-y-3">
          {ESPECIALIDADES.map((e) => (
            <li key={e.titulo} className="flex items-start gap-2.5">
              <e.icono
                size={14}
                className="mt-0.5 shrink-0 text-[var(--text-muted)]"
                aria-hidden
              />
              <div className="min-w-0">
                <p className="font-mono text-[10px] font-bold uppercase tracking-widest text-[var(--text-primary)]">
                  {e.titulo}
                </p>
                <p className="mt-0.5 text-[12px] leading-relaxed text-[var(--text-secondary)]">
                  {e.detalle}
                </p>
              </div>
            </li>
          ))}
        </ul>
      </B2BPanel>

      <B2BPanel relleno="normal">
        <p className="font-mono text-[10px] font-bold uppercase tracking-[0.18em] text-[var(--text-secondary)]">
          Cómo responde
        </p>
        <ul className="mt-3 space-y-2 text-[12.5px] leading-relaxed text-[var(--text-secondary)]">
          <li className="flex gap-2">
            <span
              className="mt-1.5 h-1.5 w-1.5 shrink-0 bg-[var(--accent)]"
              aria-hidden
            />
            Cita la norma solo cuando está seguro del artículo.
          </li>
          <li className="flex gap-2">
            <span
              className="mt-1.5 h-1.5 w-1.5 shrink-0 bg-[var(--accent)]"
              aria-hidden
            />
            No inventa cálculos ni datos de una obra que no conoce.
          </li>
          <li className="flex gap-2">
            <span
              className="mt-1.5 h-1.5 w-1.5 shrink-0 bg-[var(--accent)]"
              aria-hidden
            />
            Si falta información, pide el antecedente antes de concluir.
          </li>
        </ul>
      </B2BPanel>

      <B2BPanel relleno="normal">
        <div className="flex items-center justify-between gap-2">
          <p className="font-mono text-[10px] font-bold uppercase tracking-[0.18em] text-[var(--text-secondary)]">
            Tu plan
          </p>
          <B2BBadge tono={incluyeIA ? "ok" : "neutro"}>
            {incluyeIA ? "IA incluida" : "Sin IA"}
          </B2BBadge>
        </div>
        <p className="mt-2 font-display text-lg font-semibold text-[var(--text-primary)]">
          {nombrePlan}
        </p>
        <p className="mt-1 text-[12px] leading-relaxed text-[var(--text-secondary)]">
          {incluyeIA
            ? "El asistente está habilitado para tu organización."
            : "El asistente se habilita desde el plan Constructora."}
        </p>
        {!incluyeIA && (
          <Link
            href={HREF_PLANES}
            className="mt-3 inline-flex min-h-10 items-center gap-2 border border-[var(--text-primary)] px-3 font-mono text-[10px] font-bold uppercase tracking-widest text-[var(--text-primary)] transition-colors hover:bg-[var(--bg-elevated)]"
          >
            Comparar planes
            <ArrowRight size={13} aria-hidden />
          </Link>
        )}
      </B2BPanel>
    </aside>
  );
}
