"use client";

import React, { useEffect, useState } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { rrhhDocumentosApplicationService } from "@/lib/services/rrhhDocumentosApplicationService";
import type { ContratoTrabajo } from "@/types/rrhh";
import { fechaCL } from "@/lib/shared/trabajador";
import { Loader2, FileSignature, CheckCircle2, AlertCircle } from "lucide-react";

export default function TabContratos({ trabajadorId }: { trabajadorId: string }) {
  const { sesion } = useAuth();
  const [contratos, setContratos] = useState<ContratoTrabajo[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!sesion?.organizationId || !trabajadorId) return;
    rrhhDocumentosApplicationService
      .listContratos(sesion.organizationId)
      .then((lista) => {
        setContratos((lista as ContratoTrabajo[]).filter((c) => c.trabajadorId === trabajadorId));
      })
      .finally(() => setLoading(false));
  }, [sesion, trabajadorId]);

  if (loading) {
    return (
      <div className="flex justify-center py-20">
        <Loader2 size={22} className="animate-spin text-[var(--text-muted)]" />
      </div>
    );
  }

  if (contratos.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center h-40 border border-dashed border-[var(--border-default)] rounded-xl text-center p-8 bg-[var(--bg-surface)]">
        <FileSignature size={32} className="text-[var(--text-muted)] mb-3" />
        <p className="text-sm font-semibold text-[var(--text-primary)] mb-1">Sin contratos registrados</p>
        <p className="text-xs text-[var(--text-muted)]">No se han emitido contratos para este trabajador.</p>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {contratos.map((c) => {
        // En este MVP no hay estado VIGENTE real ni fechas de término estrictas en el schema
        const isVigente = true; 
        return (
          <div key={c.id} className="bg-[var(--bg-surface)] border border-[var(--border-default)] rounded-xl p-5">
            <div className="flex justify-between items-start mb-4">
              <div>
                <h4 className="text-base font-bold text-[var(--text-primary)] flex items-center gap-2">
                  <FileSignature size={18} className="text-indigo-500" />
                  Contrato {c.tipoContrato.replace("_", " ")}
                </h4>
                <p className="text-sm text-[var(--text-secondary)] mt-1">{c.cargo}</p>
              </div>
              <span className={`px-2.5 py-1 rounded-md text-xs font-bold flex items-center gap-1.5 border ${
                isVigente ? "bg-emerald-500/10 text-emerald-600 border-emerald-500/20" : "bg-slate-500/10 text-slate-500 border-slate-500/20"
              }`}>
                {isVigente ? <CheckCircle2 size={14} /> : <AlertCircle size={14} />}
                VIGENTE
              </span>
            </div>
            
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mt-4 text-sm border-t border-[var(--border-subtle)] pt-4">
              <div>
                <p className="text-xs text-[var(--text-muted)] mb-1">Fecha Inicio</p>
                <p className="font-semibold text-[var(--text-primary)]">{fechaCL(c.fechaInicio)}</p>
              </div>
              {c.fechaTermino && (
                <div>
                  <p className="text-xs text-[var(--text-muted)] mb-1">Fecha Término</p>
                  <p className="font-semibold text-[var(--text-primary)]">{fechaCL(c.fechaTermino)}</p>
                </div>
              )}
              <div>
                <p className="text-xs text-[var(--text-muted)] mb-1">Sueldo Base</p>
                <p className="font-semibold text-[var(--text-primary)]">${c.sueldoBase?.toLocaleString("es-CL")}</p>
              </div>
              {c.proyectoNombre && (
                <div className="col-span-2 md:col-span-1">
                  <p className="text-xs text-[var(--text-muted)] mb-1">Proyecto Asignado</p>
                  <p className="font-semibold text-[var(--text-primary)] truncate" title={c.proyectoNombre}>{c.proyectoNombre}</p>
                </div>
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
}
