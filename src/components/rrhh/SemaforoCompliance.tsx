"use client";

import { useEffect, useState } from "react";
import { validarComplianceTrabajador, ComplianceResult } from "@/lib/services/ComplianceGate";
import { Loader2, CheckCircle2, AlertTriangle, XCircle } from "lucide-react";

export default function SemaforoCompliance({ trabajadorId, organizationId }: { trabajadorId: string, organizationId: string }) {
  const [result, setResult] = useState<ComplianceResult | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function check() {
      try {
        setLoading(true);
        const res = await validarComplianceTrabajador(trabajadorId, organizationId);
        setResult(res);
      } catch (e) {
        console.error("Error validando compliance", e);
      } finally {
        setLoading(false);
      }
    }
    check();
  }, [trabajadorId, organizationId]);

  if (loading) {
    return <div className="flex items-center gap-2 text-[var(--text-muted)] text-xs"><Loader2 className="animate-spin w-3 h-3" /> Validando compliance...</div>;
  }

  if (!result) return null;

  if (result.ok) {
    return (
      <div className="flex items-center gap-1.5 text-[var(--status-success)] bg-[color-mix(in_srgb,var(--status-success)_10%,transparent)] px-2 py-1 rounded-md text-[11px] font-bold uppercase tracking-wider">
        <CheckCircle2 size={14} /> Compliance OK
      </div>
    );
  }

  return (
    <div tabIndex={0} className="group relative flex w-max items-center gap-1.5 text-[var(--status-error)] bg-[color-mix(in_srgb,var(--status-error)_10%,transparent)] px-2 py-1 rounded-md text-[11px] font-bold uppercase tracking-wider cursor-help focus:outline-none">
      <XCircle size={14} /> Bloqueado
      
      {/* Tooltip */}
      <div className="absolute top-full right-0 sm:right-auto sm:left-0 mt-2 hidden group-hover:block group-focus:block group-active:block w-64 bg-[var(--bg-elevated)] border border-[var(--border-subtle)] shadow-xl rounded-xl p-3 z-50 normal-case tracking-normal">
        <p className="text-xs font-bold text-[var(--status-error)] mb-2">Faltan Requisitos Obligatorios:</p>
        <ul className="text-xs text-[var(--text-secondary)] space-y-1">
          {result.checks.filter(c => c.obligatorio && !c.ok).map(c => (
            <li key={c.codigo} className="flex gap-1.5"><XCircle size={12} className="text-[var(--status-error)] shrink-0 mt-0.5" /> {c.mensaje}</li>
          ))}
        </ul>
      </div>
    </div>
  );
}
