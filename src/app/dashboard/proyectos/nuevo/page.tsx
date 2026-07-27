"use client";
import { toast } from "sonner";

import React, { useState } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { 
  Building2, 
  ChevronLeft, 
  Bot, 
  Calculator, 
  Cpu,
  Target,
  FileText
} from "lucide-react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { cn } from "@/lib/utils";
import { motion } from "framer-motion";

export default function NuevoProyectoPage() {
  const { user, sesion } = useAuth();
  const router = useRouter();
  const [saving, setSaving] = useState(false);
  const [isLicitacion, setIsLicitacion] = useState(true);

  // Estados visuales de los "Aceleradores" (Opciones Avanzadas)
  const [aiLegal, setAiLegal] = useState(true);
  const [autoApu, setAutoApu] = useState(true);
  const [autoEng, setAutoEng] = useState(false);

  const [formData, setFormData] = useState({
    nombre: "",
    tipo: "edificacion",
    cliente: "",
    mandanteRut: "",
    direccion: "",
    comuna: "",
    region: "",
    modalidadLicitacion: "publica",
    estrategiaFoco: "precio",
    presupuestoOficial: "",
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
    estado: "licitacion",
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
        throw new Error(json?.error ?? "No se pudo crear el proyecto");
      router.push("/dashboard/proyectos");
    } catch (error) {
      console.error("Error creando proyecto", error);
      toast.error("Ocurrió un error en la operación.");
      alert(
        error instanceof Error ? error.message : "Error al crear el proyecto",
      );
      setSaving(false);
    }
  };

  const inputClasses =
    "w-full bg-[var(--bg-base)] border border-[var(--border-default)] rounded-xl px-4 py-2.5 text-[13px] font-medium text-[var(--text-primary)] outline-none focus:border-[var(--accent)] focus:ring-1 focus:ring-[var(--accent)] transition-all placeholder:text-[var(--text-muted)] placeholder:font-normal";
  const labelClasses =
    "block mb-1.5 text-[11px] font-bold text-[var(--text-secondary)] uppercase tracking-wider ml-1";

  return (
    <div className="min-h-screen bg-[var(--bg-base)] text-[var(--text-primary)] font-inter selection:bg-[var(--accent)]/30">
      
      {/* ── TOP NAV ── */}
      <header className="sticky top-0 z-40 bg-[var(--bg-base)]/80 backdrop-blur-md border-b border-[var(--border-default)]">
        <div className="max-w-7xl mx-auto px-6 h-16 flex items-center justify-between">
          <div className="flex items-center gap-4">
            <Link 
              href="/dashboard/proyectos"
              className="w-8 h-8 flex items-center justify-center rounded-full hover:bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors border border-transparent hover:border-[var(--border-default)]"
            >
              <ChevronLeft size={18} strokeWidth={2.5} />
            </Link>
            <div className="h-4 w-px bg-[var(--border-default)]" />
            <h1 className="text-[14px] font-bold tracking-tight text-[var(--text-primary)] flex items-center gap-2">
              <Building2 size={16} className="text-[var(--accent)]" />
              Nuevo Proyecto
            </h1>
          </div>
          
          <div className="flex items-center gap-3 bg-[var(--bg-surface)] border border-[var(--border-default)] px-3 py-1.5 rounded-full">
            <div className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
            <span className="text-[10px] font-bold text-[var(--text-secondary)] uppercase tracking-widest">Sistemas Operativos</span>
          </div>
        </div>
      </header>

      <div className="max-w-5xl mx-auto px-6 py-10">
        
        {/* ── TOGGLE TIPO PROYECTO ── */}
        <div className="flex justify-center mb-12">
          <div className="bg-[var(--bg-surface)] border border-[var(--border-default)] p-1.5 rounded-full inline-flex relative shadow-sm">
            <button
              type="button"
              onClick={() => {
                setIsLicitacion(true);
                setFormData(prev => ({ ...prev, estado: "licitacion" }));
              }}
              className={cn(
                "px-8 py-2.5 rounded-full text-[12px] font-bold uppercase tracking-wider transition-all z-10 flex items-center gap-2",
                isLicitacion 
                  ? "text-white bg-[var(--text-primary)] shadow-md" 
                  : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
              )}
            >
              <Target size={14} /> Licitación Nueva
            </button>
            <button
              type="button"
              onClick={() => {
                setIsLicitacion(false);
                setFormData(prev => ({ ...prev, estado: "ejecucion" }));
              }}
              className={cn(
                "px-8 py-2.5 rounded-full text-[12px] font-bold uppercase tracking-wider transition-all z-10 flex items-center gap-2",
                !isLicitacion 
                  ? "text-white bg-[var(--text-primary)] shadow-md" 
                  : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
              )}
            >
              <Building2 size={14} /> Obra Adjudicada
            </button>
          </div>
        </div>

        {/* ── HEADER ── */}
        <motion.div 
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          className="mb-10 text-center max-w-2xl mx-auto"
        >
          <h2 className="text-2xl font-bold tracking-tight text-[var(--text-primary)] mb-3">
            {isLicitacion ? "Preparación de Oferta Técnica y Económica" : "Registro de Obra Privada"}
          </h2>
          <p className="text-[var(--text-secondary)] text-[14px] leading-relaxed">
            {isLicitacion
              ? "Configura los parámetros base para iniciar la cubicación, el estudio de precios unitarios (APU) y la estructuración del presupuesto normativo."
              : "Registra una obra en ejecución para inicializar el control financiero, la gestión de bodega y el reporte de avance en terreno."}
          </p>
        </motion.div>

        <form onSubmit={handleSubmit} className="space-y-8">
          
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
            
            {/* ── COLUMNA IZQUIERDA: DATOS GENERALES ── */}
            <motion.div 
              initial={{ opacity: 0, x: -10 }}
              animate={{ opacity: 1, x: 0 }}
              className="lg:col-span-8 space-y-6"
            >
              <div className="bg-[var(--bg-base)] border border-[var(--border-default)] rounded-2xl p-6 md:p-8 shadow-sm">
                
                <h3 className="text-[14px] font-bold text-[var(--text-primary)] mb-6 flex items-center gap-2 pb-4 border-b border-[var(--border-default)]">
                  <FileText className="text-[var(--text-secondary)]" size={16} />
                  {isLicitacion ? "Datos de la Licitación" : "Ficha Técnica del Proyecto"}
                </h3>
                
                <div className="grid grid-cols-1 md:grid-cols-2 gap-x-6 gap-y-5">
                  <div className="md:col-span-2">
                    <label className={labelClasses}>Nombre de Obra / Código ID</label>
                    <input type="text" name="nombre" value={formData.nombre} onChange={handleChange} className={inputClasses} required placeholder="Ej: Reposición Liceo Bicentenario / ID: 1234-56-LQ24" />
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
                        <label className={labelClasses}>Presupuesto Oficial (Mínimo)</label>
                        <div className="relative">
                          <span className="absolute left-4 top-1/2 -translate-y-1/2 text-[var(--text-muted)] font-medium">$</span>
                          <input type="number" name="presupuestoOficial" value={formData.presupuestoOficial} onChange={handleChange} className={cn(inputClasses, "pl-8")} placeholder="0" />
                        </div>
                      </div>

                      <div>
                        <label className={labelClasses}>Estrategia (Foco principal)</label>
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
                      <label className={labelClasses}>Presupuesto Total Adjudicado</label>
                      <div className="relative">
                        <span className="absolute left-4 top-1/2 -translate-y-1/2 text-[var(--text-muted)] font-medium">$</span>
                        <input type="number" name="presupuestoTotal" value={formData.presupuestoTotal || ""} onChange={handleChange} className={cn(inputClasses, "pl-8")} placeholder="0" />
                      </div>
                    </div>
                  )}
                  
                  <div>
                    <label className={labelClasses}>Región</label>
                    <input type="text" name="region" value={formData.region} onChange={handleChange} className={inputClasses} required placeholder="Ej: Metropolitana" />
                  </div>
                  
                  <div>
                    <label className={labelClasses}>Comuna</label>
                    <input type="text" name="comuna" value={formData.comuna} onChange={handleChange} className={inputClasses} required placeholder="Ej: Santiago" />
                  </div>
                </div>
              </div>
            </motion.div>

            {/* ── COLUMNA DERECHA: AJUSTES Y HERRAMIENTAS ── */}
            <motion.div 
              initial={{ opacity: 0, x: 10 }}
              animate={{ opacity: 1, x: 0 }}
              className="lg:col-span-4 space-y-4"
            >
              <div className="bg-[var(--bg-surface)] border border-[var(--border-default)] rounded-2xl p-6 shadow-sm">
                <h3 className="text-[11px] font-bold text-[var(--text-secondary)] uppercase tracking-wider mb-5">
                  Herramientas y Automatización
                </h3>
                
                <div className="space-y-3">
                  {/* Option 1: IA Legal */}
                  {isLicitacion && (
                    <label className={cn(
                      "flex items-start gap-4 p-4 rounded-xl border transition-all cursor-pointer group select-none",
                      aiLegal 
                        ? "bg-[var(--bg-base)] border-[var(--border-default)] shadow-[0_2px_10px_rgba(0,0,0,0.02)] dark:shadow-none" 
                        : "border-transparent hover:bg-[var(--bg-base)]/50"
                    )}>
                      <div className="pt-0.5">
                        <input type="checkbox" className="sr-only" checked={aiLegal} onChange={() => setAiLegal(!aiLegal)} />
                        <div className={cn(
                          "w-4 h-4 rounded-[4px] border flex items-center justify-center transition-all",
                          aiLegal ? "bg-[var(--text-primary)] border-[var(--text-primary)]" : "border-[var(--border-default)] group-hover:border-[var(--text-secondary)]"
                        )}>
                          {aiLegal && <div className="w-1.5 h-1.5 bg-[var(--bg-base)] rounded-[1px]" />}
                        </div>
                      </div>
                      <div className="flex-1">
                        <div className="flex items-center gap-2 mb-0.5">
                          <Bot size={14} className={aiLegal ? "text-[var(--text-primary)]" : "text-[var(--text-muted)]"} />
                          <h4 className={cn("text-[13px] font-bold", aiLegal ? "text-[var(--text-primary)]" : "text-[var(--text-secondary)]")}>Auditor IA de Bases</h4>
                        </div>
                        <p className="text-[11.5px] text-[var(--text-secondary)] leading-relaxed">Extrae multas y retenciones desde PDFs.</p>
                      </div>
                    </label>
                  )}

                  {/* Option 2: APU */}
                  <label className={cn(
                    "flex items-start gap-4 p-4 rounded-xl border transition-all cursor-pointer group select-none",
                    autoApu 
                      ? "bg-[var(--bg-base)] border-[var(--border-default)] shadow-[0_2px_10px_rgba(0,0,0,0.02)] dark:shadow-none" 
                      : "border-transparent hover:bg-[var(--bg-base)]/50"
                  )}>
                    <div className="pt-0.5">
                      <input type="checkbox" className="sr-only" checked={autoApu} onChange={() => setAutoApu(!autoApu)} />
                      <div className={cn(
                        "w-4 h-4 rounded-[4px] border flex items-center justify-center transition-all",
                        autoApu ? "bg-[var(--text-primary)] border-[var(--text-primary)]" : "border-[var(--border-default)] group-hover:border-[var(--text-secondary)]"
                      )}>
                        {autoApu && <div className="w-1.5 h-1.5 bg-[var(--bg-base)] rounded-[1px]" />}
                      </div>
                    </div>
                    <div className="flex-1">
                      <div className="flex items-center gap-2 mb-0.5">
                        <Calculator size={14} className={autoApu ? "text-[var(--text-primary)]" : "text-[var(--text-muted)]"} />
                        <h4 className={cn("text-[13px] font-bold", autoApu ? "text-[var(--text-primary)]" : "text-[var(--text-secondary)]")}>Cubicación y APU</h4>
                      </div>
                      <p className="text-[11.5px] text-[var(--text-secondary)] leading-relaxed">Enlaza el presupuesto a la base maestra de precios.</p>
                    </div>
                  </label>

                  {/* Option 3: Ingeniería */}
                  <label className={cn(
                    "flex items-start gap-4 p-4 rounded-xl border transition-all cursor-pointer group select-none",
                    autoEng 
                      ? "bg-[var(--bg-base)] border-[var(--border-default)] shadow-[0_2px_10px_rgba(0,0,0,0.02)] dark:shadow-none" 
                      : "border-transparent hover:bg-[var(--bg-base)]/50"
                  )}>
                    <div className="pt-0.5">
                      <input type="checkbox" className="sr-only" checked={autoEng} onChange={() => setAutoEng(!autoEng)} />
                      <div className={cn(
                        "w-4 h-4 rounded-[4px] border flex items-center justify-center transition-all",
                        autoEng ? "bg-[var(--text-primary)] border-[var(--text-primary)]" : "border-[var(--border-default)] group-hover:border-[var(--text-secondary)]"
                      )}>
                        {autoEng && <div className="w-1.5 h-1.5 bg-[var(--bg-base)] rounded-[1px]" />}
                      </div>
                    </div>
                    <div className="flex-1">
                      <div className="flex items-center gap-2 mb-0.5">
                        <Cpu size={14} className={autoEng ? "text-[var(--text-primary)]" : "text-[var(--text-muted)]"} />
                        <h4 className={cn("text-[13px] font-bold", autoEng ? "text-[var(--text-primary)]" : "text-[var(--text-secondary)]")}>Generador DOM</h4>
                      </div>
                      <p className="text-[11.5px] text-[var(--text-secondary)] leading-relaxed">Inicializa motores para memorias RIC/RIDAA.</p>
                    </div>
                  </label>
                </div>

                <div className="mt-8 pt-6 border-t border-[var(--border-default)]">
                  <button
                    type="submit"
                    disabled={saving || !formData.nombre}
                    className={cn(
                      "w-full h-[46px] rounded-xl text-[12px] font-bold uppercase tracking-widest transition-all flex items-center justify-center gap-2",
                      (saving || !formData.nombre)
                        ? "bg-[var(--border-default)] text-[var(--text-muted)] cursor-not-allowed"
                        : "bg-[var(--text-primary)] text-[var(--bg-base)] hover:brightness-110 active:scale-[0.98] shadow-md"
                    )}
                  >
                    {saving ? (
                      <>
                        <div className="w-4 h-4 border-2 border-[var(--bg-base)]/30 border-t-[var(--bg-base)] rounded-full animate-spin" />
                        CREANDO...
                      </>
                    ) : (
                      <>
                        {isLicitacion ? "INICIAR LICITACIÓN" : "CREAR PROYECTO"}
                      </>
                    )}
                  </button>
                </div>
              </div>
            </motion.div>
          </div>
        </form>
      </div>
    </div>
  );
}
