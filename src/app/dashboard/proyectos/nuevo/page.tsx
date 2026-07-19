"use client";

import React, { useState } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { HardHat, Building, Info, ChevronLeft, Bot, Calculator, Zap, Rocket, Crosshair, Cpu } from "lucide-react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { cn } from "@/lib/utils";
import { motion, AnimatePresence } from "framer-motion";

export default function NuevoProyectoPage() {
  const { user, sesion } = useAuth();
  const router = useRouter();
  const [saving, setSaving] = useState(false);
  const [isLicitacion, setIsLicitacion] = useState(true);

  // Estados visuales de los "Aceleradores" (Automatización)
  const [aiLegal, setAiLegal] = useState(true);
  const [autoEng, setAutoEng] = useState(true);
  const [autoApu, setAutoApu] = useState(true);

  const [formData, setFormData] = useState({
    nombre: "",
    tipo: "edificacion",
    cliente: "",
    mandanteRut: "",
    direccion: "",
    comuna: "",
    region: "",
    modalidadLicitacion: "publica",
    estrategiaFoco: "precio", // Nuevo campo estratégico
    presupuestoOficial: "", // Nuevo campo
    // Valores por defecto vacíos para cuando pase a ejecución
    modalidadContrato: "suma_alzada",
    fechaInicio: "",
    fechaTermino: "",
    multaAtraso: "",
    presupuestoTotal: 0,
    ito: "",
    permisoDOM: "",
    garantiaSeriedad: "",
    garantiaFielCumplimiento: "",
    anticipo: "",
    administradorObra: "",
    jefeTerreno: "",
    estado: "licitacion", // Cambiado de 'estudio' a 'licitacion'
    avance: 0,
  });

  const handleChange = (
    e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>,
  ) => {
    const { name, value } = e.target;
    setFormData((prev) => ({
      ...prev,
      [name]: name === "presupuestoTotal" || name === "presupuestoOficial" ? Number(value) : value,
    }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !sesion?.organizationId) return;
    setSaving(true);
    try {
      const idToken = await user.getIdToken();
      
      // Inject AI settings into a metadata or notes field just to persist the choice if needed in the future
      const dataToSave = { ...formData };
      
      const res = await fetch("/api/projects", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ idToken, data: dataToSave }),
      });
      const json = await res.json().catch(() => ({}));
      if (res.status === 403 && json?.upgrade) {
        alert(
          json.error ??
            "Alcanzaste el límite de licitaciones de tu plan. Actualiza a Pro para ofertar más obras.",
        );
        router.push("/dashboard/billing");
        return;
      }
      if (!res.ok)
        throw new Error(json?.error ?? "No se pudo iniciar la licitación");
      router.push("/dashboard/proyectos");
    } catch (error) {
      console.error("Error iniciando licitación", error);
      alert(
        error instanceof Error ? error.message : "Error al iniciar la licitación",
      );
      setSaving(false);
    }
  };

  const inputClasses =
    "w-full bg-[#050505] border border-white/10 rounded-xl px-4 py-3 text-sm text-white outline-none focus:border-emerald-500/50 focus:ring-1 focus:ring-emerald-500/50 transition-all placeholder:text-neutral-600 font-mono";
  const labelClasses =
    "block mb-2 text-[10px] uppercase tracking-widest font-bold text-neutral-400";

  return (
    <div className="min-h-screen bg-[#050505] text-white pb-32 relative overflow-hidden font-sans selection:bg-emerald-500/30">
      {/* ── AMBIENT CYBERPUNK GLOWS ── */}
      <div className="fixed top-[-20%] left-1/2 -translate-x-1/2 w-[1000px] h-[600px] bg-emerald-900/20 blur-[150px] pointer-events-none z-0 mix-blend-screen" />
      <div className="fixed bottom-[-10%] right-[-10%] w-[600px] h-[600px] bg-blue-900/10 blur-[150px] pointer-events-none z-0 mix-blend-screen" />

      {/* ── GRID OVERLAY ── */}
      <div 
        className="fixed inset-0 pointer-events-none z-0 opacity-[0.03]"
        style={{
          backgroundImage: `linear-gradient(to right, #fff 1px, transparent 1px), linear-gradient(to bottom, #fff 1px, transparent 1px)`,
          backgroundSize: `4rem 4rem`
        }}
      />

      <div className="relative z-10 max-w-5xl mx-auto pt-16 px-4 md:px-6">
        
        {/* ── TOP BAR ── */}
        <div className="flex items-center justify-end mb-16">
          <div className="flex items-center gap-3 bg-emerald-500/10 border border-emerald-500/20 px-4 py-2 rounded-full backdrop-blur-md">
            <div className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
            <span className="text-[10px] font-bold text-emerald-400 uppercase tracking-widest">SISTEMAS EN LÍNEA</span>
          </div>
        </div>

        {/* ── TIPO DE PROYECTO TOGGLE ── */}
        <div className="flex justify-center mb-12">
          <div className="bg-[#111] border border-white/10 p-1 rounded-full inline-flex relative">
            <button
              type="button"
              onClick={() => {
                setIsLicitacion(true);
                setFormData(prev => ({ ...prev, estado: "licitacion" }));
              }}
              className={cn(
                "px-8 py-3 rounded-full text-sm font-bold uppercase tracking-wider transition-all z-10",
                isLicitacion ? "text-[var(--text-primary)] bg-[var(--bg-surface)]" : "text-neutral-400 hover:text-white"
              )}
            >
              Postular a Licitación
            </button>
            <button
              type="button"
              onClick={() => {
                setIsLicitacion(false);
                setFormData(prev => ({ ...prev, estado: "ejecucion" }));
              }}
              className={cn(
                "px-8 py-3 rounded-full text-sm font-bold uppercase tracking-wider transition-all z-10",
                !isLicitacion ? "text-[var(--text-primary)] bg-[var(--bg-surface)]" : "text-neutral-400 hover:text-white"
              )}
            >
              Obra Privada / Adjudicada
            </button>
          </div>
        </div>

        {/* ── HEADER ── */}
        <motion.div 
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="mb-16 max-w-2xl text-center md:text-left"
        >
          <h1 className="text-4xl md:text-5xl font-black tracking-tighter mb-4 leading-tight">
            Centro de Comando:<br/>
            <span className="bg-gradient-to-r from-white to-neutral-500 bg-clip-text text-transparent">
              {isLicitacion ? "Preparación de Oferta" : "Alta de Proyecto"}
            </span>
          </h1>
          <p className="text-neutral-400 font-medium text-lg leading-relaxed">
            {isLicitacion 
              ? "Inicializa el entorno de la licitación. Activa los motores de Inteligencia Artificial y cálculo normativo para estructurar una oferta matemática y legalmente invencible." 
              : "Registra una obra particular o ya adjudicada para comenzar su control financiero, bodega y avance en terreno inmediatamente."}
          </p>
        </motion.div>

        <form onSubmit={handleSubmit} className="space-y-12">
          
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
            
            {/* ── COLUMNA IZQUIERDA: DATOS TÁCTICOS ── */}
            <motion.div 
              initial={{ opacity: 0, x: -20 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ delay: 0.1 }}
              className="lg:col-span-7 space-y-6"
            >
              <div className="bg-[#111]/80 backdrop-blur-xl border border-white/10 rounded-[2rem] p-8 shadow-2xl relative overflow-hidden group">
                <div className="absolute top-0 left-0 w-full h-1 bg-gradient-to-r from-neutral-800 to-white/10" />
                
                <h2 className="text-xl font-bold text-white mb-8 flex items-center gap-3">
                  <Crosshair className="text-emerald-500" size={20} />
                  {isLicitacion ? "Parámetros de la Licitación" : "Datos Generales de la Obra"}
                </h2>
                
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  <div className="md:col-span-2">
                    <label className={labelClasses}>Código ID / Nombre de Obra</label>
                    <input type="text" name="nombre" value={formData.nombre} onChange={handleChange} className={inputClasses} required placeholder="Ej: 1234-56-LQ24 / Reposición Liceo..." />
                  </div>
                  
                  <div>
                    <label className={labelClasses}>Mandante (Cliente)</label>
                    <input type="text" name="cliente" value={formData.cliente} onChange={handleChange} className={inputClasses} required placeholder="Ej: Dirección de Arquitectura MOP" />
                  </div>
                  
                  {isLicitacion && (
                    <>
                      <div>
                        <label className={labelClasses}>Modalidad Licitación</label>
                        <select name="modalidadLicitacion" value={formData.modalidadLicitacion} onChange={handleChange} className={inputClasses} required>
                          <option value="publica">Mercado Público / MOP</option>
                          <option value="privada">Licitación Privada</option>
                          <option value="trato_directo">Trato Directo / Asignación</option>
                        </select>
                      </div>

                      <div>
                        <label className={labelClasses}>Presupuesto Oficial (Mínimo Estimado)</label>
                        <div className="relative">
                          <span className="absolute left-4 top-1/2 -translate-y-1/2 text-neutral-500 font-mono">$</span>
                          <input type="number" name="presupuestoOficial" value={formData.presupuestoOficial} onChange={handleChange} className={cn(inputClasses, "pl-8")} placeholder="0" />
                        </div>
                      </div>

                      <div>
                        <label className={labelClasses}>Estrategia de Adjudicación (Foco)</label>
                        <select name="estrategiaFoco" value={formData.estrategiaFoco} onChange={handleChange} className={inputClasses} required>
                          <option value="precio">Oferta Económica Agresiva (Precio)</option>
                          <option value="plazo">Optimización de Plazo de Ejecución</option>
                          <option value="calidad">Puntaje Técnico / Experiencia</option>
                        </select>
                      </div>
                    </>
                  )}
                  
                  {!isLicitacion && (
                    <div className="md:col-span-2">
                      <label className={labelClasses}>Presupuesto Total Estimado</label>
                      <div className="relative">
                        <span className="absolute left-4 top-1/2 -translate-y-1/2 text-neutral-500 font-mono">$</span>
                        <input type="number" name="presupuestoTotal" value={formData.presupuestoTotal || ""} onChange={handleChange} className={cn(inputClasses, "pl-8")} placeholder="0" />
                      </div>
                    </div>
                  )}
                  
                  <div>
                    <label className={labelClasses}>Región de Ejecución</label>
                    <input type="text" name="region" value={formData.region} onChange={handleChange} className={inputClasses} required placeholder="Ej: Metropolitana" />
                  </div>
                  
                  <div>
                    <label className={labelClasses}>Comuna</label>
                    <input type="text" name="comuna" value={formData.comuna} onChange={handleChange} className={inputClasses} required placeholder="Ej: Santiago" />
                  </div>
                </div>
              </div>
            </motion.div>

            {/* ── COLUMNA DERECHA: AUTOMATIZACIONES Y ARMAS ── */}
            <motion.div 
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ delay: 0.2 }}
              className="lg:col-span-5 space-y-4"
            >
              <h3 className="text-[10px] uppercase tracking-widest font-bold text-neutral-400 mb-4 ml-2">Aceleradores del ERP (Activar)</h3>
              
              {/* Toggle 1: IA Legal (Solo para licitaciones) */}
              {isLicitacion && (
                <div 
                  onClick={() => setAiLegal(!aiLegal)}
                  className={cn(
                    "p-6 rounded-3xl border transition-all cursor-pointer flex gap-5 items-start",
                    aiLegal ? "bg-emerald-500/10 border-emerald-500/30" : "bg-[var(--bg-surface)]/5 border-white/10 opacity-60 hover:opacity-100"
                  )}
                >
                  <div className={cn("mt-1 w-10 h-10 rounded-full flex items-center justify-center shrink-0 border", aiLegal ? "bg-emerald-500/20 border-emerald-500/50 text-emerald-400" : "bg-[var(--bg-surface)]/10 border-white/20 text-white")}>
                    <Bot size={18} />
                  </div>
                  <div>
                    <div className="flex items-center gap-3 mb-1">
                      <h4 className={cn("font-bold", aiLegal ? "text-emerald-400" : "text-white")}>Auditor IA de Bases</h4>
                      {aiLegal && <span className="text-[9px] bg-emerald-500/20 text-emerald-400 px-2 py-0.5 rounded-sm font-bold uppercase tracking-wider">Activo</span>}
                    </div>
                    <p className="text-xs text-neutral-400 leading-relaxed font-medium">Extrae multas, retenciones y requisitos excluyentes de los PDFs de Mercado Público automáticamente.</p>
                  </div>
                </div>
              )}

              {/* Toggle 2: APU */}
              <div 
                onClick={() => setAutoApu(!autoApu)}
                className={cn(
                  "p-6 rounded-3xl border transition-all cursor-pointer flex gap-5 items-start",
                  autoApu ? "bg-blue-500/10 border-blue-500/30" : "bg-[var(--bg-surface)]/5 border-white/10 opacity-60 hover:opacity-100"
                )}
              >
                <div className={cn("mt-1 w-10 h-10 rounded-full flex items-center justify-center shrink-0 border", autoApu ? "bg-blue-500/20 border-blue-500/50 text-blue-400" : "bg-[var(--bg-surface)]/10 border-white/20 text-white")}>
                  <Calculator size={18} />
                </div>
                <div>
                  <div className="flex items-center gap-3 mb-1">
                    <h4 className={cn("font-bold", autoApu ? "text-blue-400" : "text-white")}>Cubicación & APU</h4>
                    {autoApu && <span className="text-[9px] bg-blue-500/20 text-blue-400 px-2 py-0.5 rounded-sm font-bold uppercase tracking-wider">Activo</span>}
                  </div>
                  <p className="text-xs text-neutral-400 leading-relaxed font-medium">Enlaza tu presupuesto a la base de precios 2026 para reventar el precio sin destruir tu margen operativo.</p>
                </div>
              </div>

              {/* Toggle 3: Ingeniería */}
              <div 
                onClick={() => setAutoEng(!autoEng)}
                className={cn(
                  "p-6 rounded-3xl border transition-all cursor-pointer flex gap-5 items-start",
                  autoEng ? "bg-purple-500/10 border-purple-500/30" : "bg-[var(--bg-surface)]/5 border-white/10 opacity-60 hover:opacity-100"
                )}
              >
                <div className={cn("mt-1 w-10 h-10 rounded-full flex items-center justify-center shrink-0 border", autoEng ? "bg-purple-500/20 border-purple-500/50 text-purple-400" : "bg-[var(--bg-surface)]/10 border-white/20 text-white")}>
                  <Cpu size={18} />
                </div>
                <div>
                  <div className="flex items-center gap-3 mb-1">
                    <h4 className={cn("font-bold", autoEng ? "text-purple-400" : "text-white")}>Ingeniería Automática (DOM)</h4>
                    {autoEng && <span className="text-[9px] bg-purple-500/20 text-purple-400 px-2 py-0.5 rounded-sm font-bold uppercase tracking-wider">Activo</span>}
                  </div>
                  <p className="text-xs text-neutral-400 leading-relaxed font-medium">Inicializa los motores RIC y RIDAA para generar las memorias de cálculo técnicas de tu oferta en 1 click.</p>
                </div>
              </div>

            </motion.div>
          </div>

          {/* ── ACTIONS ── */}
          <motion.div 
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.3 }}
            className="flex justify-end pt-12 border-t border-white/10"
          >
            <button
              type="submit"
              disabled={saving || !formData.nombre}
              className={cn(
                "relative overflow-hidden group flex items-center justify-center gap-3 px-12 py-5 rounded-2xl font-bold uppercase tracking-widest transition-all",
                (saving || !formData.nombre)
                  ? "bg-[var(--bg-surface)]/5 text-neutral-500 cursor-not-allowed border border-white/10"
                  : "bg-[var(--bg-surface)] text-[var(--text-primary)] hover:scale-[1.02] active:scale-[0.98] shadow-[0_0_40px_rgba(255,255,255,0.2)]"
              )}
            >
              {!(saving || !formData.nombre) && (
                <div className="absolute inset-0 w-full h-full bg-gradient-to-r from-transparent via-white/50 to-transparent -translate-x-full group-hover:animate-[shimmer_1.5s_infinite]" />
              )}
              {saving ? (
                <>
                  <div className="w-5 h-5 border-2 border-neutral-500 border-t-white rounded-full animate-spin" />
                  INICIALIZANDO SISTEMAS...
                </>
              ) : (
                <>
                  <Rocket size={18} className="text-emerald-500 group-hover:-translate-y-1 transition-transform" />
                  DESPLEGAR ESTRATEGIA DE OFERTA
                </>
              )}
            </button>
          </motion.div>

        </form>
      </div>
    </div>
  );
}
