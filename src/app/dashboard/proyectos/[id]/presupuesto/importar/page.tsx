"use client";

import { toast } from "sonner";
import React from "react";
import { useParams, useRouter } from "next/navigation";
import { ArrowLeft, CheckCircle2, AlertCircle } from "lucide-react";
import { DropzoneCSV } from "@/components/proyectos/presupuesto/DropzoneCSV";
import { MappingWizard } from "@/components/proyectos/presupuesto/MappingWizard";
import { ValidationGrid } from "@/components/proyectos/presupuesto/ValidationGrid";
import { useImportadorPresupuesto } from "@/hooks/useImportadorPresupuesto";

export default function ImportadorPresupuestoPage() {
  const params = useParams();
  const router = useRouter();
  const proyectoId = params?.id as string;

  const {
    file,
    rawHeaders,
    rawPreview,
    mapeo,
    setMapeo,
    isProcessing,
    progress,
    handleFileUpload,
    procesarImportacionFirebase,
  } = useImportadorPresupuesto(proyectoId);

  const isMapeoValido = mapeo.codigo && mapeo.descripcion && mapeo.cantidad && mapeo.precioUnitario;

  const handleImportar = async () => {
    try {
      await procesarImportacionFirebase();
      // Importación exitosa
      router.push(`/dashboard/proyectos/${proyectoId}?tab=presupuesto`);
    } catch (error) {
      console.error("Error al importar:", error);
      toast.error("Hubo un error al importar.");
    }
  };

  return (
    <div className="max-w-5xl mx-auto py-8 px-4">
      <div className="flex items-center gap-4 mb-8">
        <button
          onClick={() => router.push(`/dashboard/proyectos/${proyectoId}?tab=presupuesto`)}
          className="p-2 -ml-2 rounded-full hover:bg-[var(--bg-subtle)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors"
        >
          <ArrowLeft size={20} />
        </button>
        <div className="min-w-0">
          <h1 className="text-2xl font-black text-[var(--text-primary)] uppercase tracking-wide break-words">
            Importar Presupuesto
          </h1>
          <p className="text-sm text-[var(--text-secondary)] mt-1">
            Carga tu archivo de Excel o Presto guardado como CSV.
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-8">
        {/* Paso 1: Subir Archivo */}
        <section>
          <h2 className="text-sm font-bold text-[var(--text-primary)] mb-4 flex items-center gap-2 uppercase tracking-widest">
            <span className="w-6 h-6 rounded-full bg-[var(--primary)] text-[var(--bg-surface)] flex items-center justify-center text-xs">1</span>
            Sube tu Archivo
          </h2>
          <DropzoneCSV onFileSelect={handleFileUpload} file={file} />
        </section>

        {/* Paso 2: Mapeo y Preview (Solo si hay archivo) */}
        {file && rawHeaders.length > 0 && (
          <motion.section
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
          >
            <h2 className="text-sm font-bold text-[var(--text-primary)] mb-4 flex items-center gap-2 uppercase tracking-widest mt-8">
              <span className="w-6 h-6 rounded-full bg-[var(--primary)] text-[var(--bg-surface)] flex items-center justify-center text-xs">2</span>
              Mapea las Columnas
            </h2>
            <MappingWizard headers={rawHeaders} mapeo={mapeo} onMapeoChange={setMapeo} />
            <ValidationGrid previewData={rawPreview} mapeo={mapeo} />
            
            {/* Aviso Destructivo */}
            <div className="mt-6 flex items-start gap-3 p-4 rounded-xl border border-[color-mix(in_srgb,var(--status-warning)_30%,transparent)] bg-[color-mix(in_srgb,var(--status-warning)_10%,transparent)] text-[var(--status-warning)]">
              <AlertCircle size={18} className="mt-0.5 shrink-0" />
              <div className="text-xs">
                <strong>Advertencia:</strong> Esta importación es destructiva. Reemplazará todo el presupuesto actual de este proyecto. Asegúrate de que este es el archivo final.
              </div>
            </div>

            {/* Acción Final */}
            <div className="mt-8 flex justify-end">
              <button
                onClick={handleImportar}
                disabled={!isMapeoValido || isProcessing}
                className="flex items-center gap-2 px-8 py-3.5 bg-[var(--primary)] text-[var(--bg-surface)] rounded-xl text-xs font-black uppercase tracking-widest hover:brightness-110 transition-all disabled:opacity-40 disabled:cursor-not-allowed shadow-lg shadow-[color:color-mix(in_srgb,var(--status-info)_20%,transparent)]"
              >
                {isProcessing ? (
                  <>
                    <svg className="animate-spin -ml-1 mr-3 h-4 w-4 text-[var(--bg-surface)]" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                      <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                      <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                    </svg>
                    Importando ({progress}%)
                  </>
                ) : (
                  <>
                    <CheckCircle2 size={16} /> Importar al Presupuesto
                  </>
                )}
              </button>
            </div>
          </motion.section>
        )}
      </div>
    </div>
  );
}

// Necesitamos importar motion para la animación básica. 
// Es una buena práctica envolverlo en caso de que cambie condicionalmente.
import { motion } from "framer-motion";
