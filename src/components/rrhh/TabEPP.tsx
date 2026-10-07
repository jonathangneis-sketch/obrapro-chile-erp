"use client";

import React, { useState } from "react";
import { ShieldCheck, HardHat, Check, Save } from "lucide-react";
import { toast } from "sonner";
import { authFetch, mensajeDeError } from "@/lib/utils/authFetch";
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

      const res = await authFetch(`/api/rrhh/trabajadores/${trabajador.id}/epp`, {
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

      if (!res.ok) throw new Error(await mensajeDeError(res, "Error en servidor"));
      toast.success("Registro de EPP actualizado correctamente", { id: loadingToast });
      onUpdate();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Error al guardar EPP", { id: loadingToast });
    } finally {
      setIsSaving(false);
    }
  };

  const isDelivered = trabajador.seguridad?.eppEntregado;

  return (
    <div className="space-y-6">
      <div className="bg-[var(--bg-surface)] border border-[var(--border-default)] rounded-2xl overflow-hidden">
        <div className="px-6 py-5 border-b border-[var(--border-subtle)] bg-[var(--bg-base)]/50 flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <div className="p-2.5 bg-[color-mix(in_srgb,var(--status-info)_12%,transparent)] text-[var(--status-info)] rounded-xl shrink-0">
              <HardHat size={20} />
            </div>
            <div>
              <h3 className="text-base font-bold text-[var(--text-primary)] tracking-tight">Equipos de Protección Personal (EPP)</h3>
              <p className="text-sm text-[var(--text-secondary)] mt-0.5">Control de entrega de indumentaria y seguridad</p>
            </div>
          </div>
          {isDelivered && (
            <div className="flex items-center gap-2 text-[var(--status-success)] bg-[color-mix(in_srgb,var(--status-success)_8%,transparent)] px-3 py-1.5 rounded-lg border border-[color-mix(in_srgb,var(--status-success)_30%,transparent)]">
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

          <div className="grid grid-cols-1 @md:grid-cols-2 @4xl:grid-cols-3 gap-4">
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
              className="flex items-center gap-2 px-6 py-2.5 bg-[var(--primary)] hover:brightness-110 text-[var(--bg-surface)] text-sm font-bold rounded-xl shadow-sm transition-all disabled:opacity-50"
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
          ? "border-[var(--status-info)] bg-[color-mix(in_srgb,var(--status-info)_8%,transparent)] " 
          : "border-[var(--border-subtle)] bg-[var(--bg-elevated)] hover:border-[color-mix(in_srgb,var(--status-info)_50%,transparent)]"
      }`}
    >
      <div className={`w-6 h-6 rounded-md flex items-center justify-center shrink-0 border transition-colors ${
        active 
          ? "bg-[var(--primary)] border-[var(--status-info)] text-[var(--bg-surface)]" 
          : "bg-[var(--bg-surface)] border-[var(--border-default)] text-transparent"
      }`}>
        <Check size={14} strokeWidth={3} />
      </div>
      <span className={`font-semibold text-sm ${active ? "text-[var(--status-info)] " : "text-[var(--text-primary)]"}`}>
        {label}
      </span>
    </div>
  );
}
