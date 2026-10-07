import { toast } from "sonner";
import React, { useRef } from 'react';
import { UploadCloud, FileSpreadsheet } from 'lucide-react';
import { cn } from '@/lib/utils';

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
      if (droppedFile.name.endsWith('.csv')) {
        onFileSelect(droppedFile);
      } else {
        toast.warning('Por favor, selecciona un archivo CSV.');
      }
    }
  };

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      onFileSelect(e.target.files[0]);
    }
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
        accept=".csv"
        className="hidden"
        ref={inputRef}
        onChange={handleChange}
      />
      
      {file ? (
        <div className="flex flex-col items-center justify-center space-y-3">
          <div className="p-4 bg-[color-mix(in_srgb,var(--status-success)_20%,transparent)] rounded-full">
            <FileSpreadsheet className="text-[var(--status-success)] w-10 h-10" />
          </div>
          <div>
            <p className="text-sm font-bold text-[var(--text-primary)] break-all text-center">{file.name}</p>
            <p className="text-xs text-[var(--text-secondary)]">
              {(file.size / 1024).toFixed(1)} KB
            </p>
          </div>
          <button className="text-xs font-medium text-[var(--status-info)] hover:text-[var(--status-info)] mt-2">
            Cambiar archivo
          </button>
        </div>
      ) : (
        <div className="flex flex-col items-center justify-center space-y-3">
          <div className="p-4 bg-[var(--bg-elevated)] rounded-full mb-2">
            <UploadCloud className="text-[var(--text-secondary)] w-10 h-10" />
          </div>
          <p className="text-base font-medium text-[var(--text-primary)]">
            Arrastra tu Presupuesto aquí
          </p>
          <p className="text-xs text-[var(--text-muted)] max-w-sm">
            Soporta archivos CSV exportados desde Excel, Presto u Ondac. Solo la hoja activa se procesará.
          </p>
          <button className="mt-4 px-6 py-2.5 bg-[var(--bg-elevated)] text-[var(--text-primary)] text-xs font-bold uppercase tracking-widest rounded-lg border border-[var(--border-default)] hover:bg-[var(--bg-subtle)] transition-colors">
            Examinar Archivos
          </button>
        </div>
      )}
    </div>
  );
}
