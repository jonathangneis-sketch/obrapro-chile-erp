"use client";

import React, { useState, useMemo } from "react";
import { toast } from "sonner";
import { useRouter } from "next/navigation";
import { 
  Building2, 
  User, 
  Mail, 
  Phone, 
  Bot, 
  Calculator, 
  FileText,
  Plus,
  Trash2,
  FileCheck2,
  Send
} from "lucide-react";
import { createPropuestaAction } from "@/lib/actions/crm";
import { ItemCotizado } from "@/lib/domain/crm/models";

export function PropuestaForm() {
  const router = useRouter();
  const [saving, setSaving] = useState(false);
  const [generatingAI, setGeneratingAI] = useState(false);

  // 1. Datos del Cliente y Descripción
  const [formData, setFormData] = useState({
    nombreCliente: "",
    rutCliente: "",
    contacto: "",
    email: "",
    telefono: "",
    descripcion: "",
  });

  // 2. Partidas (APU)
  const [items, setItems] = useState<ItemCotizado[]>([]);

  // 3. Parámetros Financieros
  const [gastosGenerales, setGastosGenerales] = useState(15); // %
  const [utilidad, setUtilidad] = useState(10); // %

  // --- CÁLCULOS EN VIVO ---
  const costoDirecto = useMemo(() => items.reduce((acc, item) => acc + item.subtotal, 0), [items]);
  const montoGG = useMemo(() => costoDirecto * (gastosGenerales / 100), [costoDirecto, gastosGenerales]);
  const montoUtilidad = useMemo(() => costoDirecto * (utilidad / 100), [costoDirecto, utilidad]);
  const neto = costoDirecto + montoGG + montoUtilidad;
  const impuestos = neto * 0.19; // IVA 19%
  const precioVenta = neto + impuestos;

  // --- HANDLERS ---
  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
    setFormData(prev => ({ ...prev, [e.target.name]: e.target.value }));
  };

  const handleSimularIA = async () => {
    if (!formData.descripcion) {
      toast.error("Por favor, ingresa una descripción del requerimiento primero.");
      return;
    }
    setGeneratingAI(true);
    
    // Simulación de llamada a Claude/Gemini para APU
    setTimeout(() => {
      setItems([
        { id: "1", codigo: "1.1", descripcion: "Instalación de faenas y trazado", unidad: "GL", cantidad: 1, precioUnitario: 450000, subtotal: 450000, fuente: "IA" },
        { id: "2", codigo: "2.1", descripcion: "Hormigón fundaciones H30", unidad: "m3", cantidad: 12, precioUnitario: 120000, subtotal: 1440000, fuente: "IA" },
        { id: "3", codigo: "3.1", descripcion: "Estructura metálica galpón (Acero A36)", unidad: "kg", cantidad: 3500, precioUnitario: 1800, subtotal: 6300000, fuente: "IA" },
        { id: "4", codigo: "4.1", descripcion: "Cubierta PV4 pre-pintada", unidad: "m2", cantidad: 300, precioUnitario: 15000, subtotal: 4500000, fuente: "IA" }
      ]);
      setGeneratingAI(false);
      toast.success("Partidas sugeridas por Inteligencia Artificial.");
    }, 2000);
  };

  const handleSave = async (estado: "EN_PREPARACION" | "ENVIADA") => {
    if (!formData.nombreCliente || !formData.email) {
      toast.error("Nombre del cliente y correo son obligatorios.");
      return;
    }
    
    setSaving(true);
    try {
      const res = await createPropuestaAction({
        cliente: {
          nombre: formData.nombreCliente,
          rut: formData.rutCliente,
          contacto: formData.contacto,
          email: formData.email,
          telefono: formData.telefono
        },
        descripcion: formData.descripcion,
        archivos: [],
        items,
        costoDirecto,
        gastosGenerales,
        utilidad,
        impuestos: 19,
        precioVenta,
        estado
      });
      
      if (!res.success) throw new Error(res.error);
      
      toast.success(estado === "ENVIADA" ? "Propuesta enviada al cliente" : "Propuesta guardada en borrador");
      router.push("/dashboard/crm");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Error al guardar");
    } finally {
      setSaving(false);
    }
  };

  const formatearMonto = (monto: number) => {
    return new Intl.NumberFormat("es-CL", { style: "currency", currency: "CLP" }).format(monto);
  };

  return (
    <div className="grid grid-cols-1 xl:grid-cols-12 gap-8">
      {/* COLUMNA IZQUIERDA: Captura y APU */}
      <div className="xl:col-span-8 space-y-6">
        
        {/* BLOQUE 1: Cliente y Requerimiento */}
        <div className="bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-2xl p-6 shadow-sm">
          <h3 className="text-sm font-bold flex items-center gap-2 mb-6 pb-4 border-b border-[var(--border-subtle)]">
            <User size={16} className="text-[var(--primary)]" />
            Datos del Cliente y Solicitud
          </h3>
          
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5 mb-6">
            <div>
              <label className="block text-xs font-bold text-[var(--text-muted)] mb-1.5 uppercase">Razón Social / Nombre</label>
              <input type="text" name="nombreCliente" value={formData.nombreCliente} onChange={handleInputChange} className="w-full bg-[var(--bg-elevated)] border border-[var(--border-subtle)] rounded-lg px-4 py-2.5 text-sm" placeholder="Ej: Inmobiliaria Aconcagua" required />
            </div>
            <div>
              <label className="block text-xs font-bold text-[var(--text-muted)] mb-1.5 uppercase">RUT</label>
              <input type="text" name="rutCliente" value={formData.rutCliente} onChange={handleInputChange} className="w-full bg-[var(--bg-elevated)] border border-[var(--border-subtle)] rounded-lg px-4 py-2.5 text-sm" placeholder="Ej: 76.123.456-7" />
            </div>
            <div>
              <label className="block text-xs font-bold text-[var(--text-muted)] mb-1.5 uppercase">Nombre Contacto</label>
              <input type="text" name="contacto" value={formData.contacto} onChange={handleInputChange} className="w-full bg-[var(--bg-elevated)] border border-[var(--border-subtle)] rounded-lg px-4 py-2.5 text-sm" placeholder="Ej: Juan Pérez" />
            </div>
            <div>
              <label className="block text-xs font-bold text-[var(--text-muted)] mb-1.5 uppercase">Email</label>
              <input type="email" name="email" value={formData.email} onChange={handleInputChange} className="w-full bg-[var(--bg-elevated)] border border-[var(--border-subtle)] rounded-lg px-4 py-2.5 text-sm" placeholder="juan@empresa.com" required />
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-[var(--text-muted)] mb-1.5 uppercase">Descripción del Requerimiento</label>
            <textarea name="descripcion" value={formData.descripcion} onChange={handleInputChange} rows={3} className="w-full bg-[var(--bg-elevated)] border border-[var(--border-subtle)] rounded-lg px-4 py-3 text-sm resize-none" placeholder="Describe lo que el cliente necesita. Ej: Construcción de un galpón metálico de 300m2 con piso de hormigón." required />
          </div>
        </div>

        {/* BLOQUE 2: Copiloto APU */}
        <div className="bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-2xl p-6 shadow-sm">
          <div className="flex items-center justify-between mb-6 pb-4 border-b border-[var(--border-subtle)]">
            <h3 className="text-sm font-bold flex items-center gap-2">
              <Calculator size={16} className="text-[var(--status-info)]" />
              Presupuesto Detallado (APU)
            </h3>
            <button 
              type="button" 
              onClick={handleSimularIA}
              disabled={generatingAI}
              className="flex items-center gap-2 bg-[color-mix(in_srgb,var(--primary)_10%,transparent)] hover:bg-[color-mix(in_srgb,var(--primary)_20%,transparent)] text-[var(--primary)] text-xs font-bold px-4 py-2 rounded-lg transition-colors"
            >
              {generatingAI ? <div className="w-4 h-4 border-2 border-[color-mix(in_srgb,var(--primary)_30%,transparent)] border-t-purple-500 rounded-full animate-spin" /> : <Bot size={14} />}
              {generatingAI ? "PROCESANDO CON IA..." : "SUGERIR CON IA"}
            </button>
          </div>

          {items.length === 0 ? (
            <div className="text-center py-12 bg-[var(--bg-elevated)] rounded-xl border border-dashed border-[var(--border-subtle)]">
              <Bot size={32} className="mx-auto text-[var(--text-muted)] mb-3" />
              <p className="text-sm text-[var(--text-muted)]">Usa el Copiloto IA para generar partidas basadas en la descripción,<br/>o agrega ítems manualmente.</p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="text-left text-xs text-[var(--text-muted)] border-b border-[var(--border-subtle)]">
                    <th className="pb-3 font-medium">Ítem</th>
                    <th className="pb-3 font-medium">Descripción</th>
                    <th className="pb-3 font-medium text-center">Unidad</th>
                    <th className="pb-3 font-medium text-right">Cant.</th>
                    <th className="pb-3 font-medium text-right">P. Unitario</th>
                    <th className="pb-3 font-medium text-right">Subtotal</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border-subtle)]">
                  {items.map((item) => (
                    <tr key={item.id}>
                      <td className="py-3 font-mono text-xs">{item.codigo}</td>
                      <td className="py-3 font-medium">{item.descripcion}</td>
                      <td className="py-3 text-center text-[var(--text-muted)]">{item.unidad}</td>
                      <td className="py-3 text-right">{item.cantidad}</td>
                      <td className="py-3 text-right">{formatearMonto(item.precioUnitario)}</td>
                      <td className="py-3 text-right font-bold">{formatearMonto(item.subtotal)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>

      {/* COLUMNA DERECHA: Cotizador y Acciones */}
      <div className="xl:col-span-4 space-y-6">
        
        {/* BLOQUE 3: Cotizador Financiero */}
        <div className="bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-2xl p-6 shadow-sm sticky top-24">
          <h3 className="text-sm font-bold flex items-center gap-2 mb-6 pb-4 border-b border-[var(--border-subtle)]">
            <FileText size={16} className="text-[var(--status-success)]" />
            Resumen Comercial
          </h3>
          
          <div className="space-y-5 mb-8">
            <div className="flex justify-between text-sm">
              <span className="text-[var(--text-muted)]">Costo Directo Total</span>
              <span className="font-medium">{formatearMonto(costoDirecto)}</span>
            </div>

            {/* Sliders GG y Utilidad */}
            <div className="space-y-3">
              <div className="flex justify-between text-sm">
                <span className="text-[var(--text-muted)] flex items-center gap-2">Gastos Generales ({gastosGenerales}%)</span>
                <span>{formatearMonto(montoGG)}</span>
              </div>
              <input type="range" min="5" max="30" value={gastosGenerales} onChange={(e) => setGastosGenerales(Number(e.target.value))} className="w-full accent-[var(--status-success)]" />
            </div>

            <div className="space-y-3">
              <div className="flex justify-between text-sm">
                <span className="text-[var(--text-muted)] flex items-center gap-2">Utilidad ({utilidad}%)</span>
                <span>{formatearMonto(montoUtilidad)}</span>
              </div>
              <input type="range" min="5" max="30" value={utilidad} onChange={(e) => setUtilidad(Number(e.target.value))} className="w-full accent-[var(--status-success)]" />
            </div>

            <div className="flex justify-between text-sm pt-4 border-t border-[var(--border-subtle)]">
              <span className="text-[var(--text-muted)]">Subtotal Neto</span>
              <span className="font-medium">{formatearMonto(neto)}</span>
            </div>
            <div className="flex justify-between text-sm text-[var(--text-muted)]">
              <span>IVA (19%)</span>
              <span>{formatearMonto(impuestos)}</span>
            </div>
          </div>

          <div className="bg-[var(--bg-elevated)] rounded-xl p-4 mb-8 border border-[var(--border-subtle)] flex justify-between items-center">
            <span className="text-xs font-bold text-[var(--text-muted)] uppercase tracking-wider">Precio Venta</span>
            <span className="text-2xl font-black text-[var(--status-success)]">{formatearMonto(precioVenta)}</span>
          </div>

          <div className="space-y-3">
            <button 
              onClick={() => handleSave("EN_PREPARACION")}
              disabled={saving}
              className="w-full bg-[var(--bg-surface)] border border-[var(--border-subtle)] hover:bg-[var(--bg-elevated)] text-[var(--text-secondary)] font-bold text-xs px-4 py-3 rounded-xl transition-all flex justify-center items-center gap-2"
            >
              <FileCheck2 size={16} /> GUARDAR BORRADOR
            </button>
            <button 
              onClick={() => handleSave("ENVIADA")}
              disabled={saving || items.length === 0}
              className="w-full bg-[var(--text-primary)] text-[var(--bg-surface)] hover:brightness-110 font-bold text-xs px-4 py-3 rounded-xl transition-all flex justify-center items-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {saving ? <div className="w-4 h-4 border-2 border-[color-mix(in_srgb,var(--bg-surface)_30%,transparent)] border-t-white rounded-full animate-spin" /> : <Send size={16} />}
              GENERAR PDF Y ENVIAR
            </button>
          </div>
        </div>

      </div>
    </div>
  );
}
