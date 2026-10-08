/**
 * OBRAPRO CHILE — Reporte tabular genérico (PDF, navegador o servidor)
 *
 * Para los reportes que antes se armaban a mano con jsPDF + autotable (cada
 * uno con su propio color de cabecera y sin membrete): costos y cotizaciones
 * por obra, etc. Una tabla con cabecera negra, totales y, si se quiere,
 * indicadores arriba y notas abajo, con el membrete y el logo de la empresa.
 */
import React from "react";
import { DocumentoObraPro, Seccion, Datos, Tabla, Aviso, type ColumnaTabla, type DatoDoc } from "@/lib/pdf/marca/componentes";
import type { EmpresaDocumento } from "@/lib/pdf/marca/empresaDocumento";

export interface ReporteTablaProps {
  empresa: EmpresaDocumento;
  tipo?: string;
  titulo: string;
  subtitulo?: string;
  numero?: string;
  indicadores?: DatoDoc[];
  tituloTabla?: string;
  columnas: ColumnaTabla[];
  filas: React.ReactNode[][];
  pie?: React.ReactNode[];
  notas?: string[];
  orientacion?: "portrait" | "landscape";
}

export function ReporteTablaPdf({
  empresa,
  tipo,
  titulo,
  subtitulo,
  numero,
  indicadores,
  tituloTabla = "Detalle",
  columnas,
  filas,
  pie,
  notas,
  orientacion = "landscape",
}: ReporteTablaProps) {
  return (
    <DocumentoObraPro tipo={tipo} titulo={titulo} subtitulo={subtitulo} numero={numero} empresa={empresa} orientacion={orientacion}>
      {indicadores && indicadores.length > 0 ? (
        <Seccion numero="01" titulo="Resumen">
          <Datos columnas={Math.min(indicadores.length, 5)} items={indicadores} />
        </Seccion>
      ) : null}
      <Seccion numero={indicadores && indicadores.length > 0 ? "02" : "01"} titulo={tituloTabla} nota={`${filas.length} fila(s)`}>
        <Tabla columnas={columnas} filas={filas.length > 0 ? filas : [[ "Sin registros para el período seleccionado.", ...columnas.slice(1).map(() => "") ]]} pie={pie} />
      </Seccion>
      {(notas ?? []).map((n, i) => (
        <Aviso key={i}>{n}</Aviso>
      ))}
    </DocumentoObraPro>
  );
}
