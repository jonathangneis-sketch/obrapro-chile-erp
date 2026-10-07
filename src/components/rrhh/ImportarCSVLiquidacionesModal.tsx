"use client";

import React, { useState, useRef } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { X, Upload, Download, FileText, AlertTriangle, CheckCircle, Loader2 } from "lucide-react";
import Papa from "papaparse";
import { toast } from "sonner";
import type { TrabajadorOption } from "./LiquidacionFormModal";
import { parseNumeroChile } from "@/lib/utils/numeroChile";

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

/** Lee un número en formato chileno (ver `parseNumeroChile`); vacío -> `defaultVal`; ilegible -> null. */
const parseNum = (val: unknown, defaultVal = 0): number | null => {
  if (val === undefined || val === null || String(val).trim() === "") return defaultVal;
  return parseNumeroChile(val);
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
    if (selectedFile.size > 5 * 1024 * 1024) {
      toast.error("El archivo supera los 5 MB permitidos.");
      e.target.value = "";
      return;
    }
    setFile(selectedFile);

    Papa.parse(selectedFile, {
      header: true,
      skipEmptyLines: true,
      complete: (results) => {
        const validas: DatoVariableCSV[] = [];
        const invalidas: { rut: string; motivo: string }[] = [];
        const vistos = new Set<string>();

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

          if (vistos.has(trabajador.id)) {
            invalidas.push({ rut: rawRut, motivo: "RUT repetido en el archivo (se usa la primera fila)" });
            return;
          }

          const dias = parseNum(row["Dias Trabajados"] ?? row["dias_trabajados"] ?? row["Dias trabajados"], 30);
          const horas = parseNum(row["Horas Extras"] ?? row["horas_extras"] ?? row["Horas extras"], 0);
          const bono = parseNum(row["Bono Imponible"] ?? row["bono_imponible"] ?? row["Bono imponible"], 0);
          const colacion = parseNum(row["Colacion"] ?? row["colacion"] ?? row["Asignacion Colacion"], 0);
          const movilizacion = parseNum(row["Movilizacion"] ?? row["movilizacion"] ?? row["Asignacion Movilizacion"], 0);
          const viaticos = parseNum(row["Viaticos"] ?? row["viaticos"], 0);
          const descuentos = parseNum(row["Otros Descuentos"] ?? row["otros_descuentos"] ?? row["Otros descuentos"], 0);

          // Un valor ilegible o negativo se rechaza con su fila: antes caía al
          // valor por defecto (30 días / 0) y se liquidaba mal sin avisar.
          const numeros = { dias, horas, bono, colacion, movilizacion, viaticos, descuentos };
          const malo = Object.entries(numeros).find(([, v]) => v === null || (v as number) < 0);
          if (malo) {
            invalidas.push({ rut: rawRut, motivo: `Valor no válido en «${malo[0]}»` });
            return;
          }
          if ((dias as number) > 30) {
            invalidas.push({ rut: rawRut, motivo: "Días trabajados no puede superar 30" });
            return;
          }

          vistos.add(trabajador.id);
          validas.push({
            trabajador,
            diasTrabajados: dias as number,
            horasExtras: horas as number,
            bonoImponible: bono as number,
            colacion: colacion as number,
            movilizacion: movilizacion as number,
            viaticos: viaticos as number,
            otrosDescuentos: descuentos as number,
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
      <div className="absolute inset-0 bg-[color-mix(in_srgb,var(--ink)_60%,transparent)] backdrop-blur-sm" onClick={onClose} />
      <motion.div initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }} className="relative bg-[var(--bg-surface)] rounded-2xl shadow-2xl border border-[var(--border-subtle)] w-full max-w-2xl flex flex-col max-h-[90dvh] overflow-hidden">
        
        <div className="px-4 sm:px-6 py-4 border-b border-[var(--border-subtle)] flex items-center justify-between gap-3 shrink-0 bg-[var(--bg-elevated)]">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 shrink-0 rounded-xl bg-[color-mix(in_srgb,var(--status-info)_10%,transparent)] text-[var(--status-info)] flex items-center justify-center border border-[color-mix(in_srgb,var(--status-info)_20%,transparent)]">
              <Upload size={20} />
            </div>
            <div className="min-w-0">
              <h2 className="text-lg font-bold font-sora text-[var(--text-primary)] tracking-tight">Importar Variables Mensuales</h2>
              <p className="text-xs text-[var(--text-secondary)] font-medium">Sube un CSV para emitir liquidaciones masivamente</p>
            </div>
          </div>
          <button onClick={onClose} className="shrink-0 p-2 text-[var(--text-muted)] hover:text-[var(--status-error)] hover:bg-[color-mix(in_srgb,var(--status-error)_10%,transparent)] rounded-lg transition-all">
            <X size={20} />
          </button>
        </div>

        <div className="p-4 sm:p-6 overflow-y-auto space-y-6">
          {!file && (
            <div className="space-y-4">
              <div className="bg-[var(--bg-elevated)] border border-[var(--border-default)] rounded-xl p-5">
                <h3 className="text-sm font-bold text-[var(--text-primary)] mb-2 flex items-center gap-2">
                  <FileText size={16} className="text-[var(--status-info)]" />
                  Instrucciones
                </h3>
                <ol className="list-decimal pl-5 text-sm text-[var(--text-secondary)] space-y-2">
                  <li>Descarga la plantilla CSV y complétala con los datos del mes.</li>
                  <li>No elimines ni cambies los nombres de las columnas.</li>
                  <li>El formato de RUT debe ser con o sin guión, pero válido.</li>
                  <li>Los montos aceptan punto de miles y coma decimal (1.500.000 · 7,5). Un valor ilegible o negativo deja la fila con error.</li>
                  <li>Se generan borradores; los trabajadores con liquidación ya emitida o firmada no se modifican.</li>
                </ol>
                <div className="mt-4">
                  <button onClick={handleDownloadTemplate} className="flex items-center gap-2 text-sm font-bold text-[var(--status-info)] hover:text-[var(--status-info)] bg-[color-mix(in_srgb,var(--status-info)_10%,transparent)] px-4 py-2 rounded-lg transition-colors border border-[color-mix(in_srgb,var(--status-info)_20%,transparent)]">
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
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-sm font-bold text-[var(--text-primary)]">Resumen de Importación</h3>
                <button onClick={handleReset} className="text-xs font-semibold text-[var(--status-info)] hover:underline">Subir otro archivo</button>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="bg-[color-mix(in_srgb,var(--status-success)_10%,transparent)] border border-[color-mix(in_srgb,var(--status-success)_20%,transparent)] rounded-xl p-4 flex flex-col justify-center items-center">
                  <CheckCircle size={24} className="text-[var(--status-success)] mb-1" />
                  <p className="text-2xl font-bold text-[var(--status-success)]">{preview.validas.length}</p>
                  <p className="text-xs font-bold text-[var(--status-success)] uppercase tracking-wider">Filas Válidas</p>
                </div>
                <div className={`border rounded-xl p-4 flex flex-col justify-center items-center ${preview.invalidas.length > 0 ? "bg-[color-mix(in_srgb,var(--status-error)_10%,transparent)] border-[color-mix(in_srgb,var(--status-error)_20%,transparent)]" : "bg-[var(--bg-elevated)] border-[var(--border-subtle)]"}`}>
                  <AlertTriangle size={24} className={preview.invalidas.length > 0 ? "text-[var(--status-error)] mb-1" : "text-[var(--text-muted)] mb-1"} />
                  <p className={`text-2xl font-bold ${preview.invalidas.length > 0 ? "text-[var(--status-error)]" : "text-[var(--text-primary)]"}`}>{preview.invalidas.length}</p>
                  <p className={`text-xs font-bold uppercase tracking-wider ${preview.invalidas.length > 0 ? "text-[var(--status-error)]" : "text-[var(--text-muted)]"}`}>Con Errores</p>
                </div>
              </div>

              {preview.invalidas.length > 0 && (
                <div className="bg-[color-mix(in_srgb,var(--status-error)_10%,transparent)] border border-[color-mix(in_srgb,var(--status-error)_20%,transparent)] rounded-xl p-4">
                  <p className="text-xs font-bold text-[var(--status-error)] mb-2 uppercase tracking-wider">Detalle de Errores ({preview.invalidas.length})</p>
                  <ul className="text-xs text-[var(--status-error)] space-y-1 max-h-32 overflow-y-auto">
                    {preview.invalidas.map((inv, idx) => (
                      <li key={idx} className="break-words"><strong>{inv.rut}:</strong> {inv.motivo}</li>
                    ))}
                  </ul>
                  <p className="text-[11px] text-[var(--status-error)] mt-3 font-medium">Los trabajadores con errores serán ignorados en la generación.</p>
                </div>
              )}
            </div>
          )}
        </div>

        <div className="px-4 sm:px-6 py-4 bg-[var(--bg-elevated)] border-t border-[var(--border-subtle)] flex flex-wrap justify-end gap-3 shrink-0">
          <button onClick={onClose} className="px-4 py-2 text-sm font-bold text-[var(--text-secondary)] hover:bg-[var(--bg-surface)] rounded-lg">Cancelar</button>
          <button 
            onClick={handleConfirmar} 
            disabled={!preview || preview.validas.length === 0 || saving} 
            className="px-5 py-2 text-sm font-bold bg-[var(--primary)] text-[var(--bg-surface)] hover:brightness-110 rounded-lg shadow disabled:opacity-50 flex items-center gap-2"
          >
            {saving ? <><Loader2 size={16} className="animate-spin" /> Procesando...</> : "Generar Liquidaciones"}
          </button>
        </div>
      </motion.div>
    </div>
  );
}
