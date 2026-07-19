"use client";

import React, { useState } from "react";
import { X, FileDown, Printer, ChevronRight, AlertCircle } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import { cn } from "@/lib/utils";

// ── Types ──────────────────────────────────────────────────────────────────────

export interface MemoriaSection {
  titulo: string;
  contenido: string | React.ReactNode;
}

export interface MemoriaPreviewProps {
  /** Whether the modal is open */
  isOpen: boolean;
  /** Close callback */
  onClose: () => void;
  /** Speciality name shown in header (e.g. "Eléctrica", "Sanitaria") */
  especialidad: string;
  /** Normativa reference (e.g. "RIC N°4 SEC 2021") */
  normativa: string;
  /** Project metadata */
  proyecto: {
    nombre: string;
    mandante: string;
    direccion: string;
    region: string;
    tipo: string;
    superficie: number;
    profesionalResponsable?: string;
    permisoEdificacion?: string;
  };
  /** Main sections of the memoria */
  secciones: MemoriaSection[];
  /** Optional callback — if provided, "Exportar PDF" button shows */
  onExportPDF?: () => void | Promise<void>;
}

// ── Component ──────────────────────────────────────────────────────────────────

export default function MemoriaPreview({
  isOpen,
  onClose,
  especialidad,
  normativa,
  proyecto,
  secciones,
  onExportPDF,
}: MemoriaPreviewProps) {
  const [exporting, setExporting] = useState(false);
  const [exportError, setExportError] = useState<string | null>(null);
  const fechaActual = new Date().toLocaleDateString("es-CL", {
    year: "numeric",
    month: "long",
    day: "numeric",
  });

  const handleExport = async () => {
    if (!onExportPDF) return;
    setExporting(true);
    setExportError(null);
    try {
      await onExportPDF();
    } catch (err) {
      setExportError(
        err instanceof Error ? err.message : "Error al exportar PDF",
      );
    } finally {
      setExporting(false);
    }
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <>
          {/* Backdrop */}
          <motion.div
            key="backdrop"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="fixed inset-0 bg-[var(--bg-surface)]/60 backdrop-blur-sm z-[100]"
          />

          {/* Drawer */}
          <motion.div
            key="drawer"
            initial={{ opacity: 0, x: "100%" }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: "100%" }}
            transition={{ type: "spring", damping: 28, stiffness: 300 }}
            className="fixed inset-y-0 right-0 z-[101] w-full max-w-3xl flex flex-col bg-[var(--bg-surface)] shadow-2xl"
          >
            {/* ── Header ──────────────────────────────────────────────── */}
            <div className="flex items-center justify-between px-8 py-6 border-b border-[var(--border-subtle)] bg-engineering-navy text-white flex-shrink-0">
              <div className="space-y-0.5">
                <p className="text-[9px] font-black uppercase tracking-[0.3em] text-white/60">
                  Preview Memoria Técnica
                </p>
                <h2 className="text-lg font-black uppercase tracking-tight">
                  Instalaciones {especialidad}
                </h2>
                <p className="text-[9px] font-bold text-white/50 uppercase tracking-widest">
                  {normativa}
                </p>
              </div>
              <div className="flex items-center gap-3">
                {onExportPDF && (
                  <button
                    onClick={handleExport}
                    disabled={exporting}
                    className={cn(
                      "flex items-center gap-2 px-5 py-2.5 rounded-xl text-[10px] font-black uppercase tracking-widest transition-all",
                      exporting
                        ? "bg-[var(--bg-surface)]/10 text-white/40 cursor-wait"
                        : "bg-engineering-red text-white hover:bg-red-700 shadow-lg shadow-red-900/30",
                    )}
                  >
                    <FileDown size={14} />
                    {exporting ? "Exportando..." : "Exportar PDF"}
                  </button>
                )}
                <button
                  onClick={onClose}
                  className="p-2.5 rounded-xl bg-[var(--bg-surface)]/10 hover:bg-[var(--bg-surface)]/20 transition-colors text-white"
                >
                  <X size={18} />
                </button>
              </div>
            </div>

            {/* ── Error banner ────────────────────────────────────────── */}
            {exportError && (
              <div className="flex items-center gap-3 px-8 py-3 bg-red-50 border-b border-red-100 text-red-700 text-xs font-bold">
                <AlertCircle size={14} />
                {exportError}
              </div>
            )}

            {/* ── Scrollable A4 Preview ────────────────────────────────── */}
            <div className="flex-1 overflow-y-auto bg-[var(--bg-elevated)] p-8">
              {/* A4 paper simulation */}
              <div
                className="mx-auto bg-[var(--bg-surface)] shadow-xl"
                style={{
                  width: "210mm",
                  maxWidth: "100%",
                  minHeight: "297mm",
                  padding: "20mm 25mm",
                  fontFamily: "Georgia, 'Times New Roman', serif",
                  fontSize: "10pt",
                  lineHeight: 1.6,
                  color: "#111",
                }}
              >
                {/* ── Portada ─────────────────────────────────────────── */}
                <div className="text-center mb-12 pb-8 border-b-2 border-[var(--border-subtle)]">
                  <div
                    className="inline-block px-6 py-2 mb-6 text-white text-[8pt] font-bold uppercase tracking-[0.3em]"
                    style={{ background: "#1B365D" }}
                  >
                    República de Chile — Ingeniería Civil
                  </div>
                  <h1
                    className="text-[22pt] font-black uppercase tracking-tight mb-2"
                    style={{ color: "#1B365D" }}
                  >
                    Memoria de Cálculo
                  </h1>
                  <h2
                    className="text-[14pt] font-bold mb-6"
                    style={{ color: "#E20613" }}
                  >
                    Instalaciones {especialidad}
                  </h2>
                  <p className="text-[9pt] text-[var(--text-secondary)] uppercase tracking-widest mb-8">
                    {normativa}
                  </p>

                  {/* Project data table */}
                  <table className="w-full text-left text-[9pt] border-collapse mt-6">
                    <tbody>
                      {[
                        ["Proyecto", proyecto.nombre],
                        ["Mandante", proyecto.mandante],
                        ["Dirección", proyecto.direccion],
                        ["Región", proyecto.region],
                        ["Tipo de Obra", proyecto.tipo],
                        ["Superficie", `${proyecto.superficie} m²`],
                        [
                          "Prof. Responsable",
                          proyecto.profesionalResponsable || "—",
                        ],
                        [
                          "Permiso Edificación",
                          proyecto.permisoEdificacion || "—",
                        ],
                        ["Fecha", fechaActual],
                      ].map(([k, v]) => (
                        <tr key={k} className="border-b border-[var(--border-subtle)]">
                          <td className="py-1.5 pr-4 font-bold text-[var(--text-secondary)] uppercase text-[8pt] tracking-wide w-44">
                            {k}
                          </td>
                          <td
                            className="py-1.5 font-semibold"
                            style={{ color: "#1B365D" }}
                          >
                            {v}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                {/* ── Índice ──────────────────────────────────────────── */}
                <div className="mb-10">
                  <h3
                    className="text-[11pt] font-black uppercase tracking-wide mb-4"
                    style={{
                      color: "#1B365D",
                      borderBottom: "2px solid #E20613",
                      paddingBottom: 4,
                    }}
                  >
                    Índice
                  </h3>
                  <ol className="space-y-1">
                    {secciones.map((s, i) => (
                      <li
                        key={i}
                        className="flex items-center gap-2 text-[9pt]"
                      >
                        <span
                          className="font-bold"
                          style={{ color: "#1B365D" }}
                        >
                          {i + 1}.
                        </span>
                        <span className="flex-1 border-b border-dotted border-[var(--border-default)]" />
                        <span className="font-semibold">{s.titulo}</span>
                        <ChevronRight size={10} className="text-[var(--text-muted)]" />
                      </li>
                    ))}
                  </ol>
                </div>

                {/* ── Secciones ───────────────────────────────────────── */}
                {secciones.map((s, i) => (
                  <div key={i} className="mb-8">
                    <h3
                      className="text-[11pt] font-black uppercase tracking-wide mb-3"
                      style={{
                        color: "#1B365D",
                        borderBottom: "1px solid #e0e8f4",
                        paddingBottom: 4,
                      }}
                    >
                      {i + 1}. {s.titulo}
                    </h3>
                    {typeof s.contenido === "string" ? (
                      <p className="text-[9pt] leading-relaxed text-[var(--text-primary)] whitespace-pre-line">
                        {s.contenido}
                      </p>
                    ) : (
                      <div className="text-[9pt] leading-relaxed">
                        {s.contenido}
                      </div>
                    )}
                  </div>
                ))}

                {/* ── Firma ───────────────────────────────────────────── */}
                <div className="mt-16 pt-8 border-t-2 border-[var(--border-subtle)] grid grid-cols-2 gap-16">
                  <div className="text-center">
                    <div className="border-t border-[var(--border-default)] pt-2 mt-10 text-[8pt] text-[var(--text-secondary)]">
                      Profesional Responsable
                      <br />
                      <span className="font-bold">
                        {proyecto.profesionalResponsable ||
                          "________________________________"}
                      </span>
                    </div>
                  </div>
                  <div className="text-center">
                    <div className="border-t border-[var(--border-default)] pt-2 mt-10 text-[8pt] text-[var(--text-secondary)]">
                      Mandante
                      <br />
                      <span className="font-bold">{proyecto.mandante}</span>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* ── Footer ──────────────────────────────────────────────── */}
            <div className="flex items-center justify-between px-8 py-4 border-t border-[var(--border-subtle)] bg-[var(--bg-base)] flex-shrink-0">
              <p className="text-[9px] font-bold text-[var(--text-muted)] uppercase tracking-widest">
                ObraPro Chile — Generado {fechaActual}
              </p>
              <div className="flex gap-3">
                <button
                  onClick={() => window.print()}
                  className="flex items-center gap-2 px-4 py-2 rounded-xl border border-[var(--border-subtle)] text-[9px] font-black uppercase tracking-widest text-[var(--text-secondary)] hover:text-engineering-navy hover:border-engineering-navy/30 transition-all"
                >
                  <Printer size={12} />
                  Imprimir
                </button>
                <button
                  onClick={onClose}
                  className="px-4 py-2 rounded-xl border border-[var(--border-subtle)] text-[9px] font-black uppercase tracking-widest text-[var(--text-secondary)] hover:text-engineering-red hover:border-engineering-red/30 transition-all"
                >
                  Cerrar
                </button>
              </div>
            </div>
          </motion.div>
        </>
      )}
    </AnimatePresence>
  );
}
