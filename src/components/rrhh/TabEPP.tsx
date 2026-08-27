"use client";

import React, { useState } from "react";
import { ShieldCheck, HardHat, Check, Save } from "lucide-react";
import toast from "react-hot-toast";
import type { Trabajador } from "@/types/rrhh";

interface TabEPPProps {
  trabajador: Trabajador;
  onUpdate: () => void;
}

export default function TabEPP({ trabajador, onUpdate }: TabEPPProps) {
  const detalleInicial = trabajador.seguridad?.eppDetalle || {};
  
  const [epp, setEpp] = useState({
    casco: !!detalleInicial.casco,
    botas: !!detalleInicial.botas,
    guantes: !!detalleInicial.guantes,
    arnes: !!detalleInicial.arnes,
    lentes: !!(detalleInicial.otros?.includes("lentes")),
    chaleco: !!(detalleInicial.otros?.includes("chaleco")),
    tapon: !!(detalleInicial.otros?.includes("tapon")),
  });

  const [isSaving, setIsSaving] = useState(false);

  const toggle = (key: keyof typeof epp) => {
    setEpp(prev => ({ ...prev, [key]: !prev[key] }));
  };

  const save = async () => {
    setIsSaving(true);
    const loadingToast = toast.loading("Guardando registro de EPP...");
    try {
      const otros = [];
      if (epp.lentes) otros.push("lentes");
      if (epp.chaleco) otros.push("chaleco");
      if (epp.tapon) otros.push("tapon");

      const res = await fetch(`/api/rrhh/trabajadores/${trabajador.id}/epp`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          eppDetalle: {
            casco: epp.casco,
            botas: epp.botas,
            guantes: epp.guantes,
            arnes: epp.arnes,
            otros
          }
        }),
      });

      if (!res.ok) throw new Error("Error en servidor");
      toast.success("Registro de EPP actualizado correctamente", { id: loadingToast });
      onUpdate();
    } catch (e) {
      toast.error("Error al guardar EPP", { id: loadingToast });
    } finally {
      setIsSaving(false);
    }
  };

  const isDelivered = trabajador.seguridad?.eppEntregado;

  return (
    <div className="space-y-6">
      <div className="bg-[var(--bg-surface)] border border-[var(--border-default)] rounded-2xl overflow-hidden">
        <div className="px-6 py-5 border-b border-[var(--border-subtle)] bg-[var(--bg-base)]/50 flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="p-2.5 bg-blue-100 dark:bg-blue-900/30 text-blue-600 dark:text-blue-400 rounded-xl">
              <HardHat size={20} />
            </div>
            <div>
              <h3 className="text-base font-bold text-[var(--text-primary)] tracking-tight">Equipos de Protección Personal (EPP)</h3>
              <p className="text-sm text-[var(--text-secondary)] mt-0.5">Control de entrega de indumentaria y seguridad</p>
            </div>
          </div>
          {isDelivered && (
            <div className="flex items-center gap-2 text-emerald-600 bg-emerald-50 dark:bg-emerald-900/10 px-3 py-1.5 rounded-lg border border-emerald-200 dark:border-emerald-800">
              <ShieldCheck size={16} />
              <span className="text-xs font-bold uppercase tracking-wide">Entregado</span>
            </div>
          )}
        </div>
        
        <div className="p-6">
          <p className="text-sm text-[var(--text-secondary)] mb-6">
            Selecciona los elementos que han sido entregados al trabajador. 
            Este registro sirve de respaldo ante fiscalizaciones de la Dirección del Trabajo y Mutual.
          </p>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            <ItemEPP active={epp.casco} onClick={() => toggle("casco")} label="Casco de Seguridad" />
            <ItemEPP active={epp.botas} onClick={() => toggle("botas")} label="Calzado de Seguridad" />
            <ItemEPP active={epp.chaleco} onClick={() => toggle("chaleco")} label="Chaleco Reflectante" />
            <ItemEPP active={epp.guantes} onClick={() => toggle("guantes")} label="Guantes" />
            <ItemEPP active={epp.lentes} onClick={() => toggle("lentes")} label="Lentes de Seguridad" />
            <ItemEPP active={epp.tapon} onClick={() => toggle("tapon")} label="Protección Auditiva" />
            <ItemEPP active={epp.arnes} onClick={() => toggle("arnes")} label="Arnés de Seguridad" />
          </div>

          <div className="mt-8 flex justify-end">
            <button 
              onClick={save}
              disabled={isSaving}
              className="flex items-center gap-2 px-6 py-2.5 bg-blue-600 hover:bg-blue-700 text-white text-sm font-bold rounded-xl shadow-sm transition-all disabled:opacity-50"
            >
              <Save size={16} />
              {isSaving ? "Guardando..." : "Guardar Registro"}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

function ItemEPP({ active, onClick, label }: { active: boolean; onClick: () => void; label: string }) {
  return (
    <div 
      onClick={onClick}
      className={`flex items-center gap-3 p-4 rounded-xl border-2 cursor-pointer transition-all ${
        active 
          ? "border-blue-600 bg-blue-50 dark:bg-blue-900/10" 
          : "border-[var(--border-subtle)] bg-[var(--bg-elevated)] hover:border-blue-400/50"
      }`}
    >
      <div className={`w-6 h-6 rounded-md flex items-center justify-center shrink-0 border transition-colors ${
        active 
          ? "bg-blue-600 border-blue-600 text-white" 
          : "bg-[var(--bg-surface)] border-[var(--border-default)] text-transparent"
      }`}>
        <Check size={14} strokeWidth={3} />
      </div>
      <span className={`font-semibold text-sm ${active ? "text-blue-900 dark:text-blue-200" : "text-[var(--text-primary)]"}`}>
        {label}
      </span>
    </div>
  );
}
