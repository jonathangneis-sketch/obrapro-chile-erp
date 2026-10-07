"use client";

import React, { useState, useRef } from "react";
import { CheckCircle2, Camera } from "lucide-react";
import { toast } from "sonner";
import { AvatarCropModal } from "./AvatarCropModal";
import { useAuth } from "@/contexts/AuthContext";
import { storage } from "@/lib/firebase";
import { getDownloadURL, ref, uploadBytesResumable } from "firebase/storage";
import { updateUserProfileAction } from "@/app/actions/profileActions";

interface ProfileUserCardProps {
  name: string;
  email: string;
  onEdit?: () => void;
}

export function ProfileUserCard({ name, email, onEdit }: ProfileUserCardProps) {
  const { user } = useAuth();
  const [avatarUrl, setAvatarUrl] = useState<string | null>(user?.photoURL || null);
  const [isUploading, setIsUploading] = useState(false);
  
  // Crop state
  const [selectedImageStr, setSelectedImageStr] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const initials = name
    ? name.split(" ").map(n => n[0]).join("").substring(0, 2).toUpperCase()
    : "US";

  const handleUploadClick = () => {
    fileInputRef.current?.click();
  };

  const readFile = (file: File) => {
    return new Promise<string>((resolve) => {
      const reader = new FileReader();
      reader.addEventListener("load", () => resolve(reader.result as string), false);
      reader.readAsDataURL(file);
    });
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (file.size > 5 * 1024 * 1024) {
      toast.error("El archivo supera el máximo de 5MB");
      return;
    }

    const imageDataUrl = await readFile(file);
    setSelectedImageStr(imageDataUrl);
    
    // Reset input
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  const handleCropComplete = async (croppedImageUrl: string) => {
    setSelectedImageStr(null);
    setIsUploading(true);
    
    if (!user) {
      setIsUploading(false);
      return;
    }

    try {
      // 1. Convert Object URL to Blob
      const response = await fetch(croppedImageUrl);
      const blob = await response.blob();

      // 2. Upload to Firebase Storage
      const storageRef = ref(storage, `avatars/${user.uid}_${Date.now()}`);
      const uploadTask = uploadBytesResumable(storageRef, blob);

      uploadTask.on(
        "state_changed",
        null,
        (error) => {
          console.error(error);
          toast.error("Error al subir la imagen");
          setIsUploading(false);
        },
        async () => {
          // 3. Get URL and update Profile. Sin try/catch, un fallo aquí dejaba
          // el botón en "Subiendo..." para siempre y sin ningún aviso.
          try {
            const downloadURL = await getDownloadURL(uploadTask.snapshot.ref);
            const idToken = await user.getIdToken();
            await updateUserProfileAction(idToken, { photoURL: downloadURL });

            await user.reload(); // update local state
            setAvatarUrl(downloadURL);
            toast.success("Foto de perfil actualizada correctamente.");

            if (onEdit) onEdit(); // Optional callback
          } catch (err) {
            console.error(err);
            toast.error("La foto se subió pero no se pudo guardar en tu perfil. Inténtalo de nuevo.");
          } finally {
            setIsUploading(false);
          }
        }
      );
    } catch (err) {
      console.error(err);
      toast.error("Ocurrió un error inesperado.");
      setIsUploading(false);
    }
  };

  return (
    <div className="flex flex-col items-center justify-center w-full h-full relative group p-4">
      {/* Avatar Container */}
      <div 
        className="relative w-[120px] h-[120px] rounded-full mb-6 border-[4px] border-[var(--bg-surface)] shadow-xl overflow-hidden cursor-pointer group-hover:border-[var(--primary)] transition-colors bg-[var(--bg-surface)]"
        onClick={handleUploadClick}
      >
        {avatarUrl ? (
          <img src={avatarUrl} alt="Avatar" className="w-full h-full object-cover" />
        ) : (
          <div className="w-full h-full bg-gradient-to-br from-[var(--primary)] to-[var(--primary)] flex items-center justify-center text-[var(--bg-surface)] text-4xl font-black tracking-tighter">
            {initials}
          </div>
        )}
        
        {/* Hover Overlay */}
        <div className="absolute inset-0 bg-[color-mix(in_srgb,var(--ink)_50%,transparent)] opacity-0 group-hover:opacity-100 flex flex-col items-center justify-center transition-opacity text-[var(--bg-surface)]">
          <Camera size={24} className="mb-1" />
          <span className="text-[10px] font-bold uppercase tracking-widest">Cambiar</span>
        </div>
      </div>
      
      <input 
        type="file" 
        accept="image/jpeg, image/png, image/webp" 
        ref={fileInputRef} 
        onChange={handleFileChange} 
        className="hidden" 
      />

      <h2 className="max-w-full break-words text-[22px] font-black text-[var(--text-primary)] mb-1 tracking-tight text-center">
        {name || "Usuario"}
      </h2>
      <p className="max-w-full break-all text-[14px] text-[var(--text-secondary)] font-medium mb-4 text-center">
        {email || "Sin correo"}
      </p>

      <div className="flex items-center gap-1.5 text-[var(--status-success)] font-bold text-[13px] mb-6 px-3 py-1 bg-[color-mix(in_srgb,var(--status-success)_10%,transparent)] rounded-full border border-[color-mix(in_srgb,var(--status-success)_20%,transparent)]">
        <CheckCircle2 size={14} strokeWidth={3} /> Activo
      </div>

      <button
        onClick={() => {
            if(onEdit) onEdit();
            handleUploadClick();
        }}
        className="w-full max-w-[200px] py-3 bg-[var(--primary)] hover:brightness-110 text-[var(--bg-surface)] rounded-xl font-bold transition-all hover:-translate-y-0.5 active:translate-y-0 disabled:opacity-50"
        disabled={isUploading}
      >
        {isUploading ? "Subiendo..." : "Subir Foto"}
      </button>
      
      <p className="text-[10px] text-[var(--text-muted)] mt-4 text-center">
        Formatos JPG/PNG, máximo 5 MB.<br/>Recomendado 400×400 px.
      </p>

      {selectedImageStr && (
        <AvatarCropModal 
          imageSrc={selectedImageStr} 
          onClose={() => setSelectedImageStr(null)} 
          onCropComplete={handleCropComplete} 
        />
      )}
    </div>
  );
}
