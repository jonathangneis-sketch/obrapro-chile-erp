"use client";

import React, { Suspense, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { useAuth } from "@/contexts/AuthContext";
import { toast, Toaster } from "sonner";
import { Building2, LogIn, UserPlus, Loader2, AlertTriangle } from "lucide-react";

type Estado =
  | "cargando"
  | "invalida"
  | "expirada"
  | "usada"
  | "lista"
  | "uniendo"
  | "error";

interface InvitacionView {
  organizacionNombre: string;
  rol: string;
  email: string;
}

function UnirseContenido() {
  const params = useSearchParams();
  const token = params.get("token");
  const { user, signInWithGoogle } = useAuth();

  const [estado, setEstado] = useState<Estado>("cargando");
  const [inv, setInv] = useState<InvitacionView | null>(null);

  useEffect(() => {
    let activo = true;

    async function cargar() {
      if (!token) {
        if (activo) setEstado("invalida");
        return;
      }
      try {
        const res = await fetch(
          `/api/org/invite/preview?token=${encodeURIComponent(token)}`
        );
        if (!activo) return;
        const json = (await res.json()) as { error?: string; organizacionNombre?: string; rol?: string; email?: string };
        if (!res.ok) {
          const motivo = json?.error ?? "";
          if (motivo === "usada" || res.status === 409) { setEstado("usada"); return; }
          if (motivo === "expirada" || res.status === 410) { setEstado("expirada"); return; }
          setEstado("invalida");
          return;
        }
        setInv({
          organizacionNombre: json.organizacionNombre ?? "la organización",
          rol: json.rol ?? "editor",
          email: json.email ?? "",
        });
        setEstado("lista");
      } catch {
        if (activo) setEstado("error");
      }
    }

    cargar();
    return () => {
      activo = false;
    };
  }, [token]);

  const handleUnirse = async () => {
    if (!user || !token) return;
    try {
      setEstado("uniendo");
      const idToken = await user.getIdToken();
      const res = await fetch("/api/org/join", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ idToken, token }),
      });
      const json = await res.json();
      if (!res.ok) {
        throw new Error(json?.error ?? "No se pudo aceptar la invitación");
      }
      // Refrescar el ID token para que el claim de tenancy esté disponible ya.
      await user.getIdToken(true);
      toast.success("¡Te uniste a la organización!");
      window.location.href = "/dashboard";
    } catch (e) {
      const msg = e instanceof Error ? e.message : "Error al unirse";
      toast.error(msg);
      setEstado("lista");
    }
  };

  return (
    <div className="relative min-h-screen w-full flex flex-col items-center justify-center overflow-hidden bg-black px-4">
      <Toaster theme="dark" />
      <div className="absolute inset-0 z-0 bg-gradient-to-b from-[#1a110a] via-black to-black" />

      <div className="relative z-10 w-full max-w-[460px] animate-in fade-in slide-in-from-bottom-4 duration-700">
        <div className="flex items-center justify-center gap-2 mb-8">
          <span className="text-[32px] font-extrabold tracking-tight text-white">OBRA</span>
          <span className="text-[32px] font-extrabold tracking-tight text-[#FF6B00]">PRO</span>
        </div>

        <div
          className="w-full rounded-[28px] p-8 sm:p-10 border border-white/10 text-center"
          style={{
            background: "rgba(24, 24, 27, 0.55)",
            backdropFilter: "blur(24px)",
            WebkitBackdropFilter: "blur(24px)",
            boxShadow: "0 25px 50px -12px rgba(0,0,0,0.8)",
          }}
        >
          {estado === "cargando" && (
            <div className="py-8 flex flex-col items-center gap-4 text-gray-300">
              <Loader2 className="animate-spin text-[#FF6B00]" size={32} />
              <p className="text-sm">Verificando invitación…</p>
            </div>
          )}

          {(estado === "invalida" || estado === "expirada" || estado === "usada" || estado === "error") && (
            <div className="py-6 flex flex-col items-center gap-4">
              <div className="w-14 h-14 rounded-2xl bg-red-500/10 border border-red-500/20 text-red-400 flex items-center justify-center">
                <AlertTriangle size={28} strokeWidth={1.5} />
              </div>
              <h1 className="text-xl font-medium text-white">
                {estado === "invalida" && "Invitación no válida"}
                {estado === "expirada" && "Invitación expirada"}
                {estado === "usada" && "Invitación ya utilizada"}
                {estado === "error" && "Algo salió mal"}
              </h1>
              <p className="text-[13px] text-gray-400">
                {estado === "invalida" && "El link no corresponde a ninguna invitación activa."}
                {estado === "expirada" && "Pide a tu administrador que te envíe una nueva."}
                {estado === "usada" && "Esta invitación ya fue aceptada o cancelada."}
                {estado === "error" && "No pudimos cargar la invitación. Intenta nuevamente."}
              </p>
              <a
                href="/dashboard"
                className="mt-2 text-[13px] text-[#FF6B00] hover:underline"
              >
                Ir al dashboard
              </a>
            </div>
          )}

          {(estado === "lista" || estado === "uniendo") && inv && (
            <div className="flex flex-col items-center gap-5">
              <div className="w-16 h-16 rounded-2xl bg-[#FF6B00]/10 border border-[#FF6B00]/20 text-[#FF6B00] flex items-center justify-center">
                <Building2 size={32} strokeWidth={1.5} />
              </div>
              <div>
                <p className="text-[13px] text-gray-400 mb-1">Fuiste invitado a unirte a</p>
                <h1 className="text-2xl font-semibold text-white">{inv.organizacionNombre}</h1>
                <p className="text-[13px] text-gray-400 mt-2">
                  Rol: <span className="text-gray-200 capitalize">{inv.rol}</span>
                </p>
              </div>

              {!user ? (
                <button
                  onClick={() => void signInWithGoogle()}
                  className="w-full h-[52px] mt-2 bg-white text-gray-900 font-medium rounded-xl flex items-center justify-center gap-2 hover:bg-gray-100 active:scale-[0.98] transition-all text-sm"
                >
                  <LogIn size={18} />
                  Inicia sesión para aceptar
                </button>
              ) : (
                <button
                  onClick={() => void handleUnirse()}
                  disabled={estado === "uniendo"}
                  className="w-full h-[52px] mt-2 bg-[#FF6B00] hover:bg-[#E55A00] text-white font-medium uppercase tracking-wide rounded-xl flex items-center justify-center gap-2 active:scale-[0.98] transition-all disabled:opacity-70 disabled:pointer-events-none text-sm"
                >
                  {estado === "uniendo" ? (
                    <Loader2 className="animate-spin" size={20} />
                  ) : (
                    <>
                      <UserPlus size={18} />
                      Unirme ahora
                    </>
                  )}
                </button>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

export default function UnirsePage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen w-full flex items-center justify-center bg-black">
          <Loader2 className="animate-spin text-[#FF6B00]" size={32} />
        </div>
      }
    >
      <UnirseContenido />
    </Suspense>
  );
}
