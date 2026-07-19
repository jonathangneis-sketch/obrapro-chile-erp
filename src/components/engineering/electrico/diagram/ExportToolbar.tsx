import React, { useState } from "react";
import { Download, FileImage, FileText, File } from "lucide-react";
import html2canvas from "html2canvas";
import jsPDF from "jspdf";

interface ExportToolbarProps {
  elementId: string;
  projectName: string;
}

export function ExportToolbar({ elementId, projectName }: ExportToolbarProps) {
  const [isExporting, setIsExporting] = useState(false);

  const getElement = () => document.getElementById(elementId);

  const exportSVG = () => {
    const el = getElement();
    if (!el) return;
    const svgData = new XMLSerializer().serializeToString(el);
    const blob = new Blob([svgData], { type: "image/svg+xml;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `Unilineal_${projectName.replace(/\s+/g, "_")}.svg`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const exportPNG = async () => {
    const el = getElement();
    if (!el) return;
    setIsExporting(true);
    try {
      const canvas = await html2canvas(el, {
        scale: 3,
        useCORS: true,
        logging: false,
      });
      const imgData = canvas.toDataURL("image/png");
      const link = document.createElement("a");
      link.href = imgData;
      link.download = `Unilineal_${projectName.replace(/\s+/g, "_")}.png`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
    } catch (e) {
      console.error(e);
    } finally {
      setIsExporting(false);
    }
  };

  const exportPDF = async (format: "a4" | "a3") => {
    const el = getElement();
    if (!el) return;
    setIsExporting(true);
    try {
      const canvas = await html2canvas(el, {
        scale: 3,
        useCORS: true,
        logging: false,
      });
      const imgData = canvas.toDataURL("image/jpeg", 0.95);

      const pdf = new jsPDF({
        orientation: "landscape",
        unit: "mm",
        format: format,
      });

      const pdfWidth = pdf.internal.pageSize.getWidth();
      const pdfHeight = pdf.internal.pageSize.getHeight();

      // Calculate aspect ratio
      const imgWidth = canvas.width;
      const imgHeight = canvas.height;
      const ratio = Math.min(pdfWidth / imgWidth, pdfHeight / imgHeight);

      const finalWidth = imgWidth * ratio;
      const finalHeight = imgHeight * ratio;

      // Center
      const x = (pdfWidth - finalWidth) / 2;
      const y = (pdfHeight - finalHeight) / 2;

      pdf.addImage(imgData, "JPEG", x, y, finalWidth, finalHeight);
      pdf.save(
        `Unilineal_${projectName.replace(/\s+/g, "_")}_${format.toUpperCase()}.pdf`,
      );
    } catch (e) {
      console.error(e);
    } finally {
      setIsExporting(false);
    }
  };

  return (
    <div className="flex flex-wrap gap-2 mb-4 bg-[var(--bg-base)] p-3 rounded-lg border border-[var(--border-subtle)] shadow-sm items-center">
      <div className="text-[11px] font-black uppercase text-[var(--text-secondary)] tracking-wider mr-4 flex items-center gap-2">
        <Download size={14} /> Exportar Plano
      </div>

      <button
        onClick={exportSVG}
        disabled={isExporting}
        className="flex items-center gap-2 px-3 py-1.5 text-xs font-bold bg-[var(--bg-surface)] text-[var(--text-primary)] border border-[var(--border-default)] rounded hover:bg-[var(--bg-elevated)] transition-colors"
      >
        <File size={14} className="text-amber-500" /> Vector (SVG)
      </button>

      <button
        onClick={exportPNG}
        disabled={isExporting}
        className="flex items-center gap-2 px-3 py-1.5 text-xs font-bold bg-[var(--bg-surface)] text-[var(--text-primary)] border border-[var(--border-default)] rounded hover:bg-[var(--bg-elevated)] transition-colors"
      >
        <FileImage size={14} className="text-blue-500" /> Alta Res (PNG)
      </button>

      <button
        onClick={() => exportPDF("a4")}
        disabled={isExporting}
        className="flex items-center gap-2 px-3 py-1.5 text-xs font-bold bg-[var(--bg-surface)] text-[var(--text-primary)] border border-[var(--border-default)] rounded hover:bg-[var(--bg-elevated)] transition-colors"
      >
        <FileText size={14} className="text-red-500" /> PDF (A4)
      </button>

      <button
        onClick={() => exportPDF("a3")}
        disabled={isExporting}
        className="flex items-center gap-2 px-3 py-1.5 text-xs font-bold bg-[var(--bg-surface)] text-[var(--text-primary)] border border-[var(--border-default)] rounded hover:bg-[var(--bg-elevated)] transition-colors"
      >
        <FileText size={14} className="text-red-600" /> PDF (A3)
      </button>

      {isExporting && (
        <span className="text-xs text-[var(--text-muted)] ml-auto animate-pulse">
          Renderizando...
        </span>
      )}
    </div>
  );
}
