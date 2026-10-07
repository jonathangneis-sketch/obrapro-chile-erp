"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ChevronLeft, Save, Box } from "lucide-react";
import { toast } from "sonner";
import { createResourceAction } from "@/lib/services/apuClientService";
import { ResourceCategory } from "@/types/apu";

export default function NuevoRecursoPage() {
  const router = useRouter();
  const [saving, setSaving] = useState(false);
  const [formData, setFormData] = useState({
    codigo: "",
    descripcion: "",
    categoria: "MATERIAL" as ResourceCategory,
    unidad: "un",
    precioBase: "",
    moneda: "CLP" as "CLP" | "UF",
    proveedor: "",
  });

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await createResourceAction({
        codigo: formData.codigo,
        descripcion: formData.descripcion,
        categoria: formData.categoria,
        unidad: formData.unidad,
        precioBase: Number(formData.precioBase),
        moneda: formData.moneda,
        activo: true,
        proveedor: formData.proveedor
      });

      if (!res.success) throw new Error(res.error);
      
      toast.success("Recurso guardado en el Maestro.");
      router.push("/dashboard/apu");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Error al guardar");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="min-h-full bg-[var(--bg-base)] p-4 @xl:p-6 @3xl:p-12">
      <div className="max-w-[800px] mx-auto">
        
        <Link href="/dashboard/apu" className="inline-flex items-center gap-2 text-xs font-bold text-[var(--text-muted)] hover:text-[var(--text-primary)] transition-colors mb-8">
          <ChevronLeft size={16} /> VOLVER AL MAESTRO
        </Link>

        <div className="bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-2xl p-4 @xl:p-8 shadow-sm">
          <div className="flex items-center gap-3 mb-8 pb-6 border-b border-[var(--border-subtle)]">
            <div className="w-10 h-10 rounded-xl bg-[color-mix(in_srgb,var(--status-info)_10%,transparent)] text-[var(--status-info)] flex items-center justify-center shrink-0">
              <Box size={20} />
            </div>
            <div className="min-w-0">
              <h1 className="text-xl font-bold text-[var(--text-primary)]">Nuevo Recurso Base</h1>
              <p className="text-sm text-[var(--text-muted)]">Añade un material, equipo o mano de obra a tu catálogo.</p>
            </div>
          </div>

          <form onSubmit={handleSubmit} className="space-y-6">
            <div className="grid grid-cols-1 @xl:grid-cols-2 gap-6">
              <div>
                <label className="block text-xs font-bold text-[var(--text-muted)] mb-1.5 uppercase">Código Interno</label>
                <input required type="text" value={formData.codigo} onChange={e => setFormData({...formData, codigo: e.target.value})} placeholder="Ej: MAT-001" className="w-full bg-[var(--bg-elevated)] border border-[var(--border-subtle)] rounded-lg px-4 py-3 text-sm" />
              </div>
              <div>
                <label className="block text-xs font-bold text-[var(--text-muted)] mb-1.5 uppercase">Categoría</label>
                <select value={formData.categoria} onChange={e => setFormData({...formData, categoria: e.target.value as ResourceCategory})} className="w-full bg-[var(--bg-elevated)] border border-[var(--border-subtle)] rounded-lg px-4 py-3 text-sm">
                  <option value="MATERIAL">Material</option>
                  <option value="MANO_OBRA">Mano de Obra</option>
                  <option value="EQUIPO">Equipo o Maquinaria</option>
                  <option value="SUBCONTRATO">Subcontrato</option>
                </select>
              </div>
              <div className="@xl:col-span-2">
                <label className="block text-xs font-bold text-[var(--text-muted)] mb-1.5 uppercase">Descripción</label>
                <input required type="text" value={formData.descripcion} onChange={e => setFormData({...formData, descripcion: e.target.value})} placeholder="Ej: Cemento Melón Especial 25kg" className="w-full bg-[var(--bg-elevated)] border border-[var(--border-subtle)] rounded-lg px-4 py-3 text-sm" />
              </div>
              <div>
                <label className="block text-xs font-bold text-[var(--text-muted)] mb-1.5 uppercase">Unidad de Medida</label>
                <input required type="text" value={formData.unidad} onChange={e => setFormData({...formData, unidad: e.target.value})} placeholder="Ej: un, m3, hh, gl" className="w-full bg-[var(--bg-elevated)] border border-[var(--border-subtle)] rounded-lg px-4 py-3 text-sm" />
              </div>
              <div>
                <label className="block text-xs font-bold text-[var(--text-muted)] mb-1.5 uppercase">Precio Costo Directo Neto</label>
                <div className="flex gap-2">
                  <select value={formData.moneda} onChange={e => setFormData({...formData, moneda: e.target.value as "CLP"|"UF"})} className="bg-[var(--bg-elevated)] border border-[var(--border-subtle)] rounded-lg px-3 py-3 text-sm w-24 shrink-0">
                    <option value="CLP">$ CLP</option>
                    <option value="UF">UF</option>
                  </select>
                  <input required type="number" min="0" step="any" value={formData.precioBase} onChange={e => setFormData({...formData, precioBase: e.target.value})} placeholder="Ej: 4500" className="flex-1 min-w-0 bg-[var(--bg-elevated)] border border-[var(--border-subtle)] rounded-lg px-4 py-3 text-sm" />
                </div>
              </div>
              <div className="@xl:col-span-2">
                <label className="block text-xs font-bold text-[var(--text-muted)] mb-1.5 uppercase">Proveedor Referencial (Opcional)</label>
                <input type="text" value={formData.proveedor} onChange={e => setFormData({...formData, proveedor: e.target.value})} placeholder="Ej: Easy, Sodimac, Imperial" className="w-full bg-[var(--bg-elevated)] border border-[var(--border-subtle)] rounded-lg px-4 py-3 text-sm" />
              </div>
            </div>

            <div className="pt-6 border-t border-[var(--border-subtle)] flex justify-end">
              <button 
                type="submit"
                disabled={saving}
                className="flex items-center gap-2 bg-[var(--text-primary)] hover:brightness-110 text-[var(--bg-surface)] font-bold px-6 py-3 rounded-xl transition-all text-sm disabled:opacity-50"
              >
                {saving ? <div className="w-4 h-4 border-2 border-[color-mix(in_srgb,var(--bg-surface)_30%,transparent)] border-t-white rounded-full animate-spin" /> : <Save size={16} />}
                GUARDAR RECURSO
              </button>
            </div>
          </form>

        </div>
      </div>
    </div>
  );
}
