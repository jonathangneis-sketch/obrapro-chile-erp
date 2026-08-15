"use client";

import React, { useEffect, useState } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { rrhhDocumentosApplicationService } from "@/lib/services/rrhhDocumentosApplicationService";
import type { Trabajador, DocumentosTrabajador } from "@/types/rrhh";
import { nombreCompleto, inicial, cargoLabel, fechaCL } from "@/lib/shared/trabajador";
import { FolderOpen, ChevronRight, Loader2, Search, FileText, AlertCircle, ExternalLink } from "lucide-react";
import Link from "next/link";

/**
 * Tipos de documento que el repositorio sabe guardar hoy
 * (`saveContractPDF`, `saveFiniquitoPDF`, `saveODIPDF`, `saveEPPPDF`).
 * Las claves coinciden con las que se escriben dentro del mapa `documentos`
 * del documento `trabajadores/{id}` — ver `DocumentosTrabajador`.
 */
const DOC_TYPES = [
  { key: "contrato", label: "Contrato de Trabajo", url: "contratoUrl", fecha: "contratoFecha" },
  { key: "finiquito", label: "Finiquito", url: "finiquitoUrl", fecha: "finiquitoFecha" },
  { key: "odi", label: "ODI (Obligación de Informar)", url: "odiUrl", fecha: "odiFecha" },
  { key: "epp", label: "Entrega de EPP", url: "eppUrl", fecha: "eppFecha" },
] as const;

export default function DocumentosEmpleadoPage() {
  const { sesion } = useAuth();
  const [trabajadores, setTrabajadores] = useState<Trabajador[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [selected, setSelected] = useState<string | null>(null);
  const [documentos, setDocumentos] = useState<DocumentosTrabajador | null>(null);
  const [loadingDocs, setLoadingDocs] = useState(false);

  useEffect(() => {
    if (!sesion?.organizationId) return;
    rrhhDocumentosApplicationService
      .listTrabajadoresActivos(sesion.organizationId)
      .then(setTrabajadores)
      .finally(() => setLoading(false));
  }, [sesion]);

  // Carga los documentos reales del trabajador seleccionado.
  useEffect(() => {
    if (!selected) {
      setDocumentos(null);
      return;
    }
    setLoadingDocs(true);
    rrhhDocumentosApplicationService
      .getDocumentosByTrabajador(selected)
      .then(setDocumentos)
      .finally(() => setLoadingDocs(false));
  }, [selected]);

  const filtered = trabajadores.filter((t) => {
    const q = search.toLowerCase();
    return nombreCompleto(t).toLowerCase().includes(q) || t.rut?.toLowerCase().includes(q);
  });

  const seleccionado = trabajadores.find((t) => t.id === selected);

  return (
    <div className="min-h-screen bg-[var(--bg-base)] text-[var(--text-primary)] pb-24 font-sans">
      <div className="border-b border-[var(--border-default)] bg-[var(--bg-surface)]/80 backdrop-blur-md sticky top-0 z-40">
        <div className="max-w-6xl mx-auto px-6 h-14 flex items-center gap-2 text-sm text-[var(--text-secondary)]">
          <Link href="/dashboard/rrhh" className="hover:text-[var(--text-primary)] transition-colors">RRHH</Link>
          <ChevronRight size={14} />
          <span className="text-[var(--text-primary)] font-semibold">Documentos Empleado</span>
        </div>
      </div>

      <div className="max-w-6xl mx-auto px-6 pt-8">
        <div className="mb-6 flex items-center gap-3">
          <div className="w-9 h-9 rounded-xl bg-indigo-500/10 text-indigo-500 flex items-center justify-center"><FolderOpen size={18} /></div>
          <div>
            <h1 className="text-xl font-bold">Carpeta Personal de Empleados</h1>
            <p className="text-xs text-[var(--text-secondary)]">Contratos, finiquitos, ODI y entrega de EPP firmados por cada trabajador.</p>
          </div>
        </div>

        <div className="flex gap-4">
          {/* Lista de trabajadores */}
          <div className="w-72 shrink-0">
            <div className="relative mb-3">
              <Search size={13} className="absolute left-3 top-1/2 -translate-y-1/2 text-[var(--text-muted)]" />
              <input type="text" placeholder="Buscar..." value={search} onChange={(e) => setSearch(e.target.value)}
                className="w-full bg-[var(--bg-surface)] border border-[var(--border-default)] rounded-lg py-2 pl-8 pr-3 text-xs placeholder:text-[var(--text-muted)] focus:outline-none focus:border-[var(--primary)]"
              />
            </div>
            <div className="bg-[var(--bg-surface)] border border-[var(--border-default)] rounded-xl overflow-hidden">
              {loading ? (
                <div className="flex justify-center py-8"><Loader2 size={18} className="animate-spin text-[var(--text-muted)]" /></div>
              ) : filtered.length === 0 ? (
                <div className="text-center py-8 text-xs text-[var(--text-muted)]">Sin resultados</div>
              ) : (
                <div className="divide-y divide-[var(--border-subtle)] max-h-[520px] overflow-y-auto">
                  {filtered.map((t) => (
                    <button key={t.id} onClick={() => setSelected(t.id)}
                      className={`w-full flex items-center gap-3 px-3 py-2.5 text-left transition-colors ${selected === t.id ? "bg-indigo-500/10" : "hover:bg-[var(--bg-elevated)]"}`}
                    >
                      <div className={`w-8 h-8 rounded-full flex items-center justify-center text-xs font-black shrink-0 ${selected === t.id ? "bg-indigo-500/20 text-indigo-500" : "bg-[var(--bg-elevated)] text-[var(--text-muted)]"}`}>
                        {inicial(t)}
                      </div>
                      <div>
                        <p className="text-xs font-semibold text-[var(--text-primary)]">{nombreCompleto(t)}</p>
                        <p className="text-[10px] text-[var(--text-muted)]">{cargoLabel(t.cargoId)}</p>
                      </div>
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Panel de documentos */}
          <div className="flex-1">
            {!selected ? (
              <div className="flex flex-col items-center justify-center h-80 border border-dashed border-[var(--border-default)] rounded-xl text-center p-8">
                <FolderOpen size={32} className="text-[var(--text-muted)] mb-3" />
                <p className="text-sm font-semibold text-[var(--text-primary)] mb-1">Selecciona un trabajador</p>
                <p className="text-xs text-[var(--text-muted)]">Verás sus documentos personales aquí.</p>
              </div>
            ) : loadingDocs ? (
              <div className="flex justify-center py-20"><Loader2 size={22} className="animate-spin text-[var(--text-muted)]" /></div>
            ) : (
              <div className="space-y-3">
                <p className="text-xs font-bold text-[var(--text-muted)] uppercase tracking-wider mb-4">
                  Documentos de {seleccionado ? nombreCompleto(seleccionado) : "—"}
                </p>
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
                        // La subida se hace desde el módulo que emite cada documento
                        // (Contratos, Finiquitos, Prevención), que es donde se genera
                        // el PDF y su hash. Duplicar aquí un uploader suelto permitiría
                        // adjuntar un archivo sin el documento firmado que lo respalda.
                        <span className="text-[10px] text-[var(--text-muted)] italic px-3">
                          Se carga desde su módulo
                        </span>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
