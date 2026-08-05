"use client";

import React, { useState, useRef } from "react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { useAuth } from "@/contexts/AuthContext";
import { Camera, Loader2, Save } from "lucide-react";
import { toast } from "sonner";
import { storage, db } from "@/lib/firebase";
import { ref, uploadBytesResumable, getDownloadURL } from "firebase/storage";
import { updateProfile } from "firebase/auth";
import { doc, getDoc, setDoc } from "firebase/firestore";

export default function ProfileSettingsModal({
  isOpen,
  onClose,
}: {
  isOpen: boolean;
  onClose: () => void;
}) {
  const { user } = useAuth();
  const [displayName, setDisplayName] = useState(user?.displayName || "");
  const [jobTitle, setJobTitle] = useState("");
  const [biography, setBiography] = useState("");
  const [isUploading, setIsUploading] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  React.useEffect(() => {
    if (isOpen && user) {
      // Carga extra de perfil — prefiere el hogar canónico usuarios/, cae a
      // users/ (legado) para no "perder" datos guardados antes de la
      // unificación ago-2026 (ver AuthRepository.ts).
      getDoc(doc(db, "usuarios", user.uid))
        .then((canonico) =>
          canonico.exists() ? canonico : getDoc(doc(db, "users", user.uid)),
        )
        .then((docSnap) => {
          if (docSnap.exists()) {
            const data = docSnap.data();
            if (data.jobTitle) setJobTitle(data.jobTitle);
            if (data.biography) setBiography(data.biography);
          }
        })
        .catch(console.error);
    }
  }, [isOpen, user]);

  const handleImageChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !user) return;

    // Validate image
    if (!file.type.startsWith("image/")) {
      toast.error("Por favor, selecciona una imagen válida.");
      return;
    }

    if (file.size > 5 * 1024 * 1024) {
      toast.error("La imagen debe ser menor a 5MB.");
      return;
    }

    try {
      setIsUploading(true);
      const storageRef = ref(storage, `avatars/${user.uid}_${Date.now()}`);

      const uploadTask = uploadBytesResumable(storageRef, file);

      uploadTask.on(
        "state_changed",
        null,
        (error) => {
          toast.error("Error al subir la imagen");
          console.error(error);
          setIsUploading(false);
        },
        async () => {
          const downloadURL = await getDownloadURL(uploadTask.snapshot.ref);
          await updateProfile(user, { photoURL: downloadURL });
          toast.success("Foto de perfil actualizada exitosamente");
          setIsUploading(false);
          // Force a tiny re-render or reload user
          window.location.reload();
        },
      );
    } catch (err) {
      toast.error("Ocurrió un error inesperado.");
      setIsUploading(false);
    }
  };

  const handleSaveProfile = async () => {
    if (!user) return;
    try {
      setIsSaving(true);
      await updateProfile(user, { displayName });
      // Hogar canónico usuarios/ (auditoría ago-2026 — ver AuthRepository.ts)
      await setDoc(
        doc(db, "usuarios", user.uid),
        {
          jobTitle,
          biography,
        },
        { merge: true },
      );
      toast.success("Perfil actualizado");
      setTimeout(() => {
        window.location.reload();
      }, 500);
    } catch (err) {
      toast.error("No se pudo actualizar el perfil.");
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <Dialog open={isOpen} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="sm:max-w-md bg-[var(--bg-surface)] dark:bg-[var(--bg-base)] border-[var(--border-subtle)] dark:border-white/10 shadow-2xl">
        <DialogHeader>
          <DialogTitle className="text-xl font-bold font-sora text-[var(--text-primary)] dark:text-white">
            Configuración de Perfil
          </DialogTitle>
        </DialogHeader>

        <div className="flex flex-col gap-6 py-4">
          <div className="flex flex-col items-center justify-center gap-4">
            <div
              className="relative group cursor-pointer"
              onClick={() => fileInputRef.current?.click()}
            >
              <div className="w-24 h-24 rounded-full overflow-hidden border-2 border-[var(--accent)] bg-[var(--bg-elevated)] dark:bg-[var(--bg-surface)] flex items-center justify-center">
                {user?.photoURL ? (
                  <img
                    src={user.photoURL}
                    alt="Avatar"
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <span className="text-3xl font-bold text-[var(--accent)]">
                    {user?.displayName?.charAt(0).toUpperCase() ||
                      user?.email?.charAt(0).toUpperCase()}
                  </span>
                )}
              </div>

              <div className="absolute inset-0 bg-black/40 rounded-full opacity-0 group-hover:opacity-100 transition-opacity flex flex-col items-center justify-center gap-1">
                {isUploading ? (
                  <Loader2 className="animate-spin text-white w-6 h-6" />
                ) : (
                  <>
                    <Camera className="text-white w-6 h-6" />
                    <span className="text-white text-[10px] font-bold">
                      Cambiar
                    </span>
                  </>
                )}
              </div>
            </div>

            <input
              type="file"
              ref={fileInputRef}
              className="hidden"
              accept="image/png, image/jpeg, image/webp"
              onChange={handleImageChange}
            />
          </div>

          <div className="flex flex-col gap-4">
            <div className="flex flex-col gap-1.5">
              <label className="text-[12px] font-bold text-[var(--text-secondary)] uppercase tracking-wider">
                Nombre a Mostrar
              </label>
              <input
                type="text"
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                className="w-full h-11 px-3 bg-[var(--bg-base)] dark:bg-[var(--bg-surface)]/5 border border-[var(--border-subtle)] dark:border-white/10 rounded-lg text-[var(--text-primary)] dark:text-white focus:outline-none focus:border-[var(--accent)] transition-colors"
                placeholder="Ej. Juan Pérez"
              />
            </div>

            <div className="flex flex-col gap-1.5">
              <label className="text-[12px] font-bold text-[var(--text-secondary)] uppercase tracking-wider">
                Cargo / Profesión
              </label>
              <input
                type="text"
                value={jobTitle}
                onChange={(e) => setJobTitle(e.target.value)}
                className="w-full h-11 px-3 bg-[var(--bg-base)] dark:bg-[var(--bg-surface)]/5 border border-[var(--border-subtle)] dark:border-white/10 rounded-lg text-[var(--text-primary)] dark:text-white focus:outline-none focus:border-[var(--accent)] transition-colors"
                placeholder="Ej. Ingeniero Civil, Arquitecto..."
              />
            </div>

            <div className="flex flex-col gap-1.5">
              <label className="text-[12px] font-bold text-[var(--text-secondary)] uppercase tracking-wider">
                Biografía / Descripción
              </label>
              <textarea
                value={biography}
                onChange={(e) => setBiography(e.target.value)}
                className="w-full min-h-[80px] p-3 bg-[var(--bg-base)] dark:bg-[var(--bg-surface)]/5 border border-[var(--border-subtle)] dark:border-white/10 rounded-lg text-[var(--text-primary)] dark:text-white focus:outline-none focus:border-[var(--accent)] transition-colors resize-none"
                placeholder="Cuéntanos un poco sobre tu experiencia o rol..."
              />
            </div>

            <div className="flex flex-col gap-1.5 opacity-60">
              <label className="text-[12px] font-bold text-[var(--text-secondary)] uppercase tracking-wider">
                Correo Electrónico
              </label>
              <input
                type="email"
                value={user?.email || ""}
                readOnly
                className="w-full h-11 px-3 bg-[var(--bg-elevated)] dark:bg-[var(--bg-surface)]/5 border border-[var(--border-subtle)] dark:border-white/10 rounded-lg text-[var(--text-secondary)] cursor-not-allowed"
              />
              <span className="text-[10px] text-[var(--text-muted)]">
                Por seguridad, el correo no se puede cambiar aquí.
              </span>
            </div>
          </div>

          <button
            onClick={handleSaveProfile}
            disabled={isSaving || isUploading}
            className="w-full h-11 bg-[var(--accent)] hover:opacity-90 disabled:bg-[var(--bg-elevated)] disabled:cursor-not-allowed text-white font-bold rounded-lg transition-colors flex items-center justify-center gap-2"
          >
            {isSaving ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <Save className="w-4 h-4" />
            )}
            Guardar Cambios
          </button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
