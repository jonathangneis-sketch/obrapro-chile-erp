"use client";

import React, { useState } from "react";
import { Download, FileText, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { cn } from "@/lib/utils";

interface ExportPDFButtonProps {
  targetElementId: string;
  filename?: string;
  label?: string;
  className?: string;
}

export function ExportPDFButton({
  targetElementId,
  filename = "Documento_CONSTRUX.pdf",
  label = "Exportar PDF",
  className,
}: ExportPDFButtonProps) {
  const [isExporting, setIsExporting] = useState(false);

  const handleExport = async () => {
    setIsExporting(true);
    const toastId = toast.loading("Generando documento corporativo...");

    try {
      // html2canvas y jsPDF se cargan al pulsar el botón, no con la pantalla.
      const { GeneratorService } = await import("@/lib/services/GeneratorService");
      await GeneratorService.exportElementToPDF(targetElementId, filename, {
        orientation: "portrait",
        format: "a4",
      });
      toast.success("PDF generado exitosamente", { id: toastId });
    } catch (error) {
      console.error(error);
      toast.error("Hubo un error al generar el PDF", { id: toastId });
    } finally {
      setIsExporting(false);
    }
  };

  return (
    <button
      onClick={handleExport}
      disabled={isExporting}
      className={cn(
        "pdf-exclude flex items-center gap-2 bg-[var(--bg-surface)] dark:bg-[var(--bg-surface)] text-[var(--text-primary)] border border-[var(--border-subtle)] hover:bg-[var(--bg-base)] dark:hover:bg-[var(--bg-surface)]/5 hover:border-[var(--accent)] transition-colors px-4 py-2 rounded-xl font-bold text-cuerpo shadow-sm disabled:opacity-50",
        className,
      )}
    >
      {isExporting ? (
        <Loader2 className="w-4 h-4 animate-spin text-[var(--accent)]" />
      ) : (
        <FileText className="w-4 h-4 text-[var(--accent)]" />
      )}
      <span>{isExporting ? "Generando..." : label}</span>
      {!isExporting && <Download className="w-3.5 h-3.5 opacity-60 ml-1" />}
    </button>
  );
}
