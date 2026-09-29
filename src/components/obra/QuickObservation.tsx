"use client";

import React, { useState, useRef } from "react";
import { Camera, ImagePlus, X, UploadCloud, MapPin, HardHat } from "lucide-react";
import { cn } from "@/lib/utils";
import { toast } from "sonner";

export function QuickObservation() {
  const [photoPreview, setPhotoPreview] = useState<string | null>(null);
  const [descripcion, setDescripcion] = useState("");
  const [ubicacion, setUbicacion] = useState("");
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handlePhotoCapture = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      // Crear preview local
      const objectUrl = URL.createObjectURL(file);
      setPhotoPreview(objectUrl);
    }
  };

  const clearPhoto = () => {
    setPhotoPreview(null);
    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
  };

  const handleSave = () => {
    if (!photoPreview && !descripcion) {
      toast.error("Debes agregar una foto o una descripción.");
      return;
    }
    toast.success("Observación levantada exitosamente.");
    setPhotoPreview(null);
    setDescripcion("");
    setUbicacion("");
  };

  return (
    <div className="w-full max-w-lg mx-auto bg-white border border-[var(--text-primary)] shadow-[4px_4px_0px_0px_rgba(0,0,0,1)]">
      <div className="bg-[#F97316] text-white p-4 flex items-center justify-between border-b border-[var(--text-primary)]">
        <h2 className="font-mono font-black text-xl uppercase tracking-tighter flex items-center gap-2">
          <Camera size={20} /> Levantar Observación
        </h2>
      </div>

      <div className="p-6 space-y-6">
        
        {/* Photo Area */}
        <div>
          {!photoPreview ? (
            <div 
              onClick={() => fileInputRef.current?.click()}
              className="w-full h-48 bg-zinc-50 border-2 border-dashed border-[var(--text-primary)] flex flex-col items-center justify-center cursor-pointer hover:bg-zinc-100 transition-colors"
            >
              <ImagePlus size={40} className="text-zinc-400 mb-2" />
              <span className="font-mono font-bold text-xs uppercase text-zinc-500">Tocar para tomar foto</span>
              <span className="font-mono text-[10px] uppercase text-zinc-400 mt-1">(Se abrirá la cámara)</span>
            </div>
          ) : (
            <div className="relative w-full h-48 bg-black border border-[var(--text-primary)]">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img 
                src={photoPreview} 
                alt="Preview" 
                className="w-full h-full object-contain"
              />
              <button 
                onClick={clearPhoto}
                className="absolute top-2 right-2 w-8 h-8 bg-white border border-black flex items-center justify-center hover:bg-red-50 text-red-600 transition-colors shadow-[2px_2px_0px_0px_rgba(0,0,0,1)]"
              >
                <X size={16} />
              </button>
            </div>
          )}
          <input 
            type="file" 
            accept="image/*" 
            capture="environment" 
            ref={fileInputRef}
            className="hidden"
            onChange={handlePhotoCapture}
          />
        </div>

        {/* Ubicacion */}
        <div>
          <label className="flex items-center gap-2 font-mono text-[10px] font-bold uppercase tracking-widest text-zinc-500 mb-2">
            <MapPin size={12} /> Ubicación
          </label>
          <select 
            value={ubicacion}
            onChange={(e) => setUbicacion(e.target.value)}
            className="w-full bg-zinc-50 border border-[var(--text-primary)] p-3 font-mono text-sm focus:outline-none focus:ring-1 focus:ring-black"
          >
            <option value="">Selecciona área...</option>
            <option value="Instalacion">Instalación de Faena</option>
            <option value="Piso1">Piso 1 - Subterráneo</option>
            <option value="Piso2">Piso 2</option>
            <option value="Techumbre">Techumbre</option>
          </select>
        </div>

        {/* Descripcion */}
        <div>
          <label className="flex items-center gap-2 font-mono text-[10px] font-bold uppercase tracking-widest text-zinc-500 mb-2">
            <HardHat size={12} /> Descripción / Falla
          </label>
          <textarea 
            rows={3}
            value={descripcion}
            onChange={(e) => setDescripcion(e.target.value)}
            placeholder="Describe la no conformidad o trabajo pendiente..."
            className="w-full bg-zinc-50 border border-[var(--text-primary)] p-3 font-mono text-sm focus:outline-none resize-none"
          />
        </div>

        <button 
          onClick={handleSave}
          className="w-full px-6 py-4 bg-[var(--text-primary)] text-white font-mono font-black uppercase tracking-widest text-sm hover:bg-zinc-800 transition-colors flex items-center justify-center gap-2 shadow-[4px_4px_0px_0px_rgba(0,0,0,1)]"
        >
          <UploadCloud size={18} />
          Reportar Observación
        </button>

      </div>
    </div>
  );
}
