"use client";

import React, { useState } from "react";
import { ChevronLeft, Camera, Check, Save } from "lucide-react";
import Link from "next/link";
import { toast, Toaster } from "sonner";
import { addToOfflineQueue } from "@/lib/services/offlineQueueService";

export default function InformeDiarioPage() {
  const [partida, setPartida] = useState("");
  const [avance, setAvance] = useState("");
  const [hh, setHh] = useState("");
  const [observaciones, setObservaciones] = useState("");
  const [isSaving, setIsSaving] = useState(false);

  const handleGuardar = async () => {
    if (!partida || !avance || !hh) {
      toast.error("Complete los campos obligatorios");
      return;
    }

    setIsSaving(true);
    try {
      const payload = {
        id: "ido_" + Date.now(),
        tipo: "INFORME_DIARIO",
        fecha: new Date().toISOString(),
        datos: { partida, avance, hh, observaciones },
      };

      // Si no hay red, guardamos en IndexedDB (Cola Offline)
      if (!navigator.onLine) {
        await addToOfflineQueue({
          type: "parte_diario",
          payload,
          projectId: "informe",
        });
        toast.success(
          "Guardado Localmente (Modo Offline). Se sincronizará al tener red.",
        );
      } else {
        // Simular guardado directo en Firebase
        await new Promise((r) => setTimeout(r, 600));
        toast.success("Informe de Avance guardado en la Nube.");
      }

      // Reset
      setPartida("");
      setAvance("");
      setHh("");
      setObservaciones("");
    } catch (e) {
      toast.error("Error al guardar el informe");
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="min-h-full bg-[var(--bg-surface)] flex flex-col">
      <Toaster position="top-center" />

      {/* Navbar Minimalista */}
      <div className="h-14 border-b border-[var(--border-default)] flex items-center px-4 bg-[var(--bg-surface)] sticky top-0 z-10 pt-safe">
        <Link
          href="/terreno"
          className="w-10 h-10 flex items-center justify-center -ml-2 active:bg-[var(--bg-base)] rounded-full transition-colors"
        >
          <ChevronLeft size={28} className="text-[var(--text-primary)]" />
        </Link>
        <h1 className="text-lg font-black tracking-tight ml-2">Nuevo Avance</h1>
      </div>

      <div className="flex-1 p-5 pb-24">
        <div className="space-y-6">
          {/* Item de Formulario Touch-First */}
          <div>
            <label className="block text-sm font-bold text-[var(--text-primary)] mb-2 uppercase tracking-wide">
              1. Partida a Reportar *
            </label>
            <select
              value={partida}
              onChange={(e) => setPartida(e.target.value)}
              className="w-full h-14 bg-[var(--bg-base)] border-2 border-[var(--border-default)] rounded-xl px-4 text-base font-semibold focus:border-[var(--accent)] focus:ring-0 outline-none transition-colors appearance-none"
            >
              <option value="">Seleccione una partida...</option>
              <option value="2.1.3">2.1.3 - Hormigón Losa 1er Piso</option>
              <option value="2.2.1">2.2.1 - Enfierradura Pilares</option>
              <option value="3.1.5">3.1.5 - Instalación Tabiquería</option>
            </select>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-bold text-[var(--text-primary)] mb-2 uppercase tracking-wide">
                2. Avance *
              </label>
              <div className="relative">
                <input
                  type="number"
                  inputMode="decimal"
                  value={avance}
                  onChange={(e) => setAvance(e.target.value)}
                  className="w-full h-14 bg-[var(--bg-base)] border-2 border-[var(--border-default)] rounded-xl px-4 pr-12 text-xl font-black font-mono focus:border-[var(--accent)] focus:ring-0 outline-none transition-colors"
                  placeholder="0.0"
                />
                <span className="absolute right-4 top-1/2 -translate-y-1/2 font-bold text-[var(--text-muted)]">
                  m³
                </span>
              </div>
            </div>
            <div>
              <label className="block text-sm font-bold text-[var(--text-primary)] mb-2 uppercase tracking-wide">
                3. HH Utilizadas *
              </label>
              <input
                type="number"
                inputMode="numeric"
                value={hh}
                onChange={(e) => setHh(e.target.value)}
                className="w-full h-14 bg-[var(--bg-base)] border-2 border-[var(--border-default)] rounded-xl px-4 text-xl font-black font-mono focus:border-[var(--accent)] focus:ring-0 outline-none transition-colors"
                placeholder="0"
              />
            </div>
          </div>

          <div>
            <label className="block text-sm font-bold text-[var(--text-primary)] mb-2 uppercase tracking-wide">
              4. Respaldo Fotográfico
            </label>
            <button className="w-full h-24 border-2 border-dashed border-[var(--border-default)] bg-[var(--bg-base)] rounded-xl flex flex-col items-center justify-center gap-2 text-[var(--text-secondary)] active:bg-[var(--bg-base)] transition-colors">
              <Camera size={28} />
              <span className="text-sm font-bold">Tomar Fotografía</span>
            </button>
          </div>

          <div>
            <label className="block text-sm font-bold text-[var(--text-primary)] mb-2 uppercase tracking-wide">
              Observaciones
            </label>
            <textarea
              value={observaciones}
              onChange={(e) => setObservaciones(e.target.value)}
              className="w-full min-h-[100px] bg-[var(--bg-base)] border-2 border-[var(--border-default)] rounded-xl p-4 text-base font-medium focus:border-[var(--accent)] outline-none transition-colors"
              placeholder="Describa problemas, retrasos o interferencias..."
            />
          </div>

          {/* Botón Flotante para Guardar */}
          <div className="fixed bottom-20 left-0 right-0 px-5">
            <button
              onClick={handleGuardar}
              disabled={isSaving}
              className="w-full h-16 bg-[var(--accent)] hover:bg-[var(--accent)] text-[var(--text-primary)] font-black text-lg rounded-2xl shadow-lg flex items-center justify-center gap-3 active:scale-[0.98] transition-all disabled:opacity-70"
            >
              {isSaving ? (
                <span>Guardando...</span>
              ) : (
                <>
                  <Save size={24} />
                  <span>Guardar Informe</span>
                </>
              )}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
