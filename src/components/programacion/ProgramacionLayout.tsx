import React, { useState, useEffect } from "react";
import { Plus, Download, AlertCircle } from "lucide-react";
import { useGanttStore } from "@/store/useGanttStore";
import { useProyectoActivo } from "@/hooks/useProyectoActivo";
import { GanttTable } from "./GanttTable";
import { GanttSVG } from "./GanttSVG";
import { DependencyModal } from "./DependencyModal";
import type { Dependencia } from "@/lib/types/gantt";
import { max, min, format } from "date-fns";
import html2canvas from "html2canvas";
import jsPDF from "jspdf";
import ExcelJS from 'exceljs';
import { saveAs } from 'file-saver';

export function ProgramacionLayout() {
  const { proyectoId } = useProyectoActivo();
  const store = useGanttStore();

  const [depModalOpen, setDepModalOpen] = useState(false);
  const [activeTaskForDeps, setActiveTaskForDeps] = useState<string | null>(null);
  const [isExporting, setIsExporting] = useState(false);

  // Sincronizar el ID del proyecto con el Store
  useEffect(() => {
    store.setProyectoId(proyectoId || null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [proyectoId]);

  if (store.isLoading) {
    return (
      <div className="flex-1 flex items-center justify-center min-h-[400px]">
        <div className="animate-pulse flex flex-col items-center gap-3">
          <div className="w-8 h-8 border-4 border-t-transparent rounded-full animate-spin" style={{ borderColor: 'var(--primary)', borderTopColor: 'transparent' }} />
          <p className="text-sm font-bold" style={{ color: 'var(--text-muted)' }}>Cargando motor CPM...</p>
        </div>
      </div>
    );
  }

  if (!proyectoId) {
    return (
      <div className="flex-1 flex items-center justify-center min-h-[400px]">
        <div className="text-center">
          <p className="text-sm font-bold px-4 py-2 rounded-lg" style={{ color: 'var(--status-warning)', background: 'rgba(217,119,6,0.08)' }}>Selecciona un proyecto activo primero</p>
        </div>
      </div>
    );
  }

  const inicioProyecto = store.calculadas.length > 0 
    ? min(store.calculadas.map(t => t.inicioTemprano))
    : new Date();
    
  const finProyecto = store.calculadas.length > 0 
    ? max(store.calculadas.map(t => t.finTemprano))
    : new Date();

  const exportarVisual = async () => {
    const el = document.getElementById("export-gantt-container");
    if (!el) return;
    
    try {
      setIsExporting(true);
      const canvas = await html2canvas(el, {
        scale: 2, // High resolution
        useCORS: true,
        backgroundColor: "#ffffff",
      });
      
      const imgData = canvas.toDataURL("image/png");
      const pdf = new jsPDF({
        orientation: "landscape",
        unit: "mm",
        format: "a4"
      });
      
      const pdfWidth = pdf.internal.pageSize.getWidth();
      const pdfHeight = pdf.internal.pageSize.getHeight();
      
      const imgWidth = canvas.width;
      const imgHeight = canvas.height;
      const ratio = Math.min(pdfWidth / imgWidth, pdfHeight / imgHeight);
      
      const finalW = imgWidth * ratio;
      const finalH = imgHeight * ratio;
      const x = (pdfWidth - finalW) / 2;
      const y = (pdfHeight - finalH) / 2;
      
      pdf.addImage(imgData, "PNG", x, y, finalW, finalH);
      pdf.save("Carta_Gantt_ObraPro.pdf");
    } catch (error) {
      console.error("Error exportando PDF", error);
    } finally {
      setIsExporting(false);
    }
  };

  const exportarExcel = async () => {
    if (store.calculadas.length === 0) return;

    const indexMap = new Map<string, number>();
    store.calculadas.forEach((t, i) => indexMap.set(t.id, i + 1));

    const dataExcel = store.calculadas.map((t, index) => {
      const depsStr = t.dependencias.map(d => {
        const idSustituto = indexMap.get(d.tareaId) || d.tareaId;
        const lag = d.desfase !== 0 ? (d.desfase > 0 ? `+${d.desfase}d` : `${d.desfase}d`) : "";
        return `${idSustituto}${d.tipo}${lag}`;
      }).join("; ");

      return {
        "ID": index + 1,
        "Nombre de Actividad": t.nombre,
        "Duración (Días)": t.duracion,
        "Comienzo": format(t.inicioTemprano, "yyyy-MM-dd"),
        "Fin": format(t.finTemprano, "yyyy-MM-dd"),
        "Predecesoras": depsStr,
        "% Completado": t.avance,
        "Ruta Crítica": t.esRutaCritica ? "Sí" : "No",
      };
    });

    const workbook = new ExcelJS.Workbook();
    const worksheet = workbook.addWorksheet('Cronograma');

    worksheet.columns = [
      { header: 'ID',                 key: 'ID',                  width: 5  },
      { header: 'Nombre de Actividad', key: 'Nombre de Actividad', width: 35 },
      { header: 'Duración (Días)',    key: 'Duración (Días)',     width: 15 },
      { header: 'Comienzo',           key: 'Comienzo',            width: 15 },
      { header: 'Fin',                key: 'Fin',                 width: 15 },
      { header: 'Predecesoras',       key: 'Predecesoras',        width: 20 },
      { header: '% Completado',       key: '% Completado',        width: 15 },
      { header: 'Ruta Crítica',       key: 'Ruta Crítica',        width: 15 },
    ];

    worksheet.addRows(dataExcel);

    const buffer = await workbook.xlsx.writeBuffer();
    saveAs(
      new Blob([buffer], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }),
      'Cronograma_ObraPro.xlsx'
    );
  };

  return (
    <div className="flex flex-col h-[calc(100vh-100px)] relative" style={{ background: 'var(--bg-base)' }}>
      {/* Toast de error */}
      {store.error && (
        <div className="absolute top-4 left-1/2 -translate-x-1/2 z-50 px-4 py-3 rounded-xl shadow-xl flex items-center gap-3 animate-bounce" style={{ background: 'var(--status-error)', color: '#fff' }}>
          <AlertCircle size={20} />
          <div className="flex flex-col">
            <span className="text-sm font-bold">Error en el motor CPM</span>
            <span className="text-xs font-medium opacity-90">{store.error}</span>
          </div>
        </div>
      )}

      {/* Header Toolbar */}
      <div
        className="flex items-center justify-between px-6 py-4 flex-shrink-0"
        style={{ background: 'var(--bg-surface)', borderBottom: '1px solid var(--border-default)' }}
      >
        <div>
          <h2 className="text-lg font-extrabold tracking-tight" style={{ color: 'var(--text-primary)' }}>Carta Gantt & CPM</h2>
          <p className="text-xs font-semibold mt-0.5" style={{ color: 'var(--text-muted)' }}>Motor de ruta crítica offline</p>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={exportarExcel}
            disabled={store.calculadas.length === 0}
            className="flex items-center gap-2 px-3 py-2 rounded-xl text-sm font-bold shadow-sm transition-all disabled:opacity-50"
            style={{ background: 'rgba(22,163,74,0.08)', border: '1px solid rgba(22,163,74,0.3)', color: 'var(--status-success)' }}
            title="Exportar formato Excel (MS Project Compatible)"
          >
            <Download size={16} />
            <span className="hidden sm:inline">Excel</span>
          </button>

          <button
            onClick={exportarVisual}
            disabled={isExporting || store.calculadas.length === 0}
            className="flex items-center gap-2 px-3 py-2 rounded-xl text-sm font-bold shadow-sm transition-all disabled:opacity-50"
            style={{ background: 'var(--bg-elevated)', border: '1px solid var(--border-default)', color: 'var(--text-secondary)' }}
          >
            {isExporting ? (
              <div className="w-4 h-4 border-2 border-t-transparent rounded-full animate-spin" style={{ borderColor: 'var(--text-muted)', borderTopColor: 'transparent' }} />
            ) : (
              <Download size={16} />
            )}
            <span className="hidden sm:inline">{isExporting ? "Generando..." : "PDF"}</span>
          </button>

          <button
            onClick={() => store.agregarTarea()}
            className="flex items-center gap-2 px-4 py-2 ml-1 rounded-xl text-sm font-bold transition-all active:scale-95"
            style={{ background: 'var(--primary)', color: '#fff', boxShadow: '0 4px 12px rgba(45,107,228,0.2)' }}
          >
            <Plus size={16} /> Añadir Tarea
          </button>
        </div>
      </div>

      {/* Main Workspace */}
      <div id="export-gantt-container" className="flex flex-col lg:flex-row flex-1 overflow-hidden" style={{ background: 'var(--bg-surface)' }}>
        <GanttTable
          calculadas={store.calculadas}
          onUpdateTarea={store.actualizarTarea}
          onDeleteTarea={store.eliminarTarea}
          onOpenDependencies={(id) => {
            setActiveTaskForDeps(id);
            setDepModalOpen(true);
          }}
        />

        <div className="flex-1 overflow-hidden relative" style={{ background: 'var(--bg-surface)', borderTop: '1px solid var(--border-default)' }}>
          {store.calculadas.length === 0 ? (
            <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
              <p className="text-lg font-extrabold" style={{ color: 'var(--text-muted)' }}>El lienzo está vacío</p>
            </div>
          ) : (
            <GanttSVG
              tareas={store.calculadas}
              inicioProyecto={inicioProyecto}
              finProyecto={finProyecto}
            />
          )}
        </div>
      </div>

      {/* Modal de Dependencias */}
      {activeTaskForDeps && (
        <DependencyModal
          isOpen={depModalOpen}
          onClose={() => {
            setDepModalOpen(false);
            setActiveTaskForDeps(null);
          }}
          tareaId={activeTaskForDeps}
          todas={store.calculadas}
          dependenciasActuales={store.tareas.find(t => t.id === activeTaskForDeps)?.dependencias || []}
          onSave={(deps) => store.actualizarTarea(activeTaskForDeps, { dependencias: deps })}
        />
      )}
    </div>
  );
}
