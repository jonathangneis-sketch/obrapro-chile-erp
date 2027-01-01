import { toast } from "sonner";
import React, { useRef } from 'react';
import { UploadCloud, FileSpreadsheet } from 'lucide-react';
import { cn } from '@/lib/utils';

/** Extensiones que lee el importador (ver `lib/import/leerArchivoPresupuesto.ts`). */
const ACEPTA =
  ".csv,.xlsx,text/csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";

function esArchivoAdmitido(nombre: string): boolean {
  return /\.(csv|xlsx)$/i.test(nombre);
}

interface DropzoneCSVProps {
  onFileSelect: (file: File) => void;
  file: File | null;
}

export function DropzoneCSV({ onFileSelect, file }: DropzoneCSVProps) {
  const inputRef = useRef<HTMLInputElement>(null);

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      const droppedFile = e.dataTransfer.files[0];
      if (esArchivoAdmitido(droppedFile.name)) {
        onFileSelect(droppedFile);
      } else {
        toast.warning('Selecciona un archivo Excel (.xlsx) o CSV.');
      }
    }
  };

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      onFileSelect(e.target.files[0]);
    }
    // Permite volver a elegir el mismo archivo después de corregirlo.
    e.target.value = '';
  };

  return (
    <div
      onDragOver={(e) => e.preventDefault()}
      onDrop={handleDrop}
      className={cn(
        "border-2 border-dashed rounded-2xl p-10 text-center transition-colors cursor-pointer",
        file 
          ? "border-[color-mix(in_srgb,var(--status-success)_50%,transparent)] bg-[color-mix(in_srgb,var(--status-success)_5%,transparent)]" 
          : "border-[var(--border-default)] hover:border-[color-mix(in_srgb,var(--status-info)_50%,transparent)] bg-[var(--bg-surface)] hover:bg-[color-mix(in_srgb,var(--status-info)_5%,transparent)]"
      )}
      onClick={() => inputRef.current?.click()}
    >
      <input
        type="file"
        accept={ACEPTA}
        className="hidden"
        ref={inputRef}
        onChange={handleChange}
      />
      
      {file ? (
        <div className="flex flex-col items-center justify-center space-y-4">
          <div className="p-4 bg-[color-mix(in_srgb,var(--status-success)_20%,transparent)] rounded-full">
            <FileSpreadsheet className="text-[var(--status-success)] w-10 h-10" />
          </div>
          <div>
            <p className="text-cuerpo font-bold text-[var(--text-primary)] break-all text-center">{file.name}</p>
            <p className="text-caption text-[var(--text-secondary)]">
              {(file.size / 1024).toFixed(1)} KB
            </p>
          </div>
          <button className="text-caption font-medium text-[var(--status-info)] hover:text-[var(--status-info)] mt-2">
            Cambiar archivo
          </button>
        </div>
      ) : (
        <div className="flex flex-col items-center justify-center space-y-4">
          <div className="p-4 bg-[var(--bg-elevated)] rounded-full mb-2">
            <UploadCloud className="text-[var(--text-secondary)] w-10 h-10" />
          </div>
          <p className="text-cuerpo font-medium text-[var(--text-primary)]">
            Arrastra tu Presupuesto aquí
          </p>
          <p className="text-caption text-[var(--text-muted)] max-w-sm">
            Excel (.xlsx) o CSV exportado desde Excel, Presto u Ondac. De un Excel se lee la primera hoja, con los encabezados en la fila 1.
          </p>
          <button className="mt-4 px-6 py-2 bg-[var(--bg-elevated)] text-[var(--text-primary)] text-caption font-bold uppercase tracking-widest rounded-lg border border-[var(--border-default)] hover:bg-[var(--bg-subtle)] transition-colors">
            Examinar Archivos
          </button>
        </div>
      )}
    </div>
  );
}
