"use client";

import { mensajeErrorUsuario } from "@/lib/utils/mensajeError";
import { contieneTexto } from "@/lib/utils/contieneTexto";
import React, { useEffect, useState, useCallback } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { Loader2, Download, Search, FileText, CheckCircle2, Clock } from "lucide-react";
import { toast } from "sonner";
import { fechaCL } from "@/lib/shared/trabajador";
import { authFetch, mensajeDeError } from "@/lib/utils/authFetch";
import { B2BPanel } from "@/components/b2b/B2BPanel";
import { B2BButton } from "@/components/b2b/B2BButton";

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
      const res = await authFetch(`/api/rrhh/trabajadores/${trabajadorId}/documentos`);
      if (!res.ok) throw new Error(await mensajeDeError(res, "No se pudo cargar el expediente digital."));
      const json = await res.json();
      if (json.ok && Array.isArray(json.documentos)) {
        setDocumentos(json.documentos);
      }
    } catch (err) {
      console.error(err);
      toast.error(mensajeErrorUsuario(err, "Error al cargar la carpeta digital."));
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
    contieneTexto(d.titulo, searchTerm.toLowerCase()) || 
    contieneTexto(d.tipo, searchTerm.toLowerCase())
  );

  const totalPages = Math.ceil(filteredDocs.length / itemsPerPage) || 1;
  const currentDocs = filteredDocs.slice((currentPage - 1) * itemsPerPage, currentPage * itemsPerPage);

  const getTypeStyle = (tipo: string) => {
    switch(tipo) {
      case "contrato": return "bg-[color-mix(in_srgb,var(--status-info)_12%,transparent)] text-[var(--status-info)] border-[color-mix(in_srgb,var(--status-info)_30%,transparent)]";
      case "liquidacion": return "bg-[color-mix(in_srgb,var(--status-success)_12%,transparent)] text-[var(--status-success)] border-[color-mix(in_srgb,var(--status-success)_30%,transparent)]";
      case "finiquito": return "bg-[color-mix(in_srgb,var(--status-error)_12%,transparent)] text-[var(--status-error)] border-[color-mix(in_srgb,var(--status-error)_30%,transparent)]";
      case "permiso": return "bg-[color-mix(in_srgb,var(--status-warning)_12%,transparent)] text-[var(--status-warning)] border-[color-mix(in_srgb,var(--status-warning)_30%,transparent)]";
      default: return "bg-[var(--bg-base)] text-[var(--text-secondary)] border-[var(--border-subtle)]";
    }
  };

  return (
    <div className="space-y-4 animate-in fade-in duration-300">
      
      <div className="flex flex-wrap items-center justify-between gap-4 mb-4">
        <div className="min-w-0">
          <h3 className="text-titulo font-bold text-[var(--text-primary)]">Carpeta Digital</h3>
          <p className="text-cuerpo text-[var(--text-secondary)]">Consolidado automático de documentos de {documentos.length} registros</p>
        </div>
        <div className="flex flex-wrap items-center gap-2 min-w-0">
          <span className="text-cuerpo font-semibold text-[var(--text-secondary)]">Búsqueda:</span>
          <div className="relative min-w-0 max-w-full">
            <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 text-[var(--text-muted)]" size={14} />
            <input aria-label="Buscar documento..." 
              type="text" 
              placeholder="Buscar documento..."
              value={searchTerm}
              onChange={(e) => { setSearchTerm(e.target.value); setCurrentPage(1); }}
              className="pl-8 pr-3 py-2 bg-[var(--bg-base)] border border-[var(--border-default)] rounded-md text-cuerpo focus:border-[var(--status-info)] outline-none w-48 max-w-full transition-[width] focus:w-64" 
            />
          </div>
        </div>
      </div>

      <B2BPanel className="overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-cuerpo whitespace-nowrap">
            <thead className="bg-[var(--bg-base)]/80 border-b border-[var(--border-default)]">
              <tr>
                <th className="px-6 py-4 font-bold text-[var(--text-primary)] w-16">Tipo</th>
                <th className="px-6 py-4 font-bold text-[var(--text-primary)]">Documento</th>
                <th className="px-6 py-4 font-bold text-[var(--text-primary)]">Periodo / Fecha</th>
                <th className="px-6 py-4 font-bold text-[var(--text-primary)]">Estado</th>
                <th className="px-6 py-4 font-bold text-[var(--text-primary)]">Firma Legal</th>
                <th className="px-6 py-4 font-bold text-[var(--text-primary)] text-right">Archivo</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border-subtle)]">
              {currentDocs.length > 0 ? currentDocs.map((doc) => (
                <tr key={doc.id} className="hover:bg-[var(--bg-elevated)] transition-colors">
                  <td className="px-6 py-4">
                    <span className={`inline-flex items-center px-2 py-1 rounded text-caption font-bold uppercase tracking-wider border ${getTypeStyle(doc.tipo)}`}>
                      {doc.tipo}
                    </span>
                  </td>
                  <td className="px-6 py-4 font-semibold text-[var(--text-primary)]">
                    <div className="flex items-center gap-2">
                      <FileText size={16} className="text-[var(--text-muted)]" />
                      {doc.titulo}
                    </div>
                  </td>
                  <td className="px-6 py-4 text-[var(--text-secondary)] tabular-nums">{doc.periodo ? fechaCL(doc.periodo) : "—"}</td>
                  <td className="px-6 py-4">
                    <span className="capitalize text-[var(--text-secondary)]">{doc.estado}</span>
                  </td>
                  <td className="px-6 py-4">
                    {doc.firmado ? (
                      <span className="inline-flex items-center gap-2 text-[var(--status-success)] font-medium text-caption">
                        <CheckCircle2 size={14} /> Firmado {doc.firmadaEn ? fechaCL(doc.firmadaEn) : ""}
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-2 text-[var(--status-warning)] font-medium text-caption">
                        <Clock size={14} /> Pendiente
                      </span>
                    )}
                  </td>
                  <td className="px-6 py-4 text-right">
                    {doc.pdfUrl ? (
                      <a 
                        href={doc.pdfUrl} 
                        target="_blank" 
                        rel="noopener noreferrer" 
                        className="inline-flex items-center gap-2 px-4 py-2 bg-[color-mix(in_srgb,var(--status-info)_8%,transparent)] hover:bg-[color-mix(in_srgb,var(--status-info)_12%,transparent)] text-[var(--status-info)] rounded border border-[color-mix(in_srgb,var(--status-info)_30%,transparent)] transition-colors text-caption font-bold"
                      >
                        <Download size={14} /> Descargar
                      </a>
                    ) : (
                      <span className="text-caption text-[var(--text-muted)] italic">No generado</span>
                    )}
                  </td>
                </tr>
              )) : (
                <tr>
                  <td colSpan={6} className="px-6 py-10 text-center text-[var(--text-secondary)] text-cuerpo">
                    No se encontraron documentos en la carpeta digital.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        {/* Paginador */}
        <div className="px-6 py-4 border-t border-[var(--border-default)] flex flex-wrap items-center justify-between gap-4 bg-[var(--bg-base)]/50">
          <div className="text-caption font-medium text-[var(--text-secondary)]">
            Mostrando {(currentPage - 1) * itemsPerPage + 1} a {Math.min(currentPage * itemsPerPage, filteredDocs.length)} de {filteredDocs.length} registros
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button 
              onClick={() => setCurrentPage(1)} 
              disabled={currentPage === 1}
              className="px-4 py-2 rounded border border-[var(--border-default)] text-caption font-semibold text-[var(--text-secondary)] hover:bg-[var(--bg-elevated)] transition-colors disabled:opacity-50"
            >Primero</button>
            <button 
              onClick={() => setCurrentPage(p => Math.max(1, p - 1))} 
              disabled={currentPage === 1}
              className="px-4 py-2 rounded border border-[var(--border-default)] text-caption font-semibold text-[var(--text-secondary)] hover:bg-[var(--bg-elevated)] transition-colors disabled:opacity-50"
            >Anterior</button>
            
            <B2BButton tamano="sm">
              {currentPage}
            </B2BButton>
            
            <button 
              onClick={() => setCurrentPage(p => Math.min(totalPages, p + 1))} 
              disabled={currentPage === totalPages}
              className="px-4 py-2 rounded border border-[var(--border-default)] text-caption font-semibold text-[var(--text-secondary)] hover:bg-[var(--bg-elevated)] transition-colors disabled:opacity-50"
            >Siguiente</button>
            <button 
              onClick={() => setCurrentPage(totalPages)} 
              disabled={currentPage === totalPages}
              className="px-4 py-2 rounded border border-[var(--border-default)] text-caption font-semibold text-[var(--text-secondary)] hover:bg-[var(--bg-elevated)] transition-colors disabled:opacity-50"
            >Último</button>
          </div>
        </div>
      </B2BPanel>
    </div>
  );
}
