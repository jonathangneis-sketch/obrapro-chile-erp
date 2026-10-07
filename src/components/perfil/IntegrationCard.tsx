"use client";

import React, { useState } from "react";
import { CheckCircle2, AlertTriangle, XCircle, RefreshCw, Settings, Activity } from "lucide-react";
import { toast } from "sonner";

interface IntegrationCardProps {
  id: string;
  name: string;
  description: string;
  status: "ok" | "warning" | "error";
  lastSync: string;
  icon?: React.ReactNode;
}

export function IntegrationCard({ id, name, description, status, lastSync, icon }: IntegrationCardProps) {
  const [isTesting, setIsTesting] = useState(false);

  const handleTestConnection = () => {
    setIsTesting(true);
    // Simular POST /api/v1/integrations/{id}/test
    setTimeout(() => {
      setIsTesting(false);
      
      // Randomize el resultado del test solo para demo, o asumir exito
      if (status === "error") {
        toast.error(`Error de conexión con ${name}. Revisa las credenciales.`);
      } else {
        toast.success(`Conexión con ${name} establecida correctamente.`);
      }
    }, 1500);
  };

  const handleEdit = () => {
    toast.info(`Abriendo bóveda de secretos para editar credenciales de ${name}...`);
  };

  return (
    <div className="bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-xl p-5 flex flex-col h-full shadow-sm" data-testid={`integration-card-${id}`}>
      <div className="flex flex-wrap justify-between items-start gap-3 mb-4">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-10 h-10 shrink-0 rounded-lg bg-[var(--bg-base)] flex items-center justify-center text-[var(--text-secondary)]">
            {icon || <Activity size={20} />}
          </div>
          <div className="min-w-0">
            <h3 className="font-bold text-[var(--text-primary)] leading-tight">{name}</h3>
            <p className="text-xs text-[var(--text-muted)] font-medium">{description}</p>
          </div>
        </div>

        <div>
          {status === "ok" && (
            <span className="flex items-center gap-1 text-xs font-bold text-[var(--status-success)] bg-[color-mix(in_srgb,var(--status-success)_12%,transparent)] px-2 py-1 rounded">
              <CheckCircle2 size={12} /> Conectado
            </span>
          )}
          {status === "warning" && (
            <span className="flex items-center gap-1 text-xs font-bold text-[var(--status-warning)] bg-[color-mix(in_srgb,var(--status-warning)_12%,transparent)] px-2 py-1 rounded">
              <AlertTriangle size={12} /> Expira Pronto
            </span>
          )}
          {status === "error" && (
            <span className="flex items-center gap-1 text-xs font-bold text-[var(--status-error)] bg-[color-mix(in_srgb,var(--status-error)_12%,transparent)] px-2 py-1 rounded">
              <XCircle size={12} /> Fallo
            </span>
          )}
        </div>
      </div>

      <div className="mt-auto pt-4 border-t border-[var(--border-subtle)]">
        <div className="flex flex-wrap justify-between items-center gap-2 mb-4">
          <span className="text-xs text-[var(--text-muted)] font-medium">Última sincronización</span>
          <span className="text-xs font-bold text-[var(--text-primary)]">{lastSync}</span>
        </div>

        <div className="grid grid-cols-1 min-[420px]:grid-cols-2 gap-2">
          <button 
            onClick={handleTestConnection}
            disabled={isTesting}
            data-testid="integration-test"
            className="flex items-center justify-center gap-1.5 py-2 px-3 rounded-lg text-xs font-bold text-[var(--text-secondary)] bg-[var(--bg-base)] hover:bg-[var(--border-subtle)] disabled:opacity-50 transition-colors"
          >
            <RefreshCw size={14} className={isTesting ? "animate-spin" : ""} />
            {isTesting ? "Probando..." : "Test Connection"}
          </button>
          <button 
            onClick={handleEdit}
            className="flex items-center justify-center gap-1.5 py-2 px-3 rounded-lg text-xs font-bold text-[var(--text-secondary)] border border-[var(--border-subtle)] hover:bg-[var(--bg-elevated)] transition-colors"
          >
            <Settings size={14} />
            Editar Credenciales
          </button>
        </div>
      </div>
    </div>
  );
}
