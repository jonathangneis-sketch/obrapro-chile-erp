"use client";

import React, { useState, useEffect, startTransition } from "react";
import {
  FileText,
  FileSpreadsheet,
  UploadCloud,
  CheckCircle2,
  Loader2,
  Trash2,
  AlertCircle,
} from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import { cn } from "@/lib/utils";

interface UploadedDocument {
  id: string;
  name: string;
  type: string;
  size: number;
  status: "SUCCESS" | "PROCESSING" | "ERROR";
  uploadedAt: string;
}

interface DocumentRepositoryProps {
  asignaturaId: string;
  unidadId: string;
}

export default function DocumentRepository({
  asignaturaId,
  unidadId,
}: DocumentRepositoryProps) {
  const [documents, setDocuments] = useState<UploadedDocument[]>([]);
  const [isDragging, setIsDragging] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");

  const storageKey = `docs_repo_${asignaturaId}_${unidadId}`;

  // Cargar documentos desde localStorage al montar
  useEffect(() => {
    try {
      const stored = localStorage.getItem(storageKey);
      startTransition(() => {
        setDocuments(stored ? JSON.parse(stored) : []);
      });
    } catch (err) {
      console.error("Error al cargar historial de documentos:", err);
      startTransition(() => setDocuments([]));
    }
  }, [storageKey]);

  // Guardar en localStorage cada vez que cambia el estado
  const saveDocuments = (updatedDocs: UploadedDocument[]) => {
    setDocuments(updatedDocs);
    try {
      localStorage.setItem(storageKey, JSON.stringify(updatedDocs));
    } catch (err) {
      console.error("Error al persistir documentos:", err);
    }
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(true);
  };

  const handleDragLeave = () => {
    setIsDragging(false);
  };

  const handleDrop = async (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    setErrorMsg("");

    const files = Array.from(e.dataTransfer.files);
    if (files.length > 0) {
      await processUpload(files[0]);
    }
  };

  const handleFileSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    setErrorMsg("");
    const files = Array.from(e.target.files || []);
    if (files.length > 0) {
      await processUpload(files[0]);
    }
  };

  const processUpload = async (file: File) => {
    // Validar extensión (.pdf, .pptx, .xlsx)
    const ext = file.name.split(".").pop()?.toLowerCase();
    const validExtensions = ["pdf", "pptx", "xlsx"];

    if (!ext || !validExtensions.includes(ext)) {
      setErrorMsg(
        "Extensión no válida. Solo se admiten archivos PDF, PPTX y XLSX.",
      );
      return;
    }

    setIsUploading(true);

    // Crear objeto temporal de carga
    const tempId = `doc_${Date.now()}`;
    const newDoc: UploadedDocument = {
      id: tempId,
      name: file.name,
      type: file.type || ext,
      size: file.size,
      status: "PROCESSING",
      uploadedAt: new Date().toISOString(),
    };

    saveDocuments([newDoc, ...documents]);

    const formData = new FormData();
    formData.append("file", file);

    try {
      const response = await fetch("/api/academia/upload", {
        method: "POST",
        body: formData,
      });

      if (!response.ok) {
        throw new Error("Fallo en la subida al servidor.");
      }

      const data = await response.json();

      if (data.success) {
        // Actualizar estado del documento a SUCCESS
        const updated = documents.map((doc) =>
          doc.id === tempId ? { ...doc, status: "SUCCESS" as const } : doc,
        );
        // Si no se encuentra en el estado previo (ej. sincronía), forzar adición
        const finalDocs = updated.some((doc) => doc.id === tempId)
          ? updated
          : [{ ...newDoc, status: "SUCCESS" as const }, ...documents];

        saveDocuments(finalDocs);
      } else {
        throw new Error();
      }
    } catch (err) {
      const updated = documents.map((doc) =>
        doc.id === tempId ? { ...doc, status: "ERROR" as const } : doc,
      );
      saveDocuments(
        updated.some((doc) => doc.id === tempId)
          ? updated
          : [{ ...newDoc, status: "ERROR" as const }, ...documents],
      );
      setErrorMsg(`Error al subir el archivo: ${file.name}`);
    } finally {
      setIsUploading(false);
    }
  };

  const removeDocument = (id: string) => {
    const filtered = documents.filter((doc) => doc.id !== id);
    saveDocuments(filtered);
  };

  const formatSize = (bytes: number) => {
    if (bytes < 1024) return `${bytes} B`;
    const kb = bytes / 1024;
    if (kb < 1024) return `${kb.toFixed(1)} KB`;
    const mb = kb / 1024;
    return `${mb.toFixed(1)} MB`;
  };

  const getFileIcon = (name: string) => {
    const ext = name.split(".").pop()?.toLowerCase();
    if (ext === "xlsx")
      return <FileSpreadsheet className="text-[var(--status-success)]" size={16} />;
    if (ext === "pptx")
      return <FileText className="text-[var(--status-warning)]" size={16} />;
    return <FileText className="text-[var(--status-error)]" size={16} />;
  };

  return (
    <div className="bg-[var(--bg-surface)]/40 border border-[var(--border-subtle)] rounded-none p-6 shadow-sm flex flex-col backdrop-blur-md overflow-auto">
      <h3 className="text-[11px] font-black text-[var(--text-secondary)] uppercase tracking-widest flex items-center gap-2 mb-6">
        <UploadCloud size={14} /> Biblioteca Interactiva Local
      </h3>

      {/* Drag and Drop Zone */}
      <div
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        onDrop={handleDrop}
        className={cn(
          "border-2 border-dashed rounded-2xl p-6 flex flex-col items-center justify-center cursor-pointer transition-all duration-300 relative group",
          isDragging
            ? "border-[var(--status-info)] bg-[color-mix(in_srgb,var(--status-info)_5%,transparent)]"
            : "border-[var(--border-subtle)] bg-[var(--bg-base)]/50/30 hover:border-[color-mix(in_srgb,var(--status-info)_50%,transparent)] hover:bg-[var(--bg-surface)] dark:hover:bg-[var(--bg-surface)]/50",
        )}
      >
        <input
          type="file"
          accept=".pdf,.pptx,.xlsx"
          onChange={handleFileSelect}
          className="absolute inset-0 opacity-0 cursor-pointer"
          disabled={isUploading}
        />

        <div className="w-10 h-10 rounded-full bg-[color-mix(in_srgb,var(--status-info)_10%,transparent)] text-[var(--status-info)] flex items-center justify-center mb-3 group-hover:scale-105 transition-transform">
          {isUploading ? (
            <Loader2 className="animate-spin" size={18} />
          ) : (
            <UploadCloud size={18} />
          )}
        </div>

        <p className="text-[10px] font-black text-[var(--text-primary)] dark:text-[var(--text-secondary)] uppercase tracking-wider text-center">
          {isUploading
            ? "Cargando archivo..."
            : "Arrastra o selecciona archivo"}
        </p>
        <p className="text-[9.5px] font-bold text-[var(--text-muted)] uppercase tracking-widest mt-1 text-center">
          Soporta PDF, PPTX y XLSX
        </p>
      </div>

      {errorMsg && (
        <div className="mt-4 p-3 bg-[color-mix(in_srgb,var(--status-error)_10%,transparent)] border border-[color-mix(in_srgb,var(--status-error)_20%,transparent)] text-[var(--status-error)] rounded-xl text-[9.5px] font-black uppercase tracking-wider flex items-center gap-2">
          <AlertCircle size={12} className="shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}

      {/* Uploaded Documents List */}
      <div className="mt-6 flex-1 overflow-y-auto max-h-[250px] custom-scrollbar">
        <table className="w-full border-collapse">
          <thead>
            <tr className="border-b border-[var(--border-subtle)]/80">
              <th className="py-2.5 text-left text-[9.5px] font-black uppercase tracking-widest text-[var(--text-muted)]">
                Nombre
              </th>
              <th className="py-2.5 text-right text-[9.5px] font-black uppercase tracking-widest text-[var(--text-muted)] w-20">
                Tamaño
              </th>
              <th className="py-2.5 text-center text-[9.5px] font-black uppercase tracking-widest text-[var(--text-muted)] w-24">
                Estado
              </th>
              <th className="py-2.5 w-10"></th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[var(--border-subtle)]">
            <AnimatePresence initial={false}>
              {documents.map((doc) => (
                <motion.tr
                  initial={{ opacity: 0, height: 0 }}
                  animate={{ opacity: 1, height: "auto" }}
                  exit={{ opacity: 0, height: 0 }}
                  key={doc.id}
                  className="hover:bg-[var(--bg-base)]/50 dark:hover:bg-[var(--bg-surface)]/20 group transition-colors"
                >
                  <td className="py-3 pr-2">
                    <div className="flex items-center gap-2 overflow-hidden">
                      {getFileIcon(doc.name)}
                      <span
                        className="text-[10px] font-black text-[var(--text-primary)] dark:text-[var(--text-secondary)] truncate uppercase"
                        title={doc.name}
                      >
                        {doc.name}
                      </span>
                    </div>
                  </td>
                  <td className="py-3 text-right">
                    <span className="text-[9.5px] font-mono font-bold text-[var(--text-muted)]">
                      {formatSize(doc.size)}
                    </span>
                  </td>
                  <td className="py-3 text-center">
                    <span
                      className={cn(
                        "px-2 py-0.5 rounded-full text-[9.5px] font-black uppercase tracking-wider inline-block",
                        doc.status === "SUCCESS" &&
                          "bg-[color-mix(in_srgb,var(--status-success)_10%,transparent)] text-[var(--status-success)]",
                        doc.status === "PROCESSING" &&
                          "bg-[color-mix(in_srgb,var(--status-info)_10%,transparent)] text-[var(--status-info)] animate-pulse",
                        doc.status === "ERROR" && "bg-[color-mix(in_srgb,var(--status-error)_10%,transparent)] text-[var(--status-error)]",
                      )}
                    >
                      {doc.status}
                    </span>
                  </td>
                  <td className="py-3 text-center">
                    <button
                      onClick={() => removeDocument(doc.id)}
                      className="p-1.5 text-[var(--text-secondary)] hover:text-[var(--status-error)] rounded-lg transition-colors opacity-0 group-hover:opacity-100"
                    >
                      <Trash2 size={12} />
                    </button>
                  </td>
                </motion.tr>
              ))}
            </AnimatePresence>
            {documents.length === 0 && (
              <tr>
                <td colSpan={4} className="py-12 text-center">
                  <p className="text-[9.5px] font-black text-[var(--text-secondary)] uppercase tracking-widest">
                    Sin documentos subidos en esta unidad
                  </p>
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
