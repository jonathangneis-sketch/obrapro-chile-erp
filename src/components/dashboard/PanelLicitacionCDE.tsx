"use client";

import React, { useState, useEffect, useRef } from "react";
import { toast } from "sonner";
import { motion, AnimatePresence } from "framer-motion";
import {
  FolderArchive,
  UploadCloud,
  FileText,
  FileBadge,
  HardHat,
  Truck,
  ShieldAlert,
  Bot,
  Send,
  Search,
  CheckCircle2,
  AlertCircle,
  FilePlus,
  Download,
  Trash2,
  Check,
} from "lucide-react";
import {
  TechnicalGlass,
  EngineeringCard,
} from "@/components/kernel/BaseElements";
import { cn } from "@/lib/utils";
import { cdeService, CDEDocumento } from "@/lib/services/cdeService";

const FOLDERS = [
  { id: "legales", label: "Antecedentes Legales", icon: FileBadge },
  { id: "equipo", label: "Equipo Profesional", icon: HardHat },
  { id: "prevencion", label: "Prevención de Riesgos", icon: ShieldAlert },
  { id: "maquinaria", label: "Inventario Maquinarias", icon: Truck },
  { id: "tecnicos", label: "Planos y EETT", icon: FileText },
];

export function PanelLicitacionCDE({
  proyectoId,
}: {
  proyectoId: string | null;
}) {
  const [activeFolder, setActiveFolder] = useState("legales");
  const [searchQuery, setSearchQuery] = useState("");
  const [docs, setDocs] = useState<CDEDocumento[]>([]);
  const [uploadProgress, setUploadProgress] = useState<number | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!proyectoId) return;
    const unsub = cdeService.subscribeToDocuments(
      proyectoId,
      activeFolder,
      (data) => {
        setDocs(data);
      },
    );
    return () => unsub();
  }, [proyectoId, activeFolder]);

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    if (!proyectoId) return;
    const file = e.target.files?.[0];
    if (!file) return;

    try {
      setUploadProgress(0);
      await cdeService.uploadDocument(
        proyectoId,
        activeFolder,
        file,
        (progress) => {
          setUploadProgress(Math.round(progress));
        },
      );
    } catch (error) {
      console.error("Error al subir documento:", error);
      toast.error("No se pudo subir el documento. Revisa tu conexión o permisos.");
    } finally {
      setUploadProgress(null);
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  };

  const handleVerify = async (docId: string) => {
    if (!proyectoId) return;
    await cdeService.updateDocumentStatus(proyectoId, docId, "Aprobado");
  };

  const handleDelete = async (doc: CDEDocumento) => {
    if (!proyectoId) return;
    if (confirm(`¿Estás seguro de que deseas eliminar ${doc.nombre}?`)) {
      await cdeService.deleteDocument(
        proyectoId,
        doc.id,
        doc.nombre,
        doc.folderId,
      );
    }
  };

  const filteredDocs = docs.filter((d) =>
    d.nombre.toLowerCase().includes(searchQuery.toLowerCase()),
  );

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
      {/* ── SIDEBAR CARPETAS ── */}
      <div className="lg:col-span-3 space-y-4">
        <TechnicalGlass className="p-4">
          <div className="flex items-center gap-3 px-2 mb-6 mt-2">
            <FolderArchive className="text-blue-500" size={20} />
            <h3 className="text-[11px] font-black uppercase tracking-widest text-[var(--text-primary)] dark:text-zinc-100">
              Índice de Anexos
            </h3>
          </div>
          <div className="space-y-2">
            {FOLDERS.map((folder) => (
              <button
                key={folder.id}
                onClick={() => setActiveFolder(folder.id)}
                className={cn(
                  "w-full flex items-center justify-between p-3 rounded-xl transition-all border",
                  activeFolder === folder.id
                    ? "bg-blue-600/10 border-blue-500/50 text-blue-500"
                    : "bg-[var(--bg-surface)] border-[var(--border-default)] text-[var(--text-secondary)] dark:text-[var(--text-muted)] hover:border-zinc-300 dark:border-zinc-700",
                )}
              >
                <div className="flex items-center gap-3">
                  <folder.icon size={16} />
                  <span className="text-[10px] font-bold uppercase tracking-wider">
                    {folder.label}
                  </span>
                </div>
              </button>
            ))}
          </div>
        </TechnicalGlass>

        {/* Auditor IA Mini Widget */}
        <EngineeringCard title="Auditor IA" variant="cyan">
          <div className="flex gap-4 mt-4">
            <div className="w-8 h-8 rounded-lg bg-cyan-500/10 border border-cyan-500/30 flex items-center justify-center text-cyan-500 shrink-0">
              <Bot size={16} />
            </div>
            <div>
              <p className="text-[9px] font-bold text-[var(--text-primary)] dark:text-zinc-300 leading-relaxed">
                Documentos enlazados en tiempo real con Firebase Storage listos
                para RAG.
              </p>
            </div>
          </div>
        </EngineeringCard>
      </div>

      {/* ── EXPLORADOR DE ARCHIVOS ── */}
      <div className="lg:col-span-9 space-y-6">
        {/* Barra de herramientas */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="relative flex-1 max-w-md">
            <Search
              className="absolute left-4 top-1/2 -translate-y-1/2 text-[var(--text-secondary)]"
              size={16}
            />
            <input
              type="text"
              placeholder="Buscar documento en carpeta actual..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full bg-[var(--bg-surface)] border border-[var(--border-default)] rounded-2xl pl-12 pr-4 py-3.5 text-[11px] font-bold text-[var(--text-primary)] dark:text-zinc-100 outline-none focus:border-blue-500 transition-all shadow-sm"
            />
          </div>

          <input
            type="file"
            ref={fileInputRef}
            onChange={handleFileChange}
            className="hidden"
          />
          <button
            onClick={() => fileInputRef.current?.click()}
            disabled={uploadProgress !== null}
            className="px-6 py-3.5 bg-blue-600 text-white rounded-2xl text-[10px] font-black uppercase tracking-widest hover:bg-blue-500 transition-all shadow-lg flex items-center gap-3 border border-blue-500 disabled:opacity-50"
          >
            <UploadCloud size={16} /> Cargar Anexo
          </button>
        </div>

        {/* Upload Progress Bar */}
        {uploadProgress !== null && (
          <div className="p-4 bg-[var(--bg-surface)] border border-blue-500/30 rounded-2xl flex flex-col gap-2">
            <div className="flex justify-between items-center text-[10px] font-black uppercase tracking-widest text-[var(--text-secondary)] dark:text-[var(--text-muted)]">
              <span>Subiendo documento...</span>
              <span className="text-blue-400">{uploadProgress}%</span>
            </div>
            <div className="w-full h-1.5 rounded-full bg-[var(--bg-base)] dark:bg-zinc-800 overflow-hidden">
              <motion.div
                className="h-full bg-blue-500"
                initial={{ width: 0 }}
                animate={{ width: `${uploadProgress}%` }}
              />
            </div>
          </div>
        )}

        {/* Área de archivos */}
        <TechnicalGlass className="p-6 min-h-[400px]">
          <div className="flex items-center justify-between border-b border-[var(--border-default)] pb-4 mb-6">
            <h3 className="text-[12px] font-black uppercase tracking-widest text-[var(--text-primary)] dark:text-zinc-100 flex items-center gap-3">
              {FOLDERS.find((f) => f.id === activeFolder)?.label}
            </h3>
            <span className="text-[10px] font-bold text-[var(--text-secondary)] uppercase tracking-widest">
              {filteredDocs.length} Archivos
            </span>
          </div>

          <div className="space-y-3">
            {filteredDocs.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-20 text-center border-2 border-dashed border-[var(--border-default)] rounded-2xl">
                <FilePlus className="text-[var(--text-primary)] mb-4" size={32} />
                <p className="text-[11px] font-bold text-[var(--text-secondary)] dark:text-[var(--text-muted)] uppercase tracking-widest">
                  Carpeta Vacía
                </p>
                <p className="text-[9px] text-[var(--text-secondary)] mt-2">
                  Haz clic en "Cargar Anexo" para subir documentos reales a
                  Firebase Storage.
                </p>
              </div>
            ) : (
              <AnimatePresence>
                {filteredDocs.map((doc) => (
                  <motion.div
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, x: -10 }}
                    key={doc.id}
                    className="flex items-center justify-between p-4 bg-[var(--bg-surface)]/50 border border-[var(--border-default)] rounded-xl hover:border-zinc-300 dark:border-zinc-700 transition-all group"
                  >
                    <div className="flex items-center gap-4">
                      <div className="p-2.5 bg-[var(--bg-base)] dark:bg-zinc-800 rounded-lg text-[var(--text-secondary)] dark:text-[var(--text-muted)] group-hover:text-blue-500 transition-colors">
                        <FileText size={18} />
                      </div>
                      <div>
                        <a
                          href={doc.storageUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-[11px] font-bold text-[var(--text-primary)] dark:text-zinc-100 hover:text-blue-400 transition-colors"
                        >
                          {doc.nombre}
                        </a>
                        <div className="flex items-center gap-3 mt-1">
                          <span className="text-[9px] font-bold text-[var(--text-secondary)] uppercase tracking-widest">
                            {doc.tipo}
                          </span>
                          <span className="text-[9px] text-[var(--text-secondary)]">•</span>
                          <span className="text-[9px] font-bold text-[var(--text-secondary)] uppercase tracking-widest">
                            {doc.tamanio}
                          </span>
                          <span className="text-[9px] text-[var(--text-secondary)]">•</span>
                          <span className="text-[9px] font-bold text-[var(--text-secondary)] uppercase tracking-widest">
                            {doc.fecha}
                          </span>
                        </div>
                      </div>
                    </div>
                    <div className="flex items-center gap-4">
                      {doc.estado === "Aprobado" ? (
                        <div className="flex items-center gap-1.5 px-2.5 py-1 rounded bg-green-500/10 border border-green-500/20 text-green-500">
                          <CheckCircle2 size={12} />
                          <span className="text-[8px] font-black uppercase tracking-widest">
                            Aprobado
                          </span>
                        </div>
                      ) : (
                        <div className="flex items-center gap-2">
                          <div className="flex items-center gap-1.5 px-2.5 py-1 rounded bg-orange-500/10 border border-orange-500/20 text-orange-500">
                            <AlertCircle size={12} />
                            <span className="text-[8px] font-black uppercase tracking-widest">
                              Pendiente
                            </span>
                          </div>
                          <button
                            onClick={() => handleVerify(doc.id)}
                            title="Aprobar Documento"
                            className="p-1.5 rounded bg-[var(--bg-base)] dark:bg-zinc-800 text-[var(--text-secondary)] dark:text-[var(--text-muted)] hover:text-green-400 hover:bg-zinc-700 transition-colors"
                          >
                            <Check size={14} />
                          </button>
                        </div>
                      )}

                      <div className="flex items-center gap-2 border-l border-[var(--border-default)] pl-4 ml-2">
                        <a
                          href={doc.storageUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="p-1.5 rounded text-[var(--text-secondary)] hover:text-blue-400 hover:bg-[var(--bg-base)] dark:bg-zinc-800 transition-colors"
                          title="Descargar/Ver"
                        >
                          <Download size={14} />
                        </a>
                        <button
                          onClick={() => handleDelete(doc)}
                          className="p-1.5 rounded text-[var(--text-secondary)] hover:text-red-400 hover:bg-[var(--bg-base)] dark:bg-zinc-800 transition-colors"
                          title="Eliminar"
                        >
                          <Trash2 size={14} />
                        </button>
                      </div>
                    </div>
                  </motion.div>
                ))}
              </AnimatePresence>
            )}
          </div>
        </TechnicalGlass>

        {/* Chat de Licitación Expandido */}
        <EngineeringCard
          title="Análisis Contextual"
          subtitle="Interacción directa con la documentación"
          variant="navy"
        >
          <div className="mt-4 relative">
            <input
              type="text"
              placeholder="Consultar al auditor sobre estos documentos específicos..."
              className="w-full bg-[var(--bg-surface)] border border-[var(--border-default)] rounded-2xl pl-6 pr-14 py-4 text-[11px] font-bold text-[var(--text-primary)] dark:text-zinc-100 outline-none focus:border-blue-500 transition-all shadow-sm"
            />
            <button className="absolute right-3 top-1/2 -translate-y-1/2 p-3 text-[var(--text-secondary)] hover:text-blue-500 transition-colors">
              <Send size={18} />
            </button>
          </div>
        </EngineeringCard>
      </div>
    </div>
  );
}
