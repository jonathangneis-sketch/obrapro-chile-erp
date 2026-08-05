"use client";

import React from "react";
import { BrainCircuit, UploadCloud, Wrench } from "lucide-react";

/**
 * AUDITOR IA DE LICITACIONES
 *
 * ⚠ HALLAZGO (jul-2026): esta página completa era una maqueta decorativa.
 * No existía ningún <input type="file">, onDrop, ni llamada a un motor de
 * IA/OCR real — "simulateAnalysis()" solo incrementaba una barra de
 * progreso con Math.random() durante ~2s y luego mostraba SIEMPRE los
 * mismos resultados hardcodeados (multa "5 UF diarias", plazo "120 días
 * corridos", checklist de admisibilidad "missing", partidas "Instalación
 * de Faenas / Hormigón H30 / etc."), sin relación alguna con ningún
 * documento real. Un usuario que subiera las bases de SU licitación real
 * habría visto cifras legales/financieras completamente inventadas
 * presentadas como si fueran el análisis de su propio documento.
 *
 * Corregido reemplazando la maqueta por un estado honesto de "función no
 * implementada" — no se fabrica una integración real con un motor de IA/PDF
 * en este pase porque requiere credenciales de API, infraestructura de
 * carga de archivos y validación end-to-end que no se puede verificar de
 * forma confiable en este entorno. Preferible admitir que no existe a
 * seguir mostrando resultados falsos.
 */
export default function AuditorIAPage() {
  return (
    <div className="p-6 max-w-7xl mx-auto space-y-6" data-theme="midnight">
      {/* Header */}
      <div className="flex flex-col md:flex-row justify-between items-start md:items-end gap-4 bg-[var(--bg-base)] border border-[var(--border-default)]/80 p-6 rounded-[2rem] shadow-2xl">
        <div>
          <div className="flex items-center gap-3 text-purple-500 mb-2">
            <BrainCircuit size={20} />
            <span className="text-xs font-black uppercase tracking-widest">
              Inteligencia Artificial de Mercado Público
            </span>
          </div>
          <h1 className="text-3xl font-black text-[var(--text-primary)] tracking-tight">
            Auditor IA de Licitaciones
          </h1>
          <p className="text-sm text-[var(--text-secondary)] mt-1 max-w-2xl">
            Extracción automática de multas, plazos, hitos y esqueleto de
            presupuesto desde las Bases Técnicas o Administrativas de una
            licitación.
          </p>
        </div>
      </div>

      <div className="h-[420px] border-2 border-dashed border-[var(--border-default)] bg-[var(--bg-base)]/50 rounded-[2.5rem] flex flex-col items-center justify-center p-8 text-center">
        <div className="w-24 h-24 bg-[var(--bg-surface)] rounded-full flex items-center justify-center mb-6">
          <Wrench size={36} className="text-amber-400" />
        </div>
        <h3 className="text-xl font-bold text-[var(--text-primary)] mb-2">
          Función en desarrollo
        </h3>
        <p className="text-sm text-[var(--text-muted)] max-w-md mb-4">
          Esta herramienta todavía no está conectada a un motor real de OCR
          / IA que lea tus documentos. Por ahora no permite cargar archivos
          ni genera análisis — cualquier resultado mostrado antes de esta
          corrección era ilustrativo y no reflejaba el contenido real de
          ningún PDF.
        </p>
        <div className="flex items-center gap-2 text-xs text-[var(--text-muted)] uppercase tracking-widest font-bold">
          <UploadCloud size={14} />
          Carga de PDF y análisis real: pendiente de implementación
        </div>
      </div>
    </div>
  );
}
