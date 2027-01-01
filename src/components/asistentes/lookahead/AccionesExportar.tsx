"use client";

import { useState } from "react";
import { FileDown, FileSpreadsheet, Loader2 } from "lucide-react";
import { useEmpresaDocumento } from "@/hooks/useEmpresaDocumento";
import type { ResultadoLookahead } from "@/lib/domain/asistentes/lookahead/tipos";
import type { ResumenGuardado } from "@/lib/services/asistentes/lookaheadClient";
import { botonSecundarioClase } from "./estilos";

function slug(s: string): string {
  return (
    s
      .normalize("NFD")
      .replace(/[̀-ͯ]/g, "")
      .replace(/[^a-zA-Z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 40)
      .toLowerCase() || "obra"
  );
}

function descargarBlob(blob: Blob, nombre: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = nombre;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}

/** Exporta el lookahead en PDF (con la marca de la empresa) y en Excel. Genera todo en el navegador. */
export function AccionesExportar({ resultado, obra, resumen }: { resultado: ResultadoLookahead; obra: string; resumen: ResumenGuardado | null }) {
  const empresa = useEmpresaDocumento();
  const [haciendo, setHaciendo] = useState<null | "pdf" | "excel">(null);
  const [error, setError] = useState<string | null>(null);

  const resumenExport = resumen && resumen.texto.trim() ? { texto: resumen.texto, accionesSugeridas: resumen.accionesSugeridas, estado: resumen.estado, generadoConIA: resumen.generadoConIA } : null;
  const base = `lookahead-${slug(obra)}-${resultado.hoy}`;

  const pdf = async () => {
    setHaciendo("pdf");
    setError(null);
    try {
      const [{ LookaheadPdf }, { descargarPdf, numeroDocumentoSimple }, { empresaDocumentoDesdeOrganizacion }] = await Promise.all([
        import("@/lib/pdf/documentos/LookaheadPdf"),
        import("@/lib/pdf/descargarPdf"),
        import("@/lib/pdf/marca/empresaDocumento"),
      ]);
      await descargarPdf(
        <LookaheadPdf empresa={empresa ?? empresaDocumentoDesdeOrganizacion(null)} obra={obra} resultado={resultado} numero={numeroDocumentoSimple("LKH")} resumen={resumenExport} />,
        `${base}.pdf`,
      );
    } catch {
      setError("No se pudo generar el PDF. Inténtalo de nuevo.");
    } finally {
      setHaciendo(null);
    }
  };

  const excel = async () => {
    setHaciendo("excel");
    setError(null);
    try {
      const { construirExcelLookahead } = await import("@/lib/export/lookaheadExcel");
      const blob = await construirExcelLookahead(resultado, { obra, empresa: empresa?.nombre, resumen: resumenExport });
      descargarBlob(blob, `${base}.xlsx`);
    } catch {
      setError("No se pudo generar el Excel. Inténtalo de nuevo.");
    } finally {
      setHaciendo(null);
    }
  };

  return (
    <div className="flex flex-col gap-2">
      <div className="flex flex-col gap-2 @md:flex-row">
        <button type="button" onClick={() => void pdf()} disabled={haciendo !== null} className={botonSecundarioClase}>
          {haciendo === "pdf" ? <Loader2 size={13} className="animate-spin" aria-hidden /> : <FileDown size={13} aria-hidden />}
          Exportar PDF
        </button>
        <button type="button" onClick={() => void excel()} disabled={haciendo !== null} className={botonSecundarioClase}>
          {haciendo === "excel" ? <Loader2 size={13} className="animate-spin" aria-hidden /> : <FileSpreadsheet size={13} aria-hidden />}
          Exportar Excel
        </button>
      </div>
      {error ? (
        <p role="alert" className="text-caption text-[var(--status-error)]">
          {error}
        </p>
      ) : null}
    </div>
  );
}
