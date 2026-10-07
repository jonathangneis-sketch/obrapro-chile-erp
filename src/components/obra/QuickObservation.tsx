"use client";

import React, { useState, useRef } from "react";
import { Camera, ImagePlus, X, UploadCloud, MapPin, HardHat } from "lucide-react";
import { cn } from "@/lib/utils";
import { toast } from "sonner";
import { useParams } from "next/navigation";
import { useAuth } from "@/contexts/AuthContext";
import { observacionTerrenoRepository } from "@/lib/repositories/ObservacionTerrenoRepository";
import { uploadObservacionFoto } from "@/lib/services/storageService";

export function QuickObservation() {
  const params = useParams();
  const proyectoId = params?.id as string;
  const { user, sesion } = useAuth();

  const [photoFile, setPhotoFile] = useState<File | null>(null);
  const [photoPreview, setPhotoPreview] = useState<string | null>(null);
  const [descripcion, setDescripcion] = useState("");
  const [ubicacion, setUbicacion] = useState("");
  const [saving, setSaving] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handlePhotoCapture = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      setPhotoFile(file);
      const objectUrl = URL.createObjectURL(file);
      setPhotoPreview(objectUrl);
    }
  };

  const clearPhoto = () => {
    setPhotoFile(null);
    setPhotoPreview(null);
    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
  };

  const handleSave = async () => {
    if (!photoPreview && !descripcion) {
      toast.error("Debes agregar una foto o una descripción.");
      return;
    }
    if (!proyectoId || !sesion?.organizationId || !user?.uid) {
      toast.error("No se pudo identificar el proyecto o el usuario. Intenta recargar la página.");
      return;
    }

    setSaving(true);
    try {
      // 1. Crear el documento de la observación (sin foto todavía, la subida
      // requiere el id de la observación para nombrar el archivo en Storage).
      const observacionId = await observacionTerrenoRepository.addObservacion(
        proyectoId,
        {
          organizationId: sesion.organizationId,
          descripcion,
          ubicacion,
          estado: "abierta",
          prioridad: "media",
          creadoPor: user.uid,
          creadoEn: new Date().toISOString(),
        },
      );

      // 2. Si hay foto, subirla a Storage y actualizar el documento con la URL.
      if (photoFile) {
        const fotoUrl = await uploadObservacionFoto(
          sesion.organizationId,
          proyectoId,
          observacionId,
          photoFile,
        );
        await observacionTerrenoRepository.actualizarFoto(
          proyectoId,
          observacionId,
          fotoUrl,
        );
      }

      toast.success("Observación levantada exitosamente.");
      clearPhoto();
      setDescripcion("");
      setUbicacion("");
    } catch (error) {
      console.error("Error al guardar la observación:", error);
      toast.error("No se pudo guardar la observación. Intenta nuevamente.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="w-full max-w-lg mx-auto bg-[var(--bg-surface)] border border-[var(--text-primary)] shadow-[4px_4px_0px_0px_rgba(0,0,0,1)]">
      <div className="bg-[var(--primary)] text-[var(--bg-surface)] p-4 flex items-center justify-between border-b border-[var(--text-primary)]">
        <h2 className="font-mono font-black text-xl uppercase tracking-tighter flex items-center gap-2 min-w-0 break-words">
          <Camera size={20} className="shrink-0" /> Levantar Observación
        </h2>
      </div>

      <div className="p-4 @md:p-6 space-y-6">

        {/* Photo Area */}
        <div>
          {!photoPreview ? (
            <div
              onClick={() => fileInputRef.current?.click()}
              className="w-full h-48 bg-[var(--bg-elevated)] border-2 border-dashed border-[var(--text-primary)] flex flex-col items-center justify-center cursor-pointer hover:bg-[var(--bg-base)] transition-colors"
            >
              <ImagePlus size={40} className="text-[var(--text-muted)] mb-2" />
              <span className="font-mono font-bold text-xs uppercase text-[var(--text-muted)]">Tocar para tomar foto</span>
              <span className="font-mono text-[10px] uppercase text-[var(--text-muted)] mt-1">(Se abrirá la cámara)</span>
            </div>
          ) : (
            <div className="relative w-full h-48 bg-[var(--text-primary)] border border-[var(--text-primary)]">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={photoPreview}
                alt="Preview"
                className="w-full h-full object-contain"
              />
              <button
                onClick={clearPhoto}
                className="absolute top-2 right-2 w-9 h-9 bg-[var(--bg-surface)] border border-[var(--text-primary)] flex items-center justify-center hover:bg-[color-mix(in_srgb,var(--status-error)_8%,transparent)] text-[var(--status-error)] transition-colors shadow-[2px_2px_0px_0px_rgba(0,0,0,1)]"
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
          <label className="flex items-center gap-2 font-mono text-[10px] font-bold uppercase tracking-widest text-[var(--text-muted)] mb-2">
            <MapPin size={12} /> Ubicación
          </label>
          <select
            value={ubicacion}
            onChange={(e) => setUbicacion(e.target.value)}
            className="w-full bg-[var(--bg-elevated)] border border-[var(--text-primary)] p-3 font-mono text-sm focus:outline-none focus:ring-1 focus:ring-[var(--text-primary)]"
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
          <label className="flex items-center gap-2 font-mono text-[10px] font-bold uppercase tracking-widest text-[var(--text-muted)] mb-2">
            <HardHat size={12} /> Descripción / Falla
          </label>
          <textarea
            rows={3}
            value={descripcion}
            onChange={(e) => setDescripcion(e.target.value)}
            placeholder="Describe la no conformidad o trabajo pendiente..."
            className="w-full bg-[var(--bg-elevated)] border border-[var(--text-primary)] p-3 font-mono text-sm focus:outline-none resize-none"
          />
        </div>

        <button
          onClick={handleSave}
          disabled={saving}
          className="w-full px-6 py-4 bg-[var(--text-primary)] text-[var(--bg-surface)] font-mono font-black uppercase tracking-widest text-sm hover:brightness-110 disabled:opacity-50 disabled:cursor-not-allowed transition-colors flex items-center justify-center gap-2 shadow-[4px_4px_0px_0px_rgba(0,0,0,1)]"
        >
          <UploadCloud size={18} />
          {saving ? "Guardando..." : "Reportar Observación"}
        </button>

      </div>
    </div>
  );
}
