"use client";
import { toast } from "sonner";
import React, { useState } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { 
  Building2, 
  ChevronLeft, 
  Bot, 
  Calculator, 
  Target,
  FileText,
  DollarSign,
  Calendar,
  MapPin,
  Briefcase
} from "lucide-react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { cn } from "@/lib/utils";
import { motion, AnimatePresence } from "framer-motion";
import { createProyectoAction } from "@/lib/actions/proyectos";
import { Proyecto } from "@/lib/domain/proyectos/models";

export default function NuevoProyectoPage() {
  const { user, sesion } = useAuth();
  const router = useRouter();
  const [saving, setSaving] = useState(false);
  const [isLicitacion, setIsLicitacion] = useState(true);

  // Estados visuales de los "Aceleradores" (Opciones Avanzadas)
  const [aiLegal, setAiLegal] = useState(true);
  const [autoApu, setAutoApu] = useState(true);

  const [formData, setFormData] = useState({
    nombre: "",
    codigo: "",
    cliente: "",
    tipoProyecto: "EDIFICACION",
    direccion: "",
    comuna: "",
    region: "",
    modalidadContrato: "SUMA_ALZADA",
    moneda: "CLP" as "UF" | "CLP",
    presupuestoTotal: "",
    presupuestoMeta: "",
    fechaEntregaTerreno: "",
    plazoDias: "120",
    // Sin formulario de "edición de proyecto" propio en el sistema (solo
    // existe este de creación). rutObra/codigoActividadSII quedan
    // editables acá; se pueden dejar en blanco y completar después.
    rutObra: "",
    codigoActividadSII: "",
  });

  const handleChange = (
    e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>,
  ) => {
    const { name, value } = e.target;
    setFormData((prev) => ({
      ...prev,
      [name]: value,
    }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !sesion?.organizationId) return;
    setSaving(true);
    
    try {
      const dataToSave: Omit<Proyecto, "id" | "organizationId" | "creadoEn" | "actualizadoEn"> = {
        nombre: formData.nombre,
        codigo: formData.codigo || `PRJ-${Math.floor(Math.random() * 10000)}`,
        estado: isLicitacion ? "EN_ESTUDIO" : "ACTIVO",
        tipoContrato: formData.modalidadContrato as any,
        tipoProyecto: formData.tipoProyecto as any,
        mandante: formData.cliente,
        ubicacion: {
          region: formData.region,
          comuna: formData.comuna,
          direccion: formData.direccion || "No especificada"
        },
        plazoDias: Number(formData.plazoDias) || 0,
        fechaEntregaTerreno: formData.fechaEntregaTerreno || undefined,
        moneda: formData.moneda,
        presupuestoVenta: Number(formData.presupuestoTotal) || 0,
        presupuestoMeta: formData.presupuestoMeta ? Number(formData.presupuestoMeta) : undefined,
        costoDirectoEstimado: formData.presupuestoMeta ? Number(formData.presupuestoMeta) : (Number(formData.presupuestoTotal) || 0) * 0.7,
        rutObra: formData.rutObra.trim() || undefined,
        codigoActividadSII: formData.codigoActividadSII.trim() || undefined,
      };
      
      const response = await createProyectoAction(dataToSave);
      
      if (!response.success) {
        throw new Error(response.error);
      }
      
      toast.success("Línea Base creada con éxito", {
        description: "El proyecto ha sido registrado en el ERP."
      });
      router.push("/dashboard/proyectos");
    } catch (error) {
      console.error("Error creando proyecto", error);
      toast.error(
        error instanceof Error ? error.message : "Error al crear el proyecto",
      );
    } finally {
      setSaving(false);
    }
  };

  const inputClasses =
    "w-full bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-xl px-4 py-2.5 text-[13px] font-medium text-zinc-900 dark:text-white outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500 transition-all placeholder:text-zinc-400 placeholder:font-normal shadow-sm";
  const labelClasses =
    "block mb-1.5 text-[11px] font-bold text-zinc-500 uppercase tracking-wider ml-1";

  return (
    <div className="min-h-screen bg-zinc-50 dark:bg-[#050505] text-zinc-900 dark:text-white font-inter selection:bg-blue-500/30 relative overflow-hidden">
      
      {/* ── Ethereal Glow ── */}
      <div className="absolute top-[-10%] left-1/2 -translate-x-1/2 w-[800px] h-[600px] rounded-full bg-blue-500/10 dark:bg-blue-500/5 blur-[120px] pointer-events-none" />

      {/* ── TOP NAV ── */}
      <header className="sticky top-0 z-40 bg-zinc-50/80 dark:bg-[#050505]/80 backdrop-blur-xl border-b border-zinc-200 dark:border-zinc-800">
        <div className="max-w-7xl mx-auto px-6 h-16 flex items-center justify-between">
          <div className="flex items-center gap-4">
            <Link 
              href="/dashboard/proyectos"
              className="w-8 h-8 flex items-center justify-center rounded-full hover:bg-zinc-200 dark:hover:bg-zinc-800 text-zinc-500 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-white transition-colors"
            >
              <ChevronLeft size={18} strokeWidth={2.5} />
            </Link>
            <div className="h-4 w-px bg-zinc-200 dark:bg-zinc-800" />
            <h1 className="text-[14px] font-bold tracking-tight flex items-center gap-2">
              <Building2 size={16} className="text-blue-500" />
              Nuevo Proyecto
            </h1>
          </div>
          
          <div className="flex items-center gap-3 bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 px-3 py-1.5 rounded-full shadow-sm">
            <div className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
            <span className="text-[10px] font-bold text-zinc-500 uppercase tracking-widest">Conectado a ERP</span>
          </div>
        </div>
      </header>

      <div className="max-w-6xl mx-auto px-6 py-10 relative z-10">
        
        {/* ── TOGGLE TIPO PROYECTO ── */}
        <div className="flex justify-center mb-12">
          <div className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 p-1.5 rounded-full inline-flex relative shadow-sm">
            <button
              type="button"
              onClick={() => setIsLicitacion(true)}
              className={cn(
                "px-8 py-2.5 rounded-full text-[12px] font-bold uppercase tracking-wider transition-all z-10 flex items-center gap-2",
                isLicitacion 
                  ? "text-white bg-zinc-900 dark:bg-white dark:text-zinc-900 shadow-md" 
                  : "text-zinc-500 hover:text-zinc-900 dark:hover:text-white"
              )}
            >
              <Target size={14} /> Licitación (Estudio)
            </button>
            <button
              type="button"
              onClick={() => setIsLicitacion(false)}
              className={cn(
                "px-8 py-2.5 rounded-full text-[12px] font-bold uppercase tracking-wider transition-all z-10 flex items-center gap-2",
                !isLicitacion 
                  ? "text-white bg-zinc-900 dark:bg-white dark:text-zinc-900 shadow-md" 
                  : "text-zinc-500 hover:text-zinc-900 dark:hover:text-white"
              )}
            >
              <Building2 size={14} /> Obra Adjudicada
            </button>
          </div>
        </div>

        <motion.div 
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          className="mb-10 text-center max-w-2xl mx-auto"
        >
          <h2 className="text-2xl font-bold tracking-tight mb-3">
            {isLicitacion ? "Preparación de Licitación" : "Registro de Línea Base de Obra"}
          </h2>
          <p className="text-zinc-500 dark:text-zinc-400 text-[14px] leading-relaxed">
            {isLicitacion
              ? "Configura los parámetros base para iniciar la cubicación y el estudio de precios."
              : "Registra los parámetros duros del contrato para activar el control financiero y logístico."}
          </p>
        </motion.div>

        <form onSubmit={handleSubmit} className="space-y-8">
          
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
            
            {/* ── COLUMNA IZQUIERDA: DATOS GENERALES Y LINEA BASE ── */}
            <motion.div 
              initial={{ opacity: 0, x: -10 }}
              animate={{ opacity: 1, x: 0 }}
              className="lg:col-span-8 space-y-6"
            >
              {/* BLOQUE 1: IDENTIFICACIÓN */}
              <div className="bg-white/60 dark:bg-zinc-900/60 backdrop-blur-xl border border-zinc-200 dark:border-zinc-800 rounded-3xl p-6 md:p-8 shadow-sm">
                <h3 className="text-[14px] font-bold mb-6 flex items-center gap-2 pb-4 border-b border-zinc-200 dark:border-zinc-800">
                  <FileText className="text-zinc-400" size={16} />
                  Identificación del Proyecto
                </h3>
                
                <div className="grid grid-cols-1 md:grid-cols-2 gap-x-6 gap-y-5">
                  <div className="md:col-span-2">
                    <label className={labelClasses}>Nombre de Obra</label>
                    <input type="text" name="nombre" value={formData.nombre} onChange={handleChange} className={inputClasses} required placeholder="Ej: Reposición Liceo Bicentenario" />
                  </div>
                  
                  <div>
                    <label className={labelClasses}>ID Mercado Público / Cód. Interno</label>
                    <input type="text" name="codigo" value={formData.codigo} onChange={handleChange} className={inputClasses} placeholder="Ej: 1234-56-LR24" />
                  </div>

                  <div>
                    <label className={labelClasses}>Mandante (Cliente)</label>
                    <input type="text" name="cliente" value={formData.cliente} onChange={handleChange} className={inputClasses} required placeholder="Ej: Dirección de Arquitectura MOP" />
                  </div>

                  <div>
                    <label className={labelClasses}>Tipo de Obra</label>
                    <select name="tipoProyecto" value={formData.tipoProyecto} onChange={handleChange} className={inputClasses} required>
                      <option value="EDIFICACION">Edificación</option>
                      <option value="VIAL">Vial / Infraestructura</option>
                      <option value="MINERIA">Minería</option>
                      <option value="INDUSTRIAL">Industrial</option>
                      <option value="HIDRAULICA">Hidráulica</option>
                      <option value="OTRO">Otro</option>
                    </select>
                  </div>

                  <div>
                    <label className={labelClasses}>Modalidad de Contrato</label>
                    <select name="modalidadContrato" value={formData.modalidadContrato} onChange={handleChange} className={inputClasses} required>
                      <option value="SUMA_ALZADA">Suma Alzada</option>
                      <option value="SERIE_PRECIOS_UNITARIOS">Serie de Precios Unitarios</option>
                      <option value="ADMINISTRACION_DELEGADA">Administración Delegada</option>
                    </select>
                  </div>
                </div>
              </div>

              {/* BLOQUE 2: LÍNEA BASE (DINERO Y TIEMPO) */}
              <div className="bg-white/60 dark:bg-zinc-900/60 backdrop-blur-xl border border-zinc-200 dark:border-zinc-800 rounded-3xl p-6 md:p-8 shadow-sm relative overflow-hidden">
                {!isLicitacion && <div className="absolute top-0 right-0 w-64 h-64 bg-red-500/5 rounded-full blur-[60px] pointer-events-none" />}
                
                <h3 className="text-[14px] font-bold mb-6 flex items-center gap-2 pb-4 border-b border-zinc-200 dark:border-zinc-800">
                  <DollarSign className="text-zinc-400" size={16} />
                  Línea Base (Presupuesto y Plazo)
                </h3>
                
                <div className="grid grid-cols-1 md:grid-cols-2 gap-x-6 gap-y-5">
                  <div className="md:col-span-2 flex gap-4">
                    <div className="w-1/3">
                      <label className={labelClasses}>Moneda</label>
                      <select name="moneda" value={formData.moneda} onChange={handleChange} className={inputClasses}>
                        <option value="CLP">Pesos (CLP)</option>
                        <option value="UF">Unidad de Fomento (UF)</option>
                      </select>
                    </div>
                    <div className="w-2/3">
                      <label className={labelClasses}>Presupuesto Oficial (Venta)</label>
                      <div className="relative">
                        <span className="absolute left-4 top-1/2 -translate-y-1/2 text-zinc-400 font-medium">{formData.moneda === "UF" ? "UF" : "$"}</span>
                        <input type="number" name="presupuestoTotal" value={formData.presupuestoTotal} onChange={handleChange} className={cn(inputClasses, "pl-10 font-mono")} required placeholder="0" />
                      </div>
                    </div>
                  </div>

                  {!isLicitacion && (
                    <motion.div initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: "auto" }} className="md:col-span-2 bg-red-50/50 dark:bg-red-500/10 border border-red-100 dark:border-red-500/20 rounded-xl p-4 mb-2">
                      <label className={cn(labelClasses, "text-red-600 dark:text-red-400")}>Presupuesto Meta (Costo Directo Máximo)</label>
                      <div className="relative">
                        <span className="absolute left-4 top-1/2 -translate-y-1/2 text-red-500 font-medium">{formData.moneda === "UF" ? "UF" : "$"}</span>
                        <input type="number" name="presupuestoMeta" value={formData.presupuestoMeta} onChange={handleChange} className={cn(inputClasses, "pl-10 font-mono border-red-200 dark:border-red-500/30 focus:border-red-500 focus:ring-red-500")} placeholder="Monto máximo a gastar" required={!isLicitacion} />
                      </div>
                      <p className="text-[11px] text-red-600 dark:text-red-400 mt-2 font-medium">Este valor configurará las alarmas de sobrecosto en el control financiero.</p>
                    </motion.div>
                  )}

                  <div>
                    <label className={labelClasses}>Plazo de Ejecución (Días)</label>
                    <div className="relative">
                      <input type="number" name="plazoDias" value={formData.plazoDias} onChange={handleChange} className={cn(inputClasses, "pl-10 font-mono")} required placeholder="Ej: 360" />
                      <Calendar className="absolute left-4 top-1/2 -translate-y-1/2 text-zinc-400" size={14} />
                    </div>
                  </div>

                  {!isLicitacion && (
                    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
                      <label className={labelClasses}>Fecha Inicio (Entrega de Terreno)</label>
                      <input type="date" name="fechaEntregaTerreno" value={formData.fechaEntregaTerreno} onChange={handleChange} className={inputClasses} required={!isLicitacion} />
                    </motion.div>
                  )}
                </div>
              </div>

              {/* BLOQUE 3: UBICACIÓN */}
              <div className="bg-white/60 dark:bg-zinc-900/60 backdrop-blur-xl border border-zinc-200 dark:border-zinc-800 rounded-3xl p-6 md:p-8 shadow-sm">
                <h3 className="text-[14px] font-bold mb-6 flex items-center gap-2 pb-4 border-b border-zinc-200 dark:border-zinc-800">
                  <MapPin className="text-zinc-400" size={16} />
                  Ubicación y Logística
                </h3>
                
                <div className="grid grid-cols-1 md:grid-cols-2 gap-x-6 gap-y-5">
                  <div className="md:col-span-2">
                    <label className={labelClasses}>Dirección de Obra (Exacta)</label>
                    <input type="text" name="direccion" value={formData.direccion} onChange={handleChange} className={inputClasses} required placeholder="Calle, Número, Referencia" />
                  </div>
                  <div>
                    <label className={labelClasses}>Región</label>
                    <input type="text" name="region" value={formData.region} onChange={handleChange} className={inputClasses} required placeholder="Ej: Metropolitana" />
                  </div>
                  <div>
                    <label className={labelClasses}>Comuna</label>
                    <input type="text" name="comuna" value={formData.comuna} onChange={handleChange} className={inputClasses} required placeholder="Ej: Santiago" />
                  </div>
                  <div>
                    <label className={labelClasses}>RUT de Obra (opcional)</label>
                    <input type="text" name="rutObra" value={formData.rutObra} onChange={handleChange} className={inputClasses} placeholder="Solo si la obra tiene RUT propio ante la DT" />
                  </div>
                  <div>
                    <label className={labelClasses}>Cód. Actividad Económica SII (opcional)</label>
                    <input type="text" name="codigoActividadSII" value={formData.codigoActividadSII} onChange={handleChange} className={inputClasses} placeholder="Para Previred — si no se informa, usa el de la empresa" />
                  </div>
                </div>
              </div>

            </motion.div>

            {/* ── COLUMNA DERECHA: AJUSTES Y HERRAMIENTAS ── */}
            <motion.div 
              initial={{ opacity: 0, x: 10 }}
              animate={{ opacity: 1, x: 0 }}
              className="lg:col-span-4 space-y-4 sticky top-24"
            >
              <div className="bg-white/60 dark:bg-zinc-900/60 backdrop-blur-xl border border-zinc-200 dark:border-zinc-800 rounded-3xl p-6 shadow-sm">
                <h3 className="text-[11px] font-bold text-zinc-500 uppercase tracking-wider mb-5">
                  Módulos de Apoyo Activos
                </h3>
                
                <div className="space-y-3">
                  {/* Option 1: IA Legal */}
                  <AnimatePresence>
                    {isLicitacion && (
                      <motion.label 
                        initial={{ opacity: 0, height: 0 }}
                        animate={{ opacity: 1, height: "auto" }}
                        exit={{ opacity: 0, height: 0 }}
                        className={cn(
                        "flex items-start gap-4 p-4 rounded-xl border transition-all cursor-pointer group select-none",
                        aiLegal 
                          ? "bg-white dark:bg-zinc-800/50 border-blue-200 dark:border-blue-500/30 shadow-sm" 
                          : "border-transparent hover:bg-zinc-100 dark:hover:bg-zinc-800/50"
                      )}>
                        <div className="pt-0.5">
                          <input type="checkbox" className="sr-only" checked={aiLegal} onChange={() => setAiLegal(!aiLegal)} />
                          <div className={cn(
                            "w-4 h-4 rounded-[4px] border flex items-center justify-center transition-all",
                            aiLegal ? "bg-blue-500 border-blue-500" : "border-zinc-300 dark:border-zinc-700 group-hover:border-zinc-500"
                          )}>
                            {aiLegal && <div className="w-1.5 h-1.5 bg-white rounded-[1px]" />}
                          </div>
                        </div>
                        <div className="flex-1">
                          <div className="flex items-center gap-2 mb-0.5">
                            <Bot size={14} className={aiLegal ? "text-blue-500" : "text-zinc-400"} />
                            <h4 className={cn("text-[13px] font-bold", aiLegal ? "text-zinc-900 dark:text-white" : "text-zinc-500")}>Auditor IA de Bases</h4>
                          </div>
                          <p className="text-[11px] text-zinc-500 leading-relaxed">Extrae multas y retenciones desde PDFs.</p>
                        </div>
                      </motion.label>
                    )}
                  </AnimatePresence>

                  {/* Option 2: APU */}
                  <label className={cn(
                    "flex items-start gap-4 p-4 rounded-xl border transition-all cursor-pointer group select-none",
                    autoApu 
                      ? "bg-white dark:bg-zinc-800/50 border-blue-200 dark:border-blue-500/30 shadow-sm" 
                      : "border-transparent hover:bg-zinc-100 dark:hover:bg-zinc-800/50"
                  )}>
                    <div className="pt-0.5">
                      <input type="checkbox" className="sr-only" checked={autoApu} onChange={() => setAutoApu(!autoApu)} />
                      <div className={cn(
                        "w-4 h-4 rounded-[4px] border flex items-center justify-center transition-all",
                        autoApu ? "bg-blue-500 border-blue-500" : "border-zinc-300 dark:border-zinc-700 group-hover:border-zinc-500"
                      )}>
                        {autoApu && <div className="w-1.5 h-1.5 bg-white rounded-[1px]" />}
                      </div>
                    </div>
                    <div className="flex-1">
                      <div className="flex items-center gap-2 mb-0.5">
                        <Calculator size={14} className={autoApu ? "text-blue-500" : "text-zinc-400"} />
                        <h4 className={cn("text-[13px] font-bold", autoApu ? "text-zinc-900 dark:text-white" : "text-zinc-500")}>Motor APU Central</h4>
                      </div>
                      <p className="text-[11px] text-zinc-500 leading-relaxed">Enlaza el presupuesto a la base maestra de precios.</p>
                    </div>
                  </label>
                  
                  {/* Option 3: Administrador */}
                  {!isLicitacion && (
                    <div className="p-4 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-[#0A0A0A]">
                      <div className="flex items-center gap-2 mb-2">
                        <Briefcase size={14} className="text-zinc-400" />
                        <h4 className="text-[12px] font-bold text-zinc-500 uppercase tracking-widest">Responsable</h4>
                      </div>
                      <div className="flex items-center gap-3">
                        <div className="w-8 h-8 rounded-full bg-blue-500/10 flex items-center justify-center text-blue-600 font-bold text-xs border border-blue-500/20">
                          {user?.email?.charAt(0).toUpperCase() || "A"}
                        </div>
                        <div className="text-[13px] font-medium text-zinc-900 dark:text-white truncate">
                          {user?.email || "Administrador"}
                        </div>
                      </div>
                    </div>
                  )}
                </div>

                <div className="mt-8 pt-6 border-t border-zinc-200 dark:border-zinc-800">
                  <button
                    type="submit"
                    disabled={saving || !formData.nombre}
                    className={cn(
                      "w-full h-[46px] rounded-xl text-[12px] font-bold uppercase tracking-widest transition-all flex items-center justify-center gap-2 shadow-md",
                      (saving || !formData.nombre)
                        ? "bg-zinc-200 dark:bg-zinc-800 text-zinc-400 cursor-not-allowed"
                        : "bg-blue-600 hover:bg-blue-700 text-white hover:scale-[1.02] active:scale-[0.98] shadow-blue-500/20 hover:shadow-blue-500/40"
                    )}
                  >
                    {saving ? (
                      <>
                        <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                        GUARDANDO...
                      </>
                    ) : (
                      <>
                        {isLicitacion ? "INICIAR ESTUDIO" : "CREAR LÍNEA BASE"}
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
