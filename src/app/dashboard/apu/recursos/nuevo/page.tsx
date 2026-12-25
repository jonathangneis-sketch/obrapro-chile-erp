"use client";

import { mensajeErrorUsuario } from "@/lib/utils/mensajeError";
import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ChevronLeft, Save, Box } from "lucide-react";
import { toast } from "sonner";
import { createResourceAction } from "@/lib/services/apuClientService";
import { ResourceCategory } from "@/types/apu";
import { EncabezadoPagina } from "@/components/ui/EncabezadoPagina";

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
      toast.error(mensajeErrorUsuario(error, "Error al guardar"));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="min-h-full bg-[var(--bg-base)] p-4 @xl:p-6 @3xl:p-12">
      <div className="max-w-[800px] mx-auto">
        
        <Link href="/dashboard/apu" className="inline-flex items-center gap-2 text-xs font-bold text-[var(--text-muted)] hover:text-[var(--text-primary)] transition-colors mb-8">
          <ChevronLeft size={16} aria-hidden /> VOLVER AL MAESTRO
        </Link>

        <EncabezadoPagina
          seccion="Maestro de APU"
          icono={Box}
          titulo="Nuevo recurso base"
          descripcion="Añade un material, equipo o mano de obra a tu catálogo."
        />

        <div className="bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-2xl p-4 @xl:p-8 shadow-sm">

          <form onSubmit={handleSubmit} className="space-y-6">
            <div className="grid grid-cols-1 @xl:grid-cols-2 gap-6">
              <div>
                <label htmlFor="nuevo-codigo-interno" className="block text-xs font-bold text-[var(--text-muted)] mb-1.5 uppercase">Código Interno</label>
                <input id="nuevo-codigo-interno" required type="text" value={formData.codigo} onChange={e => setFormData({...formData, codigo: e.target.value})} placeholder="Ej: MAT-001" className="w-full bg-[var(--bg-elevated)] border border-[var(--border-subtle)] rounded-lg px-4 py-3 text-sm" />
              </div>
              <div>
                <label className="block text-xs font-bold text-[var(--text-muted)] mb-1.5 uppercase">Categoría</label>
                <select aria-label="Categoría" value={formData.categoria} onChange={e => setFormData({...formData, categoria: e.target.value as ResourceCategory})} className="w-full bg-[var(--bg-elevated)] border border-[var(--border-subtle)] rounded-lg px-4 py-3 text-sm">
                  <option value="MATERIAL">Material</option>
                  <option value="MANO_OBRA">Mano de Obra</option>
                  <option value="EQUIPO">Equipo o Maquinaria</option>
                  <option value="SUBCONTRATO">Subcontrato</option>
                </select>
              </div>
              <div className="@xl:col-span-2">
                <label htmlFor="nuevo-descripcion" className="block text-xs font-bold text-[var(--text-muted)] mb-1.5 uppercase">Descripción</label>
                <input id="nuevo-descripcion" required type="text" value={formData.descripcion} onChange={e => setFormData({...formData, descripcion: e.target.value})} placeholder="Ej: Cemento Melón Especial 25kg" className="w-full bg-[var(--bg-elevated)] border border-[var(--border-subtle)] rounded-lg px-4 py-3 text-sm" />
              </div>
              <div>
                <label htmlFor="nuevo-unidad-de-medida" className="block text-xs font-bold text-[var(--text-muted)] mb-1.5 uppercase">Unidad de Medida</label>
                <input id="nuevo-unidad-de-medida" required type="text" value={formData.unidad} onChange={e => setFormData({...formData, unidad: e.target.value})} placeholder="Ej: un, m3, hh, gl" className="w-full bg-[var(--bg-elevated)] border border-[var(--border-subtle)] rounded-lg px-4 py-3 text-sm" />
              </div>
              <div>
                <label className="block text-xs font-bold text-[var(--text-muted)] mb-1.5 uppercase">Precio Costo Directo Neto</label>
                <div className="flex gap-2">
                  <select aria-label="Moneda" value={formData.moneda} onChange={e => setFormData({...formData, moneda: e.target.value as "CLP"|"UF"})} className="bg-[var(--bg-elevated)] border border-[var(--border-subtle)] rounded-lg px-3 py-3 text-sm w-24 shrink-0">
                    <option value="CLP">$ CLP</option>
                    <option value="UF">UF</option>
                  </select>
                  <input required type="number" min="0" step="any" value={formData.precioBase} onChange={e => setFormData({...formData, precioBase: e.target.value})} placeholder="Ej: 4500" className="flex-1 min-w-0 bg-[var(--bg-elevated)] border border-[var(--border-subtle)] rounded-lg px-4 py-3 text-sm" />
                </div>
              </div>
              <div className="@xl:col-span-2">
                <label htmlFor="nuevo-proveedor-referencial-opcional" className="block text-xs font-bold text-[var(--text-muted)] mb-1.5 uppercase">Proveedor Referencial (Opcional)</label>
                <input id="nuevo-proveedor-referencial-opcional" type="text" value={formData.proveedor} onChange={e => setFormData({...formData, proveedor: e.target.value})} placeholder="Ej: Easy, Sodimac, Imperial" className="w-full bg-[var(--bg-elevated)] border border-[var(--border-subtle)] rounded-lg px-4 py-3 text-sm" />
              </div>
            </div>

            <div className="pt-6 border-t border-[var(--border-subtle)] flex flex-wrap justify-end gap-2">
              <button 
                type="submit"
                disabled={saving}
                className="flex items-center gap-2 bg-[var(--text-primary)] hover:brightness-110 text-[var(--bg-surface)] font-bold px-6 py-3 rounded-xl transition-opacity text-sm disabled:opacity-50"
              >
                {saving ? <div className="w-4 h-4 border-2 border-[color-mix(in_srgb,var(--bg-surface)_30%,transparent)] border-t-[var(--bg-surface)] rounded-full animate-spin" aria-hidden /> : <Save size={16} aria-hidden />}
                GUARDAR RECURSO
              </button>
            </div>
          </form>

        </div>
      </div>
    </div>
  );
}
