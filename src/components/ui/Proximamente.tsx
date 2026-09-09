import React from "react";
import { Construction, Sparkles, Clock, ArrowLeft } from "lucide-react";
import Link from "next/link";

interface ProximamenteProps {
  title: string;
  description?: string;
  type?: "ia" | "construccion" | "general";
  backUrl?: string;
}

export function Proximamente({
  title,
  description = "Estamos construyendo esta funcionalidad para entregarte la mejor experiencia.",
  type = "general",
  backUrl = "/dashboard",
}: ProximamenteProps) {
  const isIA = type === "ia";

  return (
    <div className="flex flex-col items-center justify-center min-h-[60vh] text-center px-4">
      <div className="relative mb-6">
        <div className="absolute inset-0 bg-[var(--accent)]/20 blur-xl rounded-full" />
        <div className="relative bg-[var(--bg-elevated)] border border-[var(--border-subtle)] w-20 h-20 rounded-2xl flex items-center justify-center shadow-sm">
          {isIA ? (
            <Sparkles className="w-10 h-10 text-purple-500" strokeWidth={1.5} />
          ) : type === "construccion" ? (
            <Construction className="w-10 h-10 text-amber-500" strokeWidth={1.5} />
          ) : (
            <Clock className="w-10 h-10 text-blue-500" strokeWidth={1.5} />
          )}
        </div>
      </div>

      <h1 className="text-2xl md:text-3xl font-extrabold tracking-tight text-[var(--text-primary)] mb-3">
        {title} <span className="text-[var(--text-muted)] font-medium">Próximamente</span>
      </h1>
      <p className="text-[var(--text-muted)] max-w-md mx-auto mb-8 text-sm md:text-base leading-relaxed">
        {description}
      </p>

      <Link
        href={backUrl}
        className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg font-semibold text-sm bg-[var(--bg-subtle)] text-[var(--text-primary)] border border-[var(--border-subtle)] hover:bg-[var(--border-subtle)] transition-colors"
      >
        <ArrowLeft size={16} />
        Volver al inicio
      </Link>
    </div>
  );
}
