"use client";

import { mensajeErrorUsuario } from "@/lib/utils/mensajeError";
import React, { useState, useRef } from "react";
import { Upload, Download, FileText, AlertTriangle, CheckCircle } from "lucide-react";
import { B2BModal } from "@/components/b2b/B2BModal";
import { B2BButton } from "@/components/b2b/B2BButton";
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

        (results.data as Array<Record<string, string | undefined>>).forEach((row, index: number) => {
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
      error: (error: unknown) => {
        toast.error(mensajeErrorUsuario(error, "No se pudo procesar el archivo CSV."));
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
    <B2BModal
      abierto={isOpen}
      onCerrar={onClose}
      titulo="Importar Variables Mensuales"
      descripcion="Sube un CSV para emitir liquidaciones masivamente"
      icono={Upload}
      tamano="md"
      pie={
        <>
          <B2BButton type="button" variant="outline" onClick={onClose}>Cancelar</B2BButton>
          <B2BButton
            type="button"
            onClick={handleConfirmar}
            disabled={!preview || preview.validas.length === 0}
            cargando={saving}
          >
            {saving ? "Procesando..." : "Generar Liquidaciones"}
          </B2BButton>
        </>
      }
    >
      <div className="space-y-6">
      {!file && (
        <div className="space-y-4">
          <div className="bg-[var(--bg-elevated)] border border-[var(--border-default)] rounded-xl p-6">
            <h3 className="text-cuerpo font-bold text-[var(--text-primary)] mb-2 flex items-center gap-2">
              <FileText size={16} className="text-[var(--status-info)]" />
              Instrucciones
            </h3>
            <ol className="list-decimal pl-5 text-cuerpo text-[var(--text-secondary)] space-y-2">
              <li>Descarga la plantilla CSV y complétala con los datos del mes.</li>
              <li>No elimines ni cambies los nombres de las columnas.</li>
              <li>El formato de RUT debe ser con o sin guión, pero válido.</li>
              <li>Los montos aceptan punto de miles y coma decimal (1.500.000 · 7,5). Un valor ilegible o negativo deja la fila con error.</li>
              <li>Se generan borradores; los trabajadores con liquidación ya emitida o firmada no se modifican.</li>
            </ol>
            <div className="mt-4">
              <B2BButton type="button" variant="outline" icon={Download} onClick={handleDownloadTemplate}>
                Descargar Plantilla
              </B2BButton>
            </div>
          </div>

          <div className="border-2 border-dashed border-[var(--border-default)] rounded-xl p-8 text-center hover:bg-[var(--bg-elevated)] transition-colors cursor-pointer" onClick={() => fileInputRef.current?.click()}>
            <Upload size={32} className="text-[var(--text-muted)] mx-auto mb-4" />
            <p className="text-cuerpo font-bold text-[var(--text-primary)]">Haz clic para seleccionar el archivo CSV</p>
            <p className="text-caption text-[var(--text-secondary)] mt-2">.csv (máx. 5MB)</p>
            <input aria-label="Archivo CSV de liquidaciones" type="file" accept=".csv" className="hidden" ref={fileInputRef} onChange={handleFileChange} />
          </div>
        </div>
      )}

      {preview && (
        <div className="space-y-4 animate-in fade-in">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-cuerpo font-bold text-[var(--text-primary)]">Resumen de Importación</h3>
            <B2BButton type="button" variant="ghost" tamano="sm" onClick={handleReset}>Subir otro archivo</B2BButton>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div className="bg-[color-mix(in_srgb,var(--status-success)_10%,transparent)] border border-[color-mix(in_srgb,var(--status-success)_20%,transparent)] rounded-xl p-4 flex flex-col justify-center items-center">
              <CheckCircle size={24} className="text-[var(--status-success)] mb-2" />
              <p className="text-titulo font-bold text-[var(--status-success)]">{preview.validas.length}</p>
              <p className="text-caption font-bold text-[var(--status-success)] uppercase tracking-wider">Filas Válidas</p>
            </div>
            <div className={`border rounded-xl p-4 flex flex-col justify-center items-center ${preview.invalidas.length > 0 ? "bg-[color-mix(in_srgb,var(--status-error)_10%,transparent)] border-[color-mix(in_srgb,var(--status-error)_20%,transparent)]" : "bg-[var(--bg-elevated)] border-[var(--border-subtle)]"}`}>
              <AlertTriangle size={24} className={preview.invalidas.length > 0 ? "text-[var(--status-error)] mb-2" : "text-[var(--text-muted)] mb-2"} />
              <p className={`text-titulo font-bold ${preview.invalidas.length > 0 ? "text-[var(--status-error)]" : "text-[var(--text-primary)]"}`}>{preview.invalidas.length}</p>
              <p className={`text-caption font-bold uppercase tracking-wider ${preview.invalidas.length > 0 ? "text-[var(--status-error)]" : "text-[var(--text-muted)]"}`}>Con Errores</p>
            </div>
          </div>

          {preview.invalidas.length > 0 && (
            <div className="bg-[color-mix(in_srgb,var(--status-error)_10%,transparent)] border border-[color-mix(in_srgb,var(--status-error)_20%,transparent)] rounded-xl p-4">
              <p className="text-caption font-bold text-[var(--status-error)] mb-2 uppercase tracking-wider">Detalle de Errores ({preview.invalidas.length})</p>
              <ul className="text-caption text-[var(--status-error)] space-y-2 max-h-32 overflow-y-auto">
                {preview.invalidas.map((inv, idx) => (
                  <li key={idx} className="break-words"><strong>{inv.rut}:</strong> {inv.motivo}</li>
                ))}
              </ul>
              <p className="text-caption text-[var(--status-error)] mt-4 font-medium">Los trabajadores con errores serán ignorados en la generación.</p>
            </div>
          )}
        </div>
      )}
      </div>
    </B2BModal>
  );
}
