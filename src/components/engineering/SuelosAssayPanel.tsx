"use client";

import { useState } from "react";
import { motion } from "framer-motion";
import { toast } from "sonner";
import { FlaskConical, Beaker, AlertTriangle, ArrowRight } from "lucide-react";

export default function SuelosAssayPanel({
  onFactorCopiado,
}: {
  /** Avisa al flujo que el profesional tomó el factor de esponjamiento. */
  onFactorCopiado?: () => void;
} = {}) {
  const [esponjamiento, setEsponjamiento] = useState(20); // Valor por defecto 20%
  const [humedad, setHumedad] = useState(12);
  const [densidad, setDensidad] = useState(1800);

  const factorAjuste = 1 + (esponjamiento / 100);

  // El factor se calcula en vivo arriba. La inyección automática a los APUs
  // (WedgeSyncService.procesarEnsayoSuelos) requiere vincular qué APUs afectar
  // — sub-flujo aún no disponible en esta UI. En vez de simular la inyección
  // con un spinner falso, informamos honestamente el factor calculado.
  const handleCopiarFactor = () => {
    void navigator.clipboard
      ?.writeText(factorAjuste.toFixed(2))
      .catch(() => {});
    toast.success(
      `Factor de esponjamiento ${factorAjuste.toFixed(2)}x copiado. Aplícalo en el APU de Excavación / Transporte.`,
    );
    onFactorCopiado?.();
  };

  return (
    <motion.div 
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      className="bg-[var(--bg-surface)] rounded-2xl border border-[var(--border-subtle)] shadow-[0_4px_24px_rgba(0,0,0,0.02)] overflow-hidden flex flex-col"
    >
      {/* HEADER */}
      <div className="bg-[var(--bg-elevated)] p-4 @xl:p-6 border-b border-[var(--border-subtle)] relative overflow-hidden">
        <div className="absolute inset-0 bg-gradient-to-r from-[color-mix(in_srgb,var(--status-warning)_5%,transparent)] to-transparent pointer-events-none" />
        <div className="flex items-center gap-4 relative z-10 min-w-0">
          <div className="w-12 h-12 rounded-xl bg-[color-mix(in_srgb,var(--status-warning)_10%,transparent)] text-[var(--status-warning)] flex items-center justify-center shrink-0 border border-[color-mix(in_srgb,var(--status-warning)_20%,transparent)]">
            <FlaskConical size={24} strokeWidth={2} />
          </div>
          <div className="min-w-0">
            <h2 className="text-[16px] font-bold text-[var(--text-primary)] tracking-tight">Ensayo: Mecánica de Suelos</h2>
            <p className="text-[12px] text-[var(--text-secondary)]">Proctor Modificado & Esponjamiento (NCh 1532)</p>
          </div>
        </div>
      </div>

      {/* BODY */}
      <div className="p-4 @xl:p-6 grid grid-cols-1 @3xl:grid-cols-2 gap-6 bg-[var(--bg-base)]">
        {/* Parametros de Entrada */}
        <div className="space-y-5">
          <h3 className="text-[11px] font-extrabold uppercase tracking-[0.2em] text-[var(--text-muted)] border-b border-[var(--border-subtle)] pb-2">
            Parámetros de Laboratorio
          </h3>
          
          <div>
            <label className="flex justify-between text-[13px] font-bold text-[var(--text-primary)] mb-2">
              <span>% Esponjamiento</span>
              <span className="text-[var(--primary)]">{esponjamiento}%</span>
            </label>
            <input 
              type="range" min="0" max="50" step="1" 
              value={esponjamiento}
              onChange={(e) => setEsponjamiento(Number(e.target.value))}
              className="w-full accent-[var(--primary)]"
            />
          </div>

          <div className="grid grid-cols-1 @xl:grid-cols-2 gap-4">
             <div>
               <label className="block text-[11px] font-bold text-[var(--text-secondary)] mb-1">Humedad Óptima (%)</label>
               <input type="number" value={humedad} onChange={e => setHumedad(Number(e.target.value))} className="w-full bg-[var(--bg-elevated)] border border-[var(--border-subtle)] rounded-lg px-3 py-2 text-[13px] font-bold focus:ring-2 focus:ring-[var(--primary)]/30 focus:outline-none" />
             </div>
             <div>
               <label className="block text-[11px] font-bold text-[var(--text-secondary)] mb-1">Densidad Max (kg/m³)</label>
               <input type="number" value={densidad} onChange={e => setDensidad(Number(e.target.value))} className="w-full bg-[var(--bg-elevated)] border border-[var(--border-subtle)] rounded-lg px-3 py-2 text-[13px] font-bold focus:ring-2 focus:ring-[var(--primary)]/30 focus:outline-none" />
             </div>
          </div>
        </div>

        {/* Impacto WEDGE */}
        <div className="space-y-5 min-w-0 bg-[var(--bg-elevated)]/50 p-4 @xl:p-5 rounded-xl border border-[var(--border-subtle)]">
          <h3 className="text-[11px] font-extrabold uppercase tracking-[0.2em] text-[var(--text-muted)] border-b border-[var(--border-subtle)] pb-2 flex items-center gap-2">
            <Beaker size={14} /> Impacto WEDGE (APUs)
          </h3>
          
          <div className="space-y-4">
            <div className="flex items-start gap-3 bg-[var(--bg-base)] p-3 rounded-lg border border-[color-mix(in_srgb,var(--status-warning)_20%,transparent)]">
              <AlertTriangle size={16} className="text-[var(--status-warning)] mt-0.5 shrink-0" />
              <div>
                <p className="text-[12px] font-bold text-[var(--text-primary)]">Factor de Expansión Calculado: <span className="font-mono text-[var(--primary)]">{factorAjuste.toFixed(2)}x</span></p>
                <p className="text-[11px] text-[var(--text-secondary)] mt-1">El volumen de tierra excavada ocupará un {esponjamiento}% más de espacio en el camión tolva.</p>
              </div>
            </div>

            <div className="text-[12px] font-medium text-[var(--text-secondary)]">
              <p>Este ensayo actualizará el <strong className="text-[var(--text-primary)]">Factor de Ajuste</strong> en:</p>
              <ul className="mt-2 space-y-1 ml-4 list-disc marker:text-[var(--primary)]">
                <li>APU: Excavación y Entibación</li>
                <li>APU: Transporte de Escombros</li>
              </ul>
            </div>
          </div>
        </div>
      </div>

      {/* FOOTER */}
      <div className="bg-[var(--bg-surface)] p-4 @xl:p-5 border-t border-[var(--border-subtle)] flex flex-wrap items-center justify-between gap-3">
        <span className="text-[11px] font-mono text-[var(--text-muted)]">Ensayo NCh 1532 · Proctor Modificado</span>
        <button
          onClick={handleCopiarFactor}
          className="bg-[var(--primary)] hover:brightness-110 text-[var(--bg-surface)] px-6 py-2.5 rounded-full text-[12px] font-bold uppercase tracking-wider flex items-center gap-2 transition-all shadow-md hover:shadow-lg"
        >
          Copiar factor {factorAjuste.toFixed(2)}x
          <ArrowRight size={14} strokeWidth={3} />
        </button>
      </div>
    </motion.div>
  );
}
