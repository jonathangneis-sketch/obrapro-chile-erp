'use client';

import { useState, useCallback } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Upload, FileSpreadsheet, X } from 'lucide-react';
import { toast } from 'sonner';
import { ImportMapping, ImportResult, ResourceType } from '@/types/import';
import { parseExcelFile } from '@/lib/import/parser';
import { importResources } from '@/lib/import/importer';
import { MappingStep } from './MappingStep';
import { ImportProgress } from './ImportProgress';

interface ImportDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  resourceType: ResourceType;
  onImportComplete: (result: ImportResult) => void;
}

export function ImportDialog({ open, onOpenChange, resourceType, onImportComplete }: ImportDialogProps) {
  const [step, setStep] = useState<'upload' | 'mapping' | 'importing' | 'complete'>('upload');
  const [mapping, setMapping] = useState<ImportMapping | null>(null);
  const [result, setResult] = useState<ImportResult | null>(null);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);


  const handleFileSelect = useCallback(async (file: File) => {
    try {
      // Validación de formato
      if (!file.name.match(/\.(xlsx|xls)$/i)) {
        toast.error('Formato inválido', {
          description: 'Solo se aceptan archivos .xlsx o .xls',
        });
        return;
      }

      // Validación de tamaño (5MB)
      if (file.size > 5 * 1024 * 1024) {
        toast.error('Archivo muy grande', {
          description: 'El límite es 5MB',
        });
        return;
      }

      setSelectedFile(file);
      // Parsear archivo
      const parsedMapping = await parseExcelFile(file, resourceType);
      setMapping(parsedMapping);
      setStep('mapping');
    } catch (error) {
      console.error('Error al parsear Excel:', error);
      toast.error('Error al leer el archivo', {
        description: 'Verifica que el archivo no esté corrupto',
      });
    }
  }, [resourceType, toast]);

  const handleImport = async (validatedMapping: ImportMapping) => {
    if (!selectedFile) return;
    setStep('importing');
    
    const startTime = performance.now();
    try {
      const importResult = await importResources(validatedMapping, resourceType, selectedFile);
      const duration = performance.now() - startTime;
      
      const finalResult = { ...importResult, duration };
      setResult(finalResult);
      setStep('complete');
      onImportComplete(finalResult);
    } catch (error: unknown) {
      console.error("Error importando:", error);
      toast.error('Error Crítico', {
        description: (error instanceof Error ? error.message : null) || 'Error al importar los recursos',
      });
      setStep('mapping');
    }
  };

  const handleClose = () => {
    setStep('upload');
    setMapping(null);
    setResult(null);
    setSelectedFile(null);
    onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={handleClose}>
      <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <FileSpreadsheet className="w-5 h-5" />
            Importar {resourceType === 'material' ? 'Materiales' : 
                     resourceType === 'mano_obra' ? 'Mano de Obra' :
                     resourceType === 'equipo' ? 'Equipos' : 'Servicios'}
          </DialogTitle>
        </DialogHeader>

        {step === 'upload' && (
          <UploadStep onFileSelect={handleFileSelect} />
        )}

        {step === 'mapping' && mapping && (
          <MappingStep
            mapping={mapping}
            resourceType={resourceType}
            onConfirm={handleImport}
            onCancel={handleClose}
          />
        )}

        {step === 'importing' && (
          <ImportProgress />
        )}

        {step === 'complete' && result && (
          <CompleteStep result={result} onClose={handleClose} />
        )}
      </DialogContent>
    </Dialog>
  );
}

// ── Upload Step ──────────────────────────────────────────────────────────────

function UploadStep({ onFileSelect }: { onFileSelect: (file: File) => void }) {
  const handleDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    const file = e.dataTransfer.files[0];
    if (file) onFileSelect(file);
  }, [onFileSelect]);

  const handleFileInput = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) onFileSelect(file);
  }, [onFileSelect]);

  return (
    <div
      onDrop={handleDrop}
      onDragOver={(e) => e.preventDefault()}
      className="border-2 border-dashed border-zinc-700 rounded-lg p-12 text-center hover:border-zinc-500 transition-colors"
    >
      <Upload className="w-12 h-12 mx-auto mb-4 text-zinc-500" />
      <p className="text-lg font-medium mb-2">
        Arrastra tu archivo Excel aquí
      </p>
      <p className="text-sm text-zinc-500 mb-4">
        o haz clic para seleccionar
      </p>
      <input
        type="file"
        accept=".xlsx,.xls"
        onChange={handleFileInput}
        className="hidden"
        id="file-upload"
      />
      <label
        htmlFor="file-upload"
        className="inline-block px-4 py-2 bg-zinc-800 hover:bg-zinc-700 rounded-md cursor-pointer transition-colors"
      >
        Seleccionar Archivo
      </label>
      <p className="text-xs text-zinc-600 mt-4">
        Formatos: .xlsx, .xls · Máximo: 5MB
      </p>
    </div>
  );
}

// ── Complete Step ────────────────────────────────────────────────────────────

function CompleteStep({ result, onClose }: { result: ImportResult; onClose: () => void }) {
  const { success, imported, skipped, errors, duration } = result;

  return (
    <div className="space-y-4">
      <div className={`p-4 rounded-lg ${success ? 'bg-green-900/20 border border-green-700' : 'bg-yellow-900/20 border border-yellow-700'}`}>
        <h3 className="font-semibold mb-2">
          {success ? '✅ Importación Completada' : '⚠️ Importación con Errores'}
        </h3>
        <div className="text-sm space-y-1">
          <p>✓ {imported} recursos importados</p>
          {skipped > 0 && <p>⊘ {skipped} filas omitidas</p>}
          <p>⏱️ Tiempo: {(duration / 1000).toFixed(2)}s</p>
        </div>
      </div>

      {errors.length > 0 && (
        <div className="border border-red-700 rounded-lg p-4">
          <h4 className="font-semibold mb-2 text-red-400">
            Errores ({errors.length})
          </h4>
          <div className="max-h-48 overflow-y-auto space-y-2 text-sm">
            {errors.slice(0, 10).map((error, i) => (
              <div key={i} className="text-zinc-400">
                <span className="font-mono">Fila {error.row}:</span>{' '}
                {error.message}
              </div>
            ))}
            {errors.length > 10 && (
              <p className="text-zinc-500 italic">
                ... y {errors.length - 10} errores más
              </p>
            )}
          </div>
        </div>
      )}

      <Button onClick={onClose} className="w-full">
        Cerrar
      </Button>
    </div>
  );
}
