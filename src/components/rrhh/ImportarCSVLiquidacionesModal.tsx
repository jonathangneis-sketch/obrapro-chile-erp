"use client";

import React, { useState, useRef } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { X, Upload, Download, FileText, AlertTriangle, CheckCircle, Loader2 } from "lucide-react";
import Papa from "papaparse";
import { toast } from "sonner";
import type { TrabajadorOption } from "./LiquidacionFormModal";

export interface DatoVariableCSV {
  trabajador: TrabajadorOption;
  diasTrabajados: number;
  horasExtras: number;
  bonoImponible: number;
  colacion: number;
  movilizacion: number;
  viaticos: number;
  otrosDescuentos: number;
}

interface Props {
  isOpen: boolean;
  onClose: () => void;
  trabajadores: TrabajadorOption[];
  onImportar: (filas: DatoVariableCSV[]) => void;
  saving: boolean;
}

const parseNum = (val: any, defaultVal = 0) => {
  if (!val) return defaultVal;
  const n = Number(String(val).replace(/[^0-9.-]+/g, ""));
  return isNaN(n) ? defaultVal : n;
};

const normalizeRut = (rut: string) => rut.replace(/[^0-9kK]+/g, "").toUpperCase();

export default function ImportarCSVLiquidacionesModal({ isOpen, onClose, trabajadores, onImportar, saving }: Props) {
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<{ validas: DatoVariableCSV[]; invalidas: { rut: string; motivo: string }[] } | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  if (!isOpen) return null;

  const handleDownloadTemplate = () => {
    const headers = ["RUT", "Dias Trabajados", "Horas Extras", "Bono Imponible", "Colacion", "Movilizacion", "Viaticos", "Otros Descuentos"];
    const example = ["12345678-9", "30", "0", "0", "0", "0", "0", "0"];
    const csvContent = "data:text/csv;charset=utf-8," + headers.join(",") + "\n" + example.join(",");
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement("a");
    link.setAttribute("href", encodedUri);
    link.setAttribute("download", "Plantilla_Liquidaciones_Variables.csv");
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const selectedFile = e.target.files?.[0];
    if (!selectedFile) return;
    setFile(selectedFile);

    Papa.parse(selectedFile, {
      header: true,
      skipEmptyLines: true,
      complete: (results) => {
        const validas: DatoVariableCSV[] = [];
        const invalidas: { rut: string; motivo: string }[] = [];

        results.data.forEach((row: any, index: number) => {
          const rawRut = row["RUT"] || row["rut"] || row["Rut"];
          if (!rawRut) {
            invalidas.push({ rut: `Fila ${index + 2}`, motivo: "RUT no especificado" });
            return;
          }

          const rutNorm = normalizeRut(rawRut);
          const trabajador = trabajadores.find((t) => normalizeRut(t.rut) === rutNorm);

          if (!trabajador) {
            invalidas.push({ rut: rawRut, motivo: "Trabajador no encontrado en la organización" });
            return;
          }

          if (!trabajador.afp) {
            invalidas.push({ rut: rawRut, motivo: "Trabajador sin AFP configurada" });
            return;
          }

          validas.push({
            trabajador,
            diasTrabajados: parseNum(row["Dias Trabajados"] || row["dias_trabajados"] || row["Dias trabajados"], 30),
            horasExtras: parseNum(row["Horas Extras"] || row["horas_extras"] || row["Horas extras"], 0),
            bonoImponible: parseNum(row["Bono Imponible"] || row["bono_imponible"] || row["Bono imponible"], 0),
            colacion: parseNum(row["Colacion"] || row["colacion"] || row["Asignacion Colacion"], 0),
            movilizacion: parseNum(row["Movilizacion"] || row["movilizacion"] || row["Asignacion Movilizacion"], 0),
            viaticos: parseNum(row["Viaticos"] || row["viaticos"], 0),
            otrosDescuentos: parseNum(row["Otros Descuentos"] || row["otros_descuentos"] || row["Otros descuentos"], 0),
          });
        });

        setPreview({ validas, invalidas });
      },
      error: (error: any) => {
        toast.error(`Error procesando CSV: ${error.message}`);
      }
    });
  };

  const handleConfirmar = () => {
    if (!preview || preview.validas.length === 0) return;
    onImportar(preview.validas);
  };

  const handleReset = () => {
    setFile(null);
    setPreview(null);
    if (fileInputRef.current) fileInputRef.current.value = "";
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" onClick={onClose} />
      <motion.div initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }} className="relative bg-[var(--bg-surface)] rounded-2xl shadow-2xl border border-[var(--border-subtle)] w-full max-w-2xl flex flex-col max-h-[90vh] overflow-hidden">
        
        <div className="px-6 py-4 border-b border-[var(--border-subtle)] flex items-center justify-between shrink-0 bg-[var(--bg-elevated)]">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-blue-500/10 text-blue-600 flex items-center justify-center border border-blue-500/20">
              <Upload size={20} />
            </div>
            <div>
              <h2 className="text-lg font-bold font-sora text-[var(--text-primary)] tracking-tight">Importar Variables Mensuales</h2>
              <p className="text-xs text-[var(--text-secondary)] font-medium">Sube un CSV para emitir liquidaciones masivamente</p>
            </div>
          </div>
          <button onClick={onClose} className="p-2 text-[var(--text-muted)] hover:text-red-500 hover:bg-red-500/10 rounded-lg transition-all">
            <X size={20} />
          </button>
        </div>

        <div className="p-6 overflow-y-auto space-y-6">
          {!file && (
            <div className="space-y-4">
              <div className="bg-[var(--bg-elevated)] border border-[var(--border-default)] rounded-xl p-5">
                <h3 className="text-sm font-bold text-[var(--text-primary)] mb-2 flex items-center gap-2">
                  <FileText size={16} className="text-blue-500" />
                  Instrucciones
                </h3>
                <ol className="list-decimal pl-5 text-sm text-[var(--text-secondary)] space-y-2">
                  <li>Descarga la plantilla CSV y complétala con los datos del mes.</li>
                  <li>No elimines ni cambies los nombres de las columnas.</li>
                  <li>El formato de RUT debe ser con o sin guión, pero válido.</li>
                </ol>
                <div className="mt-4">
                  <button onClick={handleDownloadTemplate} className="flex items-center gap-2 text-sm font-bold text-blue-600 hover:text-blue-700 bg-blue-500/10 px-4 py-2 rounded-lg transition-colors border border-blue-500/20">
                    <Download size={16} /> Descargar Plantilla
                  </button>
                </div>
              </div>

              <div className="border-2 border-dashed border-[var(--border-default)] rounded-xl p-8 text-center hover:bg-[var(--bg-elevated)] transition-colors cursor-pointer" onClick={() => fileInputRef.current?.click()}>
                <Upload size={32} className="text-[var(--text-muted)] mx-auto mb-3" />
                <p className="text-sm font-bold text-[var(--text-primary)]">Haz clic para seleccionar el archivo CSV</p>
                <p className="text-xs text-[var(--text-secondary)] mt-1">.csv (máx. 5MB)</p>
                <input type="file" accept=".csv" className="hidden" ref={fileInputRef} onChange={handleFileChange} />
              </div>
            </div>
          )}

          {preview && (
            <div className="space-y-4 animate-in fade-in">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-bold text-[var(--text-primary)]">Resumen de Importación</h3>
                <button onClick={handleReset} className="text-xs font-semibold text-blue-600 hover:underline">Subir otro archivo</button>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="bg-emerald-500/10 border border-emerald-500/20 rounded-xl p-4 flex flex-col justify-center items-center">
                  <CheckCircle size={24} className="text-emerald-500 mb-1" />
                  <p className="text-2xl font-bold text-emerald-600">{preview.validas.length}</p>
                  <p className="text-xs font-bold text-emerald-700 uppercase tracking-wider">Filas Válidas</p>
                </div>
                <div className={`border rounded-xl p-4 flex flex-col justify-center items-center ${preview.invalidas.length > 0 ? "bg-rose-500/10 border-rose-500/20" : "bg-[var(--bg-elevated)] border-[var(--border-subtle)]"}`}>
                  <AlertTriangle size={24} className={preview.invalidas.length > 0 ? "text-rose-500 mb-1" : "text-[var(--text-muted)] mb-1"} />
                  <p className={`text-2xl font-bold ${preview.invalidas.length > 0 ? "text-rose-600" : "text-[var(--text-primary)]"}`}>{preview.invalidas.length}</p>
                  <p className={`text-xs font-bold uppercase tracking-wider ${preview.invalidas.length > 0 ? "text-rose-700" : "text-[var(--text-muted)]"}`}>Con Errores</p>
                </div>
              </div>

              {preview.invalidas.length > 0 && (
                <div className="bg-rose-500/10 border border-rose-500/20 rounded-xl p-4">
                  <p className="text-xs font-bold text-rose-700 mb-2 uppercase tracking-wider">Detalle de Errores ({preview.invalidas.length})</p>
                  <ul className="text-xs text-rose-600 space-y-1 max-h-32 overflow-y-auto">
                    {preview.invalidas.map((inv, idx) => (
                      <li key={idx}><strong>{inv.rut}:</strong> {inv.motivo}</li>
                    ))}
                  </ul>
                  <p className="text-[11px] text-rose-500 mt-3 font-medium">Los trabajadores con errores serán ignorados en la generación.</p>
                </div>
              )}
            </div>
          )}
        </div>

        <div className="px-6 py-4 bg-[var(--bg-elevated)] border-t border-[var(--border-subtle)] flex justify-end gap-3 shrink-0">
          <button onClick={onClose} className="px-4 py-2 text-sm font-bold text-[var(--text-secondary)] hover:bg-[var(--bg-surface)] rounded-lg">Cancelar</button>
          <button 
            onClick={handleConfirmar} 
            disabled={!preview || preview.validas.length === 0 || saving} 
            className="px-5 py-2 text-sm font-bold bg-[var(--primary)] text-white hover:bg-blue-600 rounded-lg shadow disabled:opacity-50 flex items-center gap-2"
          >
            {saving ? <><Loader2 size={16} className="animate-spin" /> Procesando...</> : "Generar Liquidaciones"}
          </button>
        </div>
      </motion.div>
    </div>
  );
}
