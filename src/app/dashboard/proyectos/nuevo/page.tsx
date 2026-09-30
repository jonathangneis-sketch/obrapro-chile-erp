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
import { ProyectoRepository } from "@/lib/repositories/ProyectoRepository";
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
      
      // El repositorio usa el SDK cliente (necesita la sesión del navegador);
      // por eso se llama desde aquí y no desde una Server Action.
      await ProyectoRepository.create(dataToSave);
      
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
    "w-full bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-xl px-4 py-2.5 text-[13px] font-medium text-[var(--text-primary)] outline-none focus:border-[var(--status-info)] focus:ring-1 focus:ring-[var(--status-info)] transition-all placeholder:text-[var(--text-muted)] placeholder:font-normal shadow-sm";
  const labelClasses =
    "block mb-1.5 text-[11px] font-bold text-[var(--text-muted)] uppercase tracking-wider ml-1";

  return (
    <div className="min-h-screen bg-[var(--bg-base)] text-[var(--text-primary)] font-inter selection:bg-[color-mix(in_srgb,var(--status-info)_30%,transparent)] relative overflow-hidden">
      
      {/* ── Ethereal Glow ── */}
      <div className="absolute top-[-10%] left-1/2 -translate-x-1/2 w-[800px] h-[600px] rounded-full bg-[color-mix(in_srgb,var(--status-info)_10%,transparent)] blur-[120px] pointer-events-none" />

      {/* ── TOP NAV ── */}
      <header className="sticky top-0 z-40 bg-[color-mix(in_srgb,var(--bg-elevated)_80%,transparent)] backdrop-blur-xl border-b border-[var(--border-subtle)]">
        <div className="max-w-7xl mx-auto px-6 h-16 flex items-center justify-between">
          <div className="flex items-center gap-4">
            <Link 
              href="/dashboard/proyectos"
              className="w-8 h-8 flex items-center justify-center rounded-full hover:bg-[var(--border-subtle)] text-[var(--text-muted)] hover:text-[var(--text-primary)] transition-colors"
            >
              <ChevronLeft size={18} strokeWidth={2.5} />
            </Link>
            <div className="h-4 w-px bg-[var(--border-subtle)]" />
            <h1 className="text-[14px] font-bold tracking-tight flex items-center gap-2">
              <Building2 size={16} className="text-[var(--status-info)]" />
              Nuevo Proyecto
            </h1>
          </div>
          
          <div className="flex items-center gap-3 bg-[var(--bg-surface)] border border-[var(--border-subtle)] px-3 py-1.5 rounded-full shadow-sm">
            <div className="w-2 h-2 rounded-full bg-[var(--status-success)] animate-pulse" />
            <span className="text-[10px] font-bold text-[var(--text-muted)] uppercase tracking-widest">Conectado a ERP</span>
          </div>
        </div>
      </header>

      <div className="max-w-6xl mx-auto px-6 py-10 relative z-10">
        
        {/* ── TOGGLE TIPO PROYECTO ── */}
        <div className="flex justify-center mb-12">
          <div className="bg-[var(--bg-surface)] border border-[var(--border-subtle)] p-1.5 rounded-full inline-flex relative shadow-sm">
            <button
              type="button"
              onClick={() => setIsLicitacion(true)}
              className={cn(
                "px-8 py-2.5 rounded-full text-[12px] font-bold uppercase tracking-wider transition-all z-10 flex items-center gap-2",
                isLicitacion 
                  ? "text-[var(--bg-surface)] bg-[var(--text-primary)] shadow-md" 
                  : "text-[var(--text-muted)] hover:text-[var(--text-primary)]"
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
                  ? "text-[var(--bg-surface)] bg-[var(--text-primary)] shadow-md" 
                  : "text-[var(--text-muted)] hover:text-[var(--text-primary)]"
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
          <p className="text-[var(--text-muted)] text-[14px] leading-relaxed">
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
              <div className="bg-[color-mix(in_srgb,var(--bg-surface)_60%,transparent)] backdrop-blur-xl border border-[var(--border-subtle)] rounded-3xl p-6 md:p-8 shadow-sm">
                <h3 className="text-[14px] font-bold mb-6 flex items-center gap-2 pb-4 border-b border-[var(--border-subtle)]">
                  <FileText className="text-[var(--text-muted)]" size={16} />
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
              <div className="bg-[color-mix(in_srgb,var(--bg-surface)_60%,transparent)] backdrop-blur-xl border border-[var(--border-subtle)] rounded-3xl p-6 md:p-8 shadow-sm relative overflow-hidden">
                {!isLicitacion && <div className="absolute top-0 right-0 w-64 h-64 bg-[color-mix(in_srgb,var(--status-error)_5%,transparent)] rounded-full blur-[60px] pointer-events-none" />}
                
                <h3 className="text-[14px] font-bold mb-6 flex items-center gap-2 pb-4 border-b border-[var(--border-subtle)]">
                  <DollarSign className="text-[var(--text-muted)]" size={16} />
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
                        <span className="absolute left-4 top-1/2 -translate-y-1/2 text-[var(--text-muted)] font-medium">{formData.moneda === "UF" ? "UF" : "$"}</span>
                        <input type="number" name="presupuestoTotal" value={formData.presupuestoTotal} onChange={handleChange} className={cn(inputClasses, "pl-10 font-mono")} required placeholder="0" />
                      </div>
                    </div>
                  </div>

                  {!isLicitacion && (
                    <motion.div initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: "auto" }} className="md:col-span-2 bg-[color-mix(in_srgb,var(--status-error)_50%,transparent)] border border-[color-mix(in_srgb,var(--status-error)_30%,transparent)] rounded-xl p-4 mb-2">
                      <label className={cn(labelClasses, "text-[var(--status-error)]")}>Presupuesto Meta (Costo Directo Máximo)</label>
                      <div className="relative">
                        <span className="absolute left-4 top-1/2 -translate-y-1/2 text-[var(--status-error)] font-medium">{formData.moneda === "UF" ? "UF" : "$"}</span>
                        <input type="number" name="presupuestoMeta" value={formData.presupuestoMeta} onChange={handleChange} className={cn(inputClasses, "pl-10 font-mono border-[color-mix(in_srgb,var(--status-error)_30%,transparent)] focus:border-[var(--status-error)] focus:ring-[var(--status-error)]")} placeholder="Monto máximo a gastar" required={!isLicitacion} />
                      </div>
                      <p className="text-[11px] text-[var(--status-error)] mt-2 font-medium">Este valor configurará las alarmas de sobrecosto en el control financiero.</p>
                    </motion.div>
                  )}

                  <div>
                    <label className={labelClasses}>Plazo de Ejecución (Días)</label>
                    <div className="relative">
                      <input type="number" name="plazoDias" value={formData.plazoDias} onChange={handleChange} className={cn(inputClasses, "pl-10 font-mono")} required placeholder="Ej: 360" />
                      <Calendar className="absolute left-4 top-1/2 -translate-y-1/2 text-[var(--text-muted)]" size={14} />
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
              <div className="bg-[color-mix(in_srgb,var(--bg-surface)_60%,transparent)] backdrop-blur-xl border border-[var(--border-subtle)] rounded-3xl p-6 md:p-8 shadow-sm">
                <h3 className="text-[14px] font-bold mb-6 flex items-center gap-2 pb-4 border-b border-[var(--border-subtle)]">
                  <MapPin className="text-[var(--text-muted)]" size={16} />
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
              <div className="bg-[color-mix(in_srgb,var(--bg-surface)_60%,transparent)] backdrop-blur-xl border border-[var(--border-subtle)] rounded-3xl p-6 shadow-sm">
                <h3 className="text-[11px] font-bold text-[var(--text-muted)] uppercase tracking-wider mb-5">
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
                          ? "bg-[var(--bg-surface)] border-[color-mix(in_srgb,var(--status-info)_30%,transparent)] shadow-sm" 
                          : "border-transparent hover:bg-[var(--bg-base)]"
                      )}>
                        <div className="pt-0.5">
                          <input type="checkbox" className="sr-only" checked={aiLegal} onChange={() => setAiLegal(!aiLegal)} />
                          <div className={cn(
                            "w-4 h-4 rounded-none border flex items-center justify-center transition-all",
                            aiLegal ? "bg-[var(--status-info)] border-[var(--status-info)]" : "border-[var(--border-default)] group-hover:border-[var(--border-strong)]"
                          )}>
                            {aiLegal && <div className="w-1.5 h-1.5 bg-[var(--bg-surface)] rounded-none" />}
                          </div>
                        </div>
                        <div className="flex-1">
                          <div className="flex items-center gap-2 mb-0.5">
                            <Bot size={14} className={aiLegal ? "text-[var(--status-info)]" : "text-[var(--text-muted)]"} />
                            <h4 className={cn("text-[13px] font-bold", aiLegal ? "text-[var(--text-primary)]" : "text-[var(--text-muted)]")}>Auditor IA de Bases</h4>
                          </div>
                          <p className="text-[11px] text-[var(--text-muted)] leading-relaxed">Extrae multas y retenciones desde PDFs.</p>
                        </div>
                      </motion.label>
                    )}
                  </AnimatePresence>

                  {/* Option 2: APU */}
                  <label className={cn(
                    "flex items-start gap-4 p-4 rounded-xl border transition-all cursor-pointer group select-none",
                    autoApu 
                      ? "bg-[var(--bg-surface)] border-[color-mix(in_srgb,var(--status-info)_30%,transparent)] shadow-sm" 
                      : "border-transparent hover:bg-[var(--bg-base)]"
                  )}>
                    <div className="pt-0.5">
                      <input type="checkbox" className="sr-only" checked={autoApu} onChange={() => setAutoApu(!autoApu)} />
                      <div className={cn(
                        "w-4 h-4 rounded-none border flex items-center justify-center transition-all",
                        autoApu ? "bg-[var(--status-info)] border-[var(--status-info)]" : "border-[var(--border-default)] group-hover:border-[var(--border-strong)]"
                      )}>
                        {autoApu && <div className="w-1.5 h-1.5 bg-[var(--bg-surface)] rounded-none" />}
                      </div>
                    </div>
                    <div className="flex-1">
                      <div className="flex items-center gap-2 mb-0.5">
                        <Calculator size={14} className={autoApu ? "text-[var(--status-info)]" : "text-[var(--text-muted)]"} />
                        <h4 className={cn("text-[13px] font-bold", autoApu ? "text-[var(--text-primary)]" : "text-[var(--text-muted)]")}>Motor APU Central</h4>
                      </div>
                      <p className="text-[11px] text-[var(--text-muted)] leading-relaxed">Enlaza el presupuesto a la base maestra de precios.</p>
                    </div>
                  </label>
                  
                  {/* Option 3: Administrador */}
                  {!isLicitacion && (
                    <div className="p-4 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)]">
                      <div className="flex items-center gap-2 mb-2">
                        <Briefcase size={14} className="text-[var(--text-muted)]" />
                        <h4 className="text-[12px] font-bold text-[var(--text-muted)] uppercase tracking-widest">Responsable</h4>
                      </div>
                      <div className="flex items-center gap-3">
                        <div className="w-8 h-8 rounded-full bg-[color-mix(in_srgb,var(--status-info)_10%,transparent)] flex items-center justify-center text-[var(--status-info)] font-bold text-xs border border-[color-mix(in_srgb,var(--status-info)_20%,transparent)]">
                          {user?.email?.charAt(0).toUpperCase() || "A"}
                        </div>
                        <div className="text-[13px] font-medium text-[var(--text-primary)] truncate">
                          {user?.email || "Administrador"}
                        </div>
                      </div>
                    </div>
                  )}
                </div>

                <div className="mt-8 pt-6 border-t border-[var(--border-subtle)]">
                  <button
                    type="submit"
                    disabled={saving || !formData.nombre}
                    className={cn(
                      "w-full h-[46px] rounded-xl text-[12px] font-bold uppercase tracking-widest transition-all flex items-center justify-center gap-2 shadow-md",
                      (saving || !formData.nombre)
                        ? "bg-[var(--border-subtle)] text-[var(--text-muted)] cursor-not-allowed"
                        : "bg-[var(--primary)] hover:brightness-110 text-[var(--bg-surface)] hover:scale-[1.02] active:scale-[0.98] shadow-[color:color-mix(in_srgb,var(--status-info)_20%,transparent)] hover:shadow-[color:color-mix(in_srgb,var(--status-info)_40%,transparent)]"
                    )}
                  >
                    {saving ? (
                      <>
                        <div className="w-4 h-4 border-2 border-[color-mix(in_srgb,var(--bg-surface)_30%,transparent)] border-t-white rounded-full animate-spin" />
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
