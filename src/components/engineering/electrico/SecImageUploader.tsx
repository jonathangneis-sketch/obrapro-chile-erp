"use client";

import React, { useState } from "react";
import { Upload, CheckCircle2, AlertTriangle, Image as ImageIcon } from "lucide-react";
import { cn } from "@/lib/utils";

// ─── Estructura Mandatoria RIC N°18 Art 6.4.2 ───────────────────────────────
export interface SecImageStep {
  id: string;
  order: number;
  title: string;
  description: string;
  files: File[];
  maxFiles: number;
}

const SEC_IMAGE_STEPS: SecImageStep[] = [
  {
    id: "numeracion",
    order: 1,
    title: "1. Numeración de la Propiedad",
    description: "Fotografía frontal donde sea visible el número municipal.",
    files: [],
    maxFiles: 1,
  },
  {
    id: "tablero_general",
    order: 2,
    title: "2. Tablero General",
    description: "Puerta exterior, cubre equipos y conexionado interior.",
    files: [],
    maxFiles: 3,
  },
  {
    id: "tableros_distribucion",
    order: 3,
    title: "3. Tableros de Distribución",
    description: "Vistas de TD adicionales, rotulación e identificación.",
    files: [],
    maxFiles: 5,
  },
  {
    id: "canalizaciones",
    order: 4,
    title: "4. Canalizaciones",
    description: "Tuberías, bandejas, cajas de derivación y paso.",
    files: [],
    maxFiles: 5,
  },
  {
    id: "subterranea_aerea",
    order: 5,
    title: "5. Canalización Subterránea / Aérea",
    description: "Zanjas, cámaras, postes o anclajes (si aplica).",
    files: [],
    maxFiles: 4,
  },
  {
    id: "puesta_tierra",
    order: 6,
    title: "6. Sistema de Puesta a Tierra",
    description: "Uniones, camarilla y medición final de resistencia en Ohms.",
    files: [],
    maxFiles: 4,
  },
  {
    id: "aparatos_luminarias",
    order: 7,
    title: "7. Aparatos y Luminarias",
    description: "Conexiones de enchufes, interruptores y aterrizajes metálicos.",
    files: [],
    maxFiles: 5,
  },
];

interface SecImageUploaderProps {
  onCompile: (steps: SecImageStep[]) => void;
  disabled?: boolean;
}

export default function SecImageUploader({ onCompile, disabled }: SecImageUploaderProps) {
  const [steps, setSteps] = useState<SecImageStep[]>(SEC_IMAGE_STEPS);
  const [activeStepId, setActiveStepId] = useState<string>("numeracion");

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>, stepId: string) => {
    if (!e.target.files) return;
    const incomingFiles = Array.from(e.target.files) as File[];
    
    setSteps((prev) =>
      prev.map((step) => {
        if (step.id === stepId) {
          const totalFiles = [...step.files, ...incomingFiles].slice(0, step.maxFiles);
          return { ...step, files: totalFiles };
        }
        return step;
      })
    );
  };

  const isStepComplete = (step: SecImageStep) => step.files.length > 0;
  const isAllComplete = steps.every(isStepComplete);

  return (
    <div className="w-full bg-white border-2 md:border-4 border-black shadow-[4px_4px_0px_0px_rgba(0,0,0,1)] md:shadow-[8px_8px_0px_0px_rgba(0,0,0,1)] p-4 md:p-6 font-mono max-w-4xl mx-auto my-8">
      <div className="mb-8 border-b-4 border-black pb-4">
        <h2 className="text-2xl font-black uppercase tracking-tighter">
          Informe de Imágenes (RIC 18 - Art 6.4.2)
        </h2>
        <p className="text-sm font-bold text-zinc-600 mt-2">
          Subida secuencial obligatoria para validación SEC e-Declarador.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {/* SIDEBAR STEPS */}
        <div className="col-span-1 md:border-r-4 md:border-black md:pr-4 space-y-2 border-b-4 border-black pb-4 md:border-b-0 md:pb-0">
          {steps.map((step) => {
            const completed = isStepComplete(step);
            const active = step.id === activeStepId;
            return (
              <button
                key={step.id}
                onClick={() => setActiveStepId(step.id)}
                className={cn(
                  "w-full text-left flex items-center justify-between p-3 border-2 transition-colors",
                  active ? "border-black bg-yellow-400 font-bold" : "border-transparent text-zinc-500 hover:border-black",
                  completed && !active ? "bg-zinc-100 border-zinc-300" : ""
                )}
              >
                <span className="text-xs uppercase truncate pr-2">{step.title}</span>
                {completed && <CheckCircle2 size={16} className="text-black shrink-0" />}
              </button>
            );
          })}
        </div>

        {/* ACTIVE STEP CONTENT */}
        <div className="col-span-2 pl-2">
          {steps.map((step) => {
            if (step.id !== activeStepId) return null;
            return (
              <div key={step.id} className="animate-in fade-in duration-300">
                <h3 className="text-xl font-black mb-2">{step.title}</h3>
                <p className="text-sm text-zinc-600 mb-6 bg-zinc-100 p-3 border-l-4 border-black">
                  {step.description}
                </p>

                <div className="border-4 border-dashed border-zinc-300 p-8 flex flex-col items-center justify-center bg-zinc-50 hover:bg-yellow-50 hover:border-black transition-colors relative group">
                  <Upload size={32} className="text-zinc-400 group-hover:text-black mb-4" />
                  <span className="text-sm font-bold text-center">
                    Arrastra imágenes o haz clic para subir
                  </span>
                  <span className="text-xs text-zinc-500 mt-2">
                    Máximo {step.maxFiles} archivo(s) (.jpg, .png)
                  </span>
                  <input
                    type="file"
                    multiple
                    accept="image/*"
                    className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
                    onChange={(e) => handleFileUpload(e, step.id)}
                  />
                </div>

                {step.files.length > 0 && (
                  <div className="mt-6">
                    <h4 className="text-xs font-bold uppercase mb-3">Archivos adjuntos:</h4>
                    <div className="grid grid-cols-2 gap-3">
                      {step.files.map((file, idx) => (
                        <div key={idx} className="border-2 border-black p-2 flex items-center gap-3 bg-white">
                          <ImageIcon size={16} className="text-zinc-500" />
                          <span className="text-xs truncate font-bold">{file.name}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>

      <div className="mt-8 pt-6 border-t-4 border-black flex flex-col md:flex-row justify-between items-stretch md:items-center gap-4">
        {!isAllComplete ? (
          <div className="flex items-center gap-2 text-red-600 bg-red-100 px-4 py-2 border-2 border-red-600 font-bold text-xs uppercase">
            <AlertTriangle size={16} />
            Secuencia Incompleta
          </div>
        ) : (
          <div className="flex items-center gap-2 text-green-700 bg-green-100 px-4 py-2 border-2 border-green-700 font-bold text-xs uppercase">
            <CheckCircle2 size={16} />
            Secuencia Lista para SEC
          </div>
        )}

        <button
          onClick={() => onCompile(steps)}
          disabled={!isAllComplete || disabled}
          className="w-full md:w-auto px-8 py-3 bg-black text-white font-black uppercase text-sm disabled:opacity-50 disabled:cursor-not-allowed hover:bg-yellow-400 hover:text-black transition-colors"
        >
          Compilar ZIP e-Declarador
        </button>
      </div>
    </div>
  );
}
