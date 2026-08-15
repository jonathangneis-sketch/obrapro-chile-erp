"use client";

import React, { useEffect, useState } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { rrhhDocumentosApplicationService } from "@/lib/services/rrhhDocumentosApplicationService";
import type { DocumentosTrabajador } from "@/types/rrhh";
import { fechaCL } from "@/lib/shared/trabajador";
import { FileText, AlertCircle, ExternalLink, Loader2 } from "lucide-react";

const DOC_TYPES = [
  { key: "contrato", label: "Contrato de Trabajo", url: "contratoUrl", fecha: "contratoFecha" },
  { key: "finiquito", label: "Finiquito", url: "finiquitoUrl", fecha: "finiquitoFecha" },
  { key: "odi", label: "ODI (Obligación de Informar)", url: "odiUrl", fecha: "odiFecha" },
  { key: "epp", label: "Entrega de EPP", url: "eppUrl", fecha: "eppFecha" },
] as const;

export default function TabDocumentos({ trabajadorId }: { trabajadorId: string }) {
  const { sesion } = useAuth();
  const [documentos, setDocumentos] = useState<DocumentosTrabajador | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!sesion?.organizationId || !trabajadorId) return;
    rrhhDocumentosApplicationService
      .getDocumentosByTrabajador(trabajadorId)
      .then(setDocumentos)
      .finally(() => setLoading(false));
  }, [sesion, trabajadorId]);

  if (loading) {
    return (
      <div className="flex justify-center py-20">
        <Loader2 size={22} className="animate-spin text-[var(--text-muted)]" />
      </div>
    );
  }

  return (
    <div className="space-y-3">
      {DOC_TYPES.map((dt) => {
        const url = documentos?.[dt.url] as string | undefined;
        const fecha = documentos?.[dt.fecha];
        return (
          <div key={dt.key} className="flex items-center justify-between bg-[var(--bg-surface)] border border-[var(--border-default)] rounded-xl px-4 py-3">
            <div className="flex items-center gap-3">
              <FileText size={16} className={url ? "text-emerald-500" : "text-[var(--text-muted)]"} />
              <div>
                <p className="text-sm font-semibold text-[var(--text-primary)]">{dt.label}</p>
                {url ? (
                  <p className="text-[10px] text-[var(--text-muted)]">Cargado el {fechaCL(fecha)}</p>
                ) : (
                  <p className="text-[10px] text-[var(--text-muted)] flex items-center gap-1">
                    <AlertCircle size={9} /> Sin documento cargado
                  </p>
                )}
              </div>
            </div>
            {url ? (
              <a
                href={url}
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center gap-1.5 text-[10px] font-bold px-3 py-1.5 rounded-md border border-emerald-500/30 text-emerald-600 hover:bg-emerald-500/10 transition-colors"
              >
                <ExternalLink size={11} /> Ver documento
              </a>
            ) : (
              <span className="text-[10px] text-[var(--text-muted)] italic px-3">
                Se carga desde su módulo
              </span>
            )}
          </div>
        );
      })}
    </div>
  );
}
