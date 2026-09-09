"use client";

import React, { useEffect, useState, useCallback } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { Loader2, Download, Search, FileText, CheckCircle2, Clock } from "lucide-react";
import { toast } from "sonner";
import { fechaCL } from "@/lib/shared/trabajador";

interface ExpedienteDocumento {
  id: string;
  tipo: string;
  subtipo: string;
  titulo: string;
  periodo: string | null;
  estado: string;
  firmado: boolean;
  firmadaEn: string | null;
  pdfUrl: string | null;
}

export default function TabDocumentos({ trabajadorId }: { trabajadorId: string }) {
  const { sesion } = useAuth();
  const [documentos, setDocumentos] = useState<ExpedienteDocumento[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState("");

  const [currentPage, setCurrentPage] = useState(1);
  const itemsPerPage = 10;

  const cargarExpediente = useCallback(async () => {
    if (!sesion?.organizationId || !trabajadorId) return;
    setLoading(true);
    try {
      const res = await fetch(`/api/rrhh/trabajadores/${trabajadorId}/documentos`);
      if (!res.ok) throw new Error("No se pudo cargar el expediente digital.");
      const json = await res.json();
      if (json.ok && Array.isArray(json.documentos)) {
        setDocumentos(json.documentos);
      }
    } catch (err) {
      console.error(err);
      toast.error("Error al cargar la carpeta digital.");
    } finally {
      setLoading(false);
    }
  }, [sesion, trabajadorId]);

  useEffect(() => {
    cargarExpediente();
  }, [cargarExpediente]);

  if (loading) {
    return (
      <div className="flex justify-center py-20">
        <Loader2 size={22} className="animate-spin text-[var(--text-muted)]" />
      </div>
    );
  }

  const filteredDocs = documentos.filter(d => 
    d.titulo.toLowerCase().includes(searchTerm.toLowerCase()) || 
    d.tipo.toLowerCase().includes(searchTerm.toLowerCase())
  );

  const totalPages = Math.ceil(filteredDocs.length / itemsPerPage) || 1;
  const currentDocs = filteredDocs.slice((currentPage - 1) * itemsPerPage, currentPage * itemsPerPage);

  const getTypeStyle = (tipo: string) => {
    switch(tipo) {
      case "contrato": return "bg-blue-100 text-blue-700 border-blue-200 dark:bg-blue-500/20 dark:text-blue-400 dark:border-blue-500/30";
      case "liquidacion": return "bg-emerald-100 text-emerald-700 border-emerald-200 dark:bg-emerald-500/20 dark:text-emerald-400 dark:border-emerald-500/30";
      case "finiquito": return "bg-rose-100 text-rose-700 border-rose-200 dark:bg-rose-500/20 dark:text-rose-400 dark:border-rose-500/30";
      case "permiso": return "bg-amber-100 text-amber-700 border-amber-200 dark:bg-amber-500/20 dark:text-amber-400 dark:border-amber-500/30";
      default: return "bg-zinc-100 text-zinc-700 border-zinc-200 dark:bg-zinc-500/20 dark:text-zinc-400 dark:border-zinc-500/30";
    }
  };

  return (
    <div className="space-y-4 animate-in fade-in duration-300">
      
      <div className="flex items-center justify-between mb-4">
        <div>
          <h3 className="text-lg font-bold text-[var(--text-primary)]">Carpeta Digital</h3>
          <p className="text-sm text-[var(--text-secondary)]">Consolidado automático de documentos de {documentos.length} registros</p>
        </div>
        <div className="flex items-center gap-2">
          <span className="text-sm font-semibold text-[var(--text-secondary)]">Búsqueda:</span>
          <div className="relative">
            <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 text-[var(--text-muted)]" size={14} />
            <input 
              type="text" 
              placeholder="Buscar documento..."
              value={searchTerm}
              onChange={(e) => { setSearchTerm(e.target.value); setCurrentPage(1); }}
              className="pl-8 pr-3 py-1.5 bg-[var(--bg-base)] border border-[var(--border-default)] rounded-md text-sm focus:border-blue-500 outline-none w-48 transition-all focus:w-64" 
            />
          </div>
        </div>
      </div>

      <div className="bg-[var(--bg-surface)] border border-[var(--border-default)] rounded-xl overflow-hidden shadow-sm">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm whitespace-nowrap">
            <thead className="bg-[var(--bg-base)]/80 border-b border-[var(--border-default)]">
              <tr>
                <th className="px-5 py-3 font-bold text-[var(--text-primary)] w-16">Tipo</th>
                <th className="px-5 py-3 font-bold text-[var(--text-primary)]">Documento</th>
                <th className="px-5 py-3 font-bold text-[var(--text-primary)]">Periodo / Fecha</th>
                <th className="px-5 py-3 font-bold text-[var(--text-primary)]">Estado</th>
                <th className="px-5 py-3 font-bold text-[var(--text-primary)]">Firma Legal</th>
                <th className="px-5 py-3 font-bold text-[var(--text-primary)] text-right">Archivo</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border-subtle)]">
              {currentDocs.length > 0 ? currentDocs.map((doc) => (
                <tr key={doc.id} className="hover:bg-[var(--bg-elevated)] transition-colors">
                  <td className="px-5 py-3">
                    <span className={`inline-flex items-center px-2 py-1 rounded text-[10px] font-bold uppercase tracking-wider border ${getTypeStyle(doc.tipo)}`}>
                      {doc.tipo}
                    </span>
                  </td>
                  <td className="px-5 py-3 font-semibold text-[var(--text-primary)]">
                    <div className="flex items-center gap-2">
                      <FileText size={16} className="text-zinc-400" />
                      {doc.titulo}
                    </div>
                  </td>
                  <td className="px-5 py-3 text-[var(--text-secondary)] tabular-nums">{doc.periodo ? fechaCL(doc.periodo) : "—"}</td>
                  <td className="px-5 py-3">
                    <span className="capitalize text-[var(--text-secondary)]">{doc.estado}</span>
                  </td>
                  <td className="px-5 py-3">
                    {doc.firmado ? (
                      <span className="inline-flex items-center gap-1.5 text-emerald-600 dark:text-emerald-500 font-medium text-xs">
                        <CheckCircle2 size={14} /> Firmado {doc.firmadaEn ? fechaCL(doc.firmadaEn) : ""}
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1.5 text-amber-600 dark:text-amber-500 font-medium text-xs">
                        <Clock size={14} /> Pendiente
                      </span>
                    )}
                  </td>
                  <td className="px-5 py-3 text-right">
                    {doc.pdfUrl ? (
                      <a 
                        href={doc.pdfUrl} 
                        target="_blank" 
                        rel="noopener noreferrer" 
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-blue-50 hover:bg-blue-100 dark:bg-blue-500/10 dark:hover:bg-blue-500/20 text-blue-600 rounded border border-blue-200 dark:border-blue-500/20 transition-colors text-xs font-bold"
                      >
                        <Download size={14} /> Descargar
                      </a>
                    ) : (
                      <span className="text-xs text-[var(--text-muted)] italic">No generado</span>
                    )}
                  </td>
                </tr>
              )) : (
                <tr>
                  <td colSpan={6} className="px-5 py-10 text-center text-[var(--text-secondary)] text-sm">
                    No se encontraron documentos en la carpeta digital.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        {/* Paginador */}
        <div className="px-5 py-4 border-t border-[var(--border-default)] flex items-center justify-between gap-4 bg-[var(--bg-base)]/50">
          <div className="text-xs font-medium text-[var(--text-secondary)]">
            Mostrando {(currentPage - 1) * itemsPerPage + 1} a {Math.min(currentPage * itemsPerPage, filteredDocs.length)} de {filteredDocs.length} registros
          </div>
          <div className="flex items-center gap-1">
            <button 
              onClick={() => setCurrentPage(1)} 
              disabled={currentPage === 1}
              className="px-3 py-1.5 rounded border border-[var(--border-default)] text-xs font-semibold text-[var(--text-secondary)] hover:bg-[var(--bg-elevated)] transition-colors disabled:opacity-50"
            >Primero</button>
            <button 
              onClick={() => setCurrentPage(p => Math.max(1, p - 1))} 
              disabled={currentPage === 1}
              className="px-3 py-1.5 rounded border border-[var(--border-default)] text-xs font-semibold text-[var(--text-secondary)] hover:bg-[var(--bg-elevated)] transition-colors disabled:opacity-50"
            >Anterior</button>
            
            <button className="px-3 py-1.5 rounded border border-blue-500 bg-blue-600 text-white text-xs font-bold shadow-sm">
              {currentPage}
            </button>
            
            <button 
              onClick={() => setCurrentPage(p => Math.min(totalPages, p + 1))} 
              disabled={currentPage === totalPages}
              className="px-3 py-1.5 rounded border border-[var(--border-default)] text-xs font-semibold text-[var(--text-secondary)] hover:bg-[var(--bg-elevated)] transition-colors disabled:opacity-50"
            >Siguiente</button>
            <button 
              onClick={() => setCurrentPage(totalPages)} 
              disabled={currentPage === totalPages}
              className="px-3 py-1.5 rounded border border-[var(--border-default)] text-xs font-semibold text-[var(--text-secondary)] hover:bg-[var(--bg-elevated)] transition-colors disabled:opacity-50"
            >Último</button>
          </div>
        </div>
      </div>
    </div>
  );
}
