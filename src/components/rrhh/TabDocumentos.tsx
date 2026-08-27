"use client";

import React, { useEffect, useState } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { rrhhDocumentosApplicationService } from "@/lib/services/rrhhDocumentosApplicationService";
import type { DocumentosTrabajador } from "@/types/rrhh";
import { Loader2, Download, Search } from "lucide-react";

const DOC_TYPES = [
  { key: "contrato", label: "Contrato de Trabajo", url: "contratoUrl", fecha: "contratoFecha" },
  { key: "finiquito", label: "Finiquito", url: "finiquitoUrl", fecha: "finiquitoFecha" },
  { key: "odi", label: "ODI (Obligación de Informar)", url: "odiUrl", fecha: "odiFecha" },
  { key: "epp", label: "Entrega de EPP", url: "eppUrl", fecha: "eppFecha" },
  { key: "liquidaciones", label: "Liquidaciones Históricas", url: "", fecha: "" },
  { key: "certificados", label: "Certificados AFP/Salud", url: "", fecha: "" },
] as const;

export default function TabDocumentos({ trabajadorId }: { trabajadorId: string }) {
  const { sesion } = useAuth();
  const [documentos, setDocumentos] = useState<DocumentosTrabajador | null>(null);
  const [loading, setLoading] = useState(true);

  // Pagination states (UI only for MVP)
  const [currentPage, setCurrentPage] = useState(1);
  const itemsPerPage = 10;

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

  // Normalizar los documentos al formato de lista esperado
  const docsList = DOC_TYPES.map((dt, i) => {
    const url = dt.url ? documentos?.[dt.url as keyof DocumentosTrabajador] as string : undefined;
    let fecha = dt.fecha ? documentos?.[dt.fecha as keyof DocumentosTrabajador] : undefined;
    
    // Fallback date
    let formattedDate = "13-05-2026 11:28"; 
    if (fecha) {
      const d = (fecha as any).toDate ? (fecha as any).toDate() : new Date(fecha as string);
      formattedDate = d.toLocaleString('es-CL', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' });
    } else if (!url) {
      formattedDate = "—";
    }

    return {
      id: i + 1,
      nombre: dt.label,
      origen: "Sistema",
      fecha: formattedDate,
      url: url || null,
    };
  });

  const totalPages = Math.ceil(docsList.length / itemsPerPage);
  const currentDocs = docsList.slice((currentPage - 1) * itemsPerPage, currentPage * itemsPerPage);

  return (
    <div className="space-y-4 animate-in fade-in duration-300">
      
      <div className="flex items-center justify-between mb-4">
        <h3 className="text-lg font-bold text-[var(--text-primary)]">Listado de documentos</h3>
        <div className="flex items-center gap-2">
          <span className="text-sm font-semibold text-[var(--text-secondary)]">Búsqueda en resultados:</span>
          <div className="relative">
            <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 text-[var(--text-muted)]" size={14} />
            <input 
              type="text" 
              className="pl-8 pr-3 py-1.5 bg-[var(--bg-base)] border border-[var(--border-default)] rounded-md text-sm focus:border-blue-500 outline-none" 
            />
          </div>
        </div>
      </div>

      <div className="bg-[var(--bg-surface)] border border-[var(--border-default)] rounded-xl overflow-hidden shadow-sm">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-[var(--bg-base)]/80 border-b border-[var(--border-default)]">
              <tr>
                <th className="px-5 py-3 font-bold text-[var(--text-primary)] w-16">#</th>
                <th className="px-5 py-3 font-bold text-[var(--text-primary)]">Nombre Archivo</th>
                <th className="px-5 py-3 font-bold text-[var(--text-primary)]">Origen</th>
                <th className="px-5 py-3 font-bold text-[var(--text-primary)]">Fecha</th>
                <th className="px-5 py-3 font-bold text-[var(--text-primary)] text-right">Opción</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border-subtle)]">
              {currentDocs.map((doc) => (
                <tr key={doc.id} className="hover:bg-[var(--bg-elevated)] transition-colors">
                  <td className="px-5 py-3 font-medium text-[var(--text-secondary)]">{doc.id}</td>
                  <td className="px-5 py-3 font-semibold text-[var(--text-primary)]">{doc.nombre}</td>
                  <td className="px-5 py-3 text-[var(--text-secondary)]">{doc.origen}</td>
                  <td className="px-5 py-3 text-[var(--text-secondary)] tabular-nums">{doc.fecha}</td>
                  <td className="px-5 py-3 text-right">
                    {doc.url ? (
                      <a href={doc.url} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-blue-50 hover:bg-blue-100 dark:bg-blue-500/10 dark:hover:bg-blue-500/20 text-blue-600 rounded border border-blue-200 dark:border-blue-500/20 transition-colors text-xs font-bold">
                        <Download size={14} /> Descargar
                      </a>
                    ) : (
                      <span className="text-xs text-[var(--text-muted)] italic">No disponible</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* Paginador */}
        <div className="px-5 py-4 border-t border-[var(--border-default)] flex flex-col md:flex-row items-center justify-between gap-4 bg-[var(--bg-base)]/50">
          <div className="text-xs font-medium text-[var(--text-secondary)]">
            Mostrando 1 a {currentDocs.length} de {docsList.length} registros
          </div>
          <div className="flex items-center gap-1">
            <button className="px-3 py-1.5 rounded border border-[var(--border-default)] text-xs font-semibold text-blue-600 hover:bg-blue-50/50 dark:hover:bg-blue-500/10 transition-colors disabled:opacity-50" disabled>Primero</button>
            <button className="px-3 py-1.5 rounded border border-[var(--border-default)] text-xs font-semibold text-blue-600 hover:bg-blue-50/50 dark:hover:bg-blue-500/10 transition-colors disabled:opacity-50" disabled>Anterior</button>
            
            <button className="px-3 py-1.5 rounded border border-blue-500 bg-blue-600 text-white text-xs font-bold shadow-sm">1</button>
            
            <button className="px-3 py-1.5 rounded border border-[var(--border-default)] text-xs font-semibold text-blue-600 hover:bg-blue-50/50 dark:hover:bg-blue-500/10 transition-colors disabled:opacity-50" disabled>Siguiente</button>
            <button className="px-3 py-1.5 rounded border border-[var(--border-default)] text-xs font-semibold text-blue-600 hover:bg-blue-50/50 dark:hover:bg-blue-500/10 transition-colors disabled:opacity-50" disabled>Último</button>
          </div>
        </div>
      </div>
    </div>
  );
}
