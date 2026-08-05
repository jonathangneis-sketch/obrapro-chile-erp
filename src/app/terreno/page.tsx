"use client";

import React, { useState, useEffect } from "react";
import { HardHat, WifiOff, Wifi, AlertTriangle } from "lucide-react";

export default function TerrenoDashboard() {
  const [isOnline, setIsOnline] = useState(() =>
    typeof navigator !== "undefined" ? navigator.onLine : true,
  );

  useEffect(() => {
    const goOnline = () => setIsOnline(true);
    const goOffline = () => setIsOnline(false);
    window.addEventListener("online", goOnline);
    window.addEventListener("offline", goOffline);
    return () => {
      window.removeEventListener("online", goOnline);
      window.removeEventListener("offline", goOffline);
    };
  }, []);

  return (
    <div className="min-h-full flex flex-col">
      {/* Header Mobile */}
      <div className="bg-[var(--accent)] pt-safe pb-4 px-5 shadow-md">
        <div className="flex items-center justify-between mt-4">
          <div>
            <h1 className="text-2xl font-black text-[var(--text-primary)] tracking-tight leading-none">
              CONSTRUX
            </h1>
            <p className="text-xs font-bold text-[var(--text-primary)]/70 uppercase tracking-widest mt-0.5">
              Modo Terreno
            </p>
          </div>
          <div className="bg-[var(--bg-base)]/10 p-2 rounded-full">
            <HardHat size={24} className="text-[var(--text-primary)]" />
          </div>
        </div>
      </div>

      {/* Network Status Banner */}
      {!isOnline && (
        <div className="bg-red-600 text-[var(--text-primary)] px-4 py-2 flex items-center justify-center gap-2 text-xs font-bold uppercase tracking-wider">
          <WifiOff size={14} />
          <span>Sin Conexión (Modo Offline)</span>
        </div>
      )}

      {/* Content */}
      <div className="p-5 flex-1 flex flex-col gap-4">
        <h2 className="text-sm font-bold text-[var(--text-secondary)] uppercase tracking-widest mb-2">
          Acciones Rápidas
        </h2>

        {/* Botón Gigante (Touch-First) */}
        <button
          onClick={() => (window.location.href = "/terreno/informe")}
          className="w-full min-h-[80px] bg-[var(--bg-surface)] border-2 border-[var(--border-default)] rounded-2xl flex items-center p-4 gap-4 shadow-sm active:bg-[var(--bg-base)] active:scale-[0.98] transition-all"
        >
          <div className="w-12 h-12 rounded-full bg-blue-100 text-blue-600 flex items-center justify-center shrink-0">
            <svg
              width="24"
              height="24"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.5"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <path d="M14.5 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7.5L14.5 2z" />
              <polyline points="14 2 14 8 20 8" />
              <line x1="16" y1="13" x2="8" y2="13" />
              <line x1="16" y1="17" x2="8" y2="17" />
              <line x1="10" y1="9" x2="8" y2="9" />
            </svg>
          </div>
          <div className="text-left flex-1">
            <h3 className="text-lg font-black text-[var(--text-primary)] leading-tight">
              Informe de Avance
            </h3>
            <p className="text-xs text-[var(--text-secondary)] font-medium">
              Registrar avance diario e HH
            </p>
          </div>
        </button>

        <button className="w-full min-h-[80px] bg-[var(--bg-surface)] border-2 border-[var(--border-default)] rounded-2xl flex items-center p-4 gap-4 shadow-sm active:bg-[var(--bg-base)] active:scale-[0.98] transition-all">
          <div className="w-12 h-12 rounded-full bg-amber-100 text-amber-600 flex items-center justify-center shrink-0">
            <svg
              width="24"
              height="24"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.5"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z" />
              <polyline points="3.27 6.96 12 12.01 20.73 6.96" />
              <line x1="12" y1="22.08" x2="12" y2="12" />
            </svg>
          </div>
          <div className="text-left flex-1">
            <h3 className="text-lg font-black text-[var(--text-primary)] leading-tight">
              Recepción Bodega
            </h3>
            <p className="text-xs text-[var(--text-secondary)] font-medium">
              Escanear guías de despacho
            </p>
          </div>
        </button>

        <button className="w-full min-h-[80px] bg-[var(--bg-surface)] border-2 border-[var(--border-default)] rounded-2xl flex items-center p-4 gap-4 shadow-sm active:bg-[var(--bg-base)] active:scale-[0.98] transition-all">
          <div className="w-12 h-12 rounded-full bg-red-100 text-red-600 flex items-center justify-center shrink-0">
            <AlertTriangle size={24} strokeWidth={2.5} />
          </div>
          <div className="text-left flex-1">
            <h3 className="text-lg font-black text-[var(--text-primary)] leading-tight">
              No Conformidad (NC)
            </h3>
            <p className="text-xs text-[var(--text-secondary)] font-medium">
              Registrar hallazgo de calidad
            </p>
          </div>
        </button>
      </div>
    </div>
  );
}
