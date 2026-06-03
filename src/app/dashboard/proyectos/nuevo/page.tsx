"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { 
  Save, Database, Cpu, Activity, ChevronLeft, 
  ShieldCheck, Workflow, Zap, AlertCircle
} from "lucide-react";
import Link from "next/link";
import { useAuth } from "@/contexts/AuthContext";
import { ProjectPhase, Project } from "@/types";
import { motion, AnimatePresence } from "framer-motion";
import { EngineeringCard, HUDFrame, TechnicalGlass, StatusBadge, TelemetryCard } from "@/components/kernel/BaseElements";
import { cn } from "@/lib/utils";
import { z } from "zod";

const REGIONES_CHILE = [
  "Arica y Parinacota", "Tarapacá", "Antofagasta", "Atacama", "Coquimbo",
  "Valparaíso", "Metropolitana", "O'Higgins", "Maule", "Ñuble", "Biobío",
  "Araucanía", "Los Ríos", "Los Lagos", "Aysén", "Magallanes"
];

const TIPOS_OBRA = ["Residencial", "Comercial", "Industrial", "Salud", "Educación", "Vial"] as const;
const ESPECIALIDADES = ["Eléctrico", "Sanitario", "Gas", "Estructural", "Térmico"] as const;

// Zod Validation Schema
const projectFormSchema = z.object({
  nombre: z.string().min(5, "El nombre del proyecto debe tener al menos 5 caracteres"),
  mandante: z.string().min(3, "El mandante / propietario es requerido"),
  region: z.string().min(1, "Debe seleccionar una región"),
  direccion: z.string().min(5, "La dirección debe tener al menos 5 caracteres"),
  tipo: z.enum(["Residencial", "Comercial", "Industrial", "Salud", "Educación", "Vial"]),
  superficie: z.number({ message: "La superficie debe ser un número" }).positive("La superficie debe ser mayor a 0"),
  presupuesto: z.number({ message: "El presupuesto debe ser un número" }).positive("El presupuesto debe ser mayor a 0"),
  especialidades: z.array(z.string()).min(1, "Debe seleccionar al menos una especialidad")
});

interface FormState {
  nombre: string;
  mandante: string;
  region: string;
  direccion: string;
  tipo: typeof TIPOS_OBRA[number];
  superficie: string;
  presupuesto: string;
  especialidades: string[];
}

export default function NuevoProyecto() {
  const router = useRouter();
  const { user } = useAuth();
  const [loading, setLoading] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [globalError, setGlobalError] = useState<string | null>(null);

  const [formData, setFormData] = useState<FormState>({
    nombre: "",
    mandante: "",
    region: "Metropolitana",
    direccion: "",
    tipo: "Residencial",
    superficie: "",
    presupuesto: "",
    especialidades: []
  });

  const handleInputChange = (field: keyof FormState, value: string) => {
    setFormData(prev => ({ ...prev, [field]: value }));
    if (errors[field]) {
      setErrors(prev => {
        const next = { ...prev };
        delete next[field];
        return next;
      });
    }
  };

  const toggleEspecialidad = (esp: string) => {
    setFormData(prev => {
      const nextEsp = prev.especialidades.includes(esp)
        ? prev.especialidades.filter(e => e !== esp)
        : [...prev.especialidades, esp];
      
      if (errors.especialidades) {
        setErrors(errs => {
          const next = { ...errs };
          delete next.especialidades;
          return next;
        });
      }
      return { ...prev, especialidades: nextEsp };
    });
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setErrors({});
    setGlobalError(null);

    const parsedData = {
      ...formData,
      superficie: Number(formData.superficie),
      presupuesto: Number(formData.presupuesto)
    };

    const validation = projectFormSchema.safeParse(parsedData);

    if (!validation.success) {
      const fieldErrors: Record<string, string> = {};
      validation.error.issues.forEach((err) => {
        if (err.path[0]) fieldErrors[err.path[0] as string] = err.message;
      });
      setErrors(fieldErrors);
      setLoading(false);
      return;
    }

    try {
      const validatedData = validation.data;
      const mockId = "proj_" + Math.random().toString(36).substring(2, 11);
      
      const savedProjects = JSON.parse(localStorage.getItem("mock_projects") || "[]") as Project[];
      const newProject: Project = {
        id: mockId,
        nombre: validatedData.nombre,
        tipo: validatedData.tipo,
        region: validatedData.region,
        fase: "estudio" as ProjectPhase,
        especialidades: validatedData.especialidades,
        creadoEn: new Date().toISOString(),
        userId: user?.uid || "local_operator",
        presupuesto: validatedData.presupuesto
      };
      
      savedProjects.push(newProject);
      localStorage.setItem("mock_projects", JSON.stringify(savedProjects));

      const initialDetailedData = {
        id: mockId,
        nombre: validatedData.nombre,
        mandante: validatedData.mandante,
        region: validatedData.region,
        direccion: validatedData.direccion,
        tipo: validatedData.tipo,
        superficie: validatedData.superficie,
        presupuestoRaw: validatedData.presupuesto,
        especialidades: validatedData.especialidades,
        fase: "estudio" as const,
        hitos: [
          { id: "h1", nombre: "Inicio de Obra", fecha: new Date().toISOString().split('T')[0], completado: false },
          { id: "h2", nombre: "Hormigones", fecha: "", completado: false },
          { id: "h3", nombre: "Cubierta", fecha: "", completado: false },
          { id: "h4", nombre: "Entrega", fecha: "", completado: false }
        ],
        cuadroCargas: [],
        tableros: [],
        partidasAPU: []
      };

      localStorage.setItem(`project_data_${mockId}`, JSON.stringify(initialDetailedData));

      setTimeout(() => {
        router.push(`/dashboard/proyectos/${mockId}`);
      }, 500);

    } catch (err: unknown) {
      setGlobalError("Error de inicialización de activo. Intente de nuevo.");
      setLoading(false);
    }
  };

  const inputClass = "w-full rounded-2xl px-6 py-4 text-sm font-bold outline-none transition-all shadow-sm";
  const inputStyle = { background: "var(--bg-surface)", border: "1px solid var(--border-subtle)", color: "var(--text-primary)" };

  return (
    <div className="space-y-10 pb-20">
      
      {/* ── HEADER ─────────────────────────────────────────────── */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-6 relative overflow-hidden rounded-3xl border border-indigo-500/20 bg-gradient-to-br from-indigo-500/10 via-transparent to-blue-500/5 p-8">
        <div className="absolute right-0 top-0 w-64 h-64 bg-indigo-500/5 rounded-full blur-3xl pointer-events-none" />
        <div className="flex items-center gap-6 relative z-10">
          <Link href="/dashboard/proyectos" className="p-4 rounded-2xl border transition-all hover:scale-[1.05]" style={{ background: "var(--bg-elevated)", borderColor: "var(--border-default)", color: "var(--text-secondary)" }}>
            <ChevronLeft size={20} />
          </Link>
          <div className="space-y-1">
            <h1 className="text-3xl font-black tracking-tighter" style={{ color: "var(--text-primary)" }}>Inicialización de Activo</h1>
            <p className="text-[10px] font-bold uppercase tracking-[0.2em]" style={{ color: "var(--text-muted)" }}>Registro Global de Proyectos // NODO_INSTITUCIONAL</p>
          </div>
        </div>
        <div className="hidden md:block relative z-10">
           <StatusBadge status="MODO REGISTRO" variant="navy" />
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <TelemetryCard label="Estado Registro" value={loading ? "Sincronizando..." : "Esperando Datos"} icon={Database} color="navy" />
        <TelemetryCard label="Protocolo" value="V6.0 Institucional" icon={ShieldCheck} color="cyan" />
        <TelemetryCard label="Autoridad" value={user?.displayName || "Operador"} icon={Cpu} color="navy" />
        <TelemetryCard label="Motor Sync" value="Listo" icon={Activity} color="navy" />
      </div>

      <AnimatePresence>
        {globalError && (
          <motion.div 
            initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: "auto" }} exit={{ opacity: 0, height: 0 }}
            className="bg-red-500/10 border border-red-500/20 p-5 rounded-2xl flex items-center gap-3 text-red-500 overflow-hidden"
          >
            <AlertCircle size={20} />
            <span className="text-xs font-black uppercase tracking-wider">{globalError}</span>
          </motion.div>
        )}
      </AnimatePresence>

      <div className="max-w-4xl mx-auto">
        <EngineeringCard title="Parámetros de Inicialización" subtitle="FORMULARIO_V6" variant="navy">
          <form onSubmit={handleSubmit} className="mt-6 space-y-8">
            <div className="space-y-6">
              
              <HUDFrame title="Nombre Institucional del Proyecto">
                <input type="text" value={formData.nombre} onChange={e => handleInputChange("nombre", e.target.value)}
                  placeholder="EJ: CONSTRUCCIÓN CESFAM BICENTENARIO"
                  className={inputClass} style={inputStyle}
                  onFocus={e => e.target.style.borderColor = "#6366f1"} onBlur={e => e.target.style.borderColor = "var(--border-subtle)"}
                />
                {errors.nombre && <p className="text-red-500 text-[10px] font-bold uppercase mt-2 px-2">{errors.nombre}</p>}
              </HUDFrame>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <HUDFrame title="Mandante / Propietario">
                  <input type="text" value={formData.mandante} onChange={e => handleInputChange("mandante", e.target.value)}
                    placeholder="EJ: ILUSTRE MUNICIPALIDAD"
                    className={inputClass} style={inputStyle}
                    onFocus={e => e.target.style.borderColor = "#6366f1"} onBlur={e => e.target.style.borderColor = "var(--border-subtle)"}
                  />
                  {errors.mandante && <p className="text-red-500 text-[10px] font-bold uppercase mt-2 px-2">{errors.mandante}</p>}
                </HUDFrame>

                <HUDFrame title="Dirección / Localización">
                  <input type="text" value={formData.direccion} onChange={e => handleInputChange("direccion", e.target.value)}
                    placeholder="EJ: AV. LIBERTADOR 123"
                    className={inputClass} style={inputStyle}
                    onFocus={e => e.target.style.borderColor = "#6366f1"} onBlur={e => e.target.style.borderColor = "var(--border-subtle)"}
                  />
                  {errors.direccion && <p className="text-red-500 text-[10px] font-bold uppercase mt-2 px-2">{errors.direccion}</p>}
                </HUDFrame>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <HUDFrame title="Tipo de Obra">
                  <select value={formData.tipo} onChange={e => handleInputChange("tipo", e.target.value)}
                    className={inputClass} style={inputStyle}
                    onFocus={e => e.target.style.borderColor = "#6366f1"} onBlur={e => e.target.style.borderColor = "var(--border-subtle)"}
                  >
                    {TIPOS_OBRA.map(t => <option key={t} value={t}>{t}</option>)}
                  </select>
                </HUDFrame>
                
                <HUDFrame title="Región Operativa">
                  <select value={formData.region} onChange={e => handleInputChange("region", e.target.value)}
                    className={inputClass} style={inputStyle}
                    onFocus={e => e.target.style.borderColor = "#6366f1"} onBlur={e => e.target.style.borderColor = "var(--border-subtle)"}
                  >
                    {REGIONES_CHILE.map(region => <option key={region} value={region}>{region}</option>)}
                  </select>
                </HUDFrame>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <HUDFrame title="Superficie Total (m²)">
                  <input type="number" step="any" value={formData.superficie} onChange={e => handleInputChange("superficie", e.target.value)}
                    placeholder="EJ: 250"
                    className={inputClass} style={inputStyle}
                    onFocus={e => e.target.style.borderColor = "#6366f1"} onBlur={e => e.target.style.borderColor = "var(--border-subtle)"}
                  />
                  {errors.superficie && <p className="text-red-500 text-[10px] font-bold uppercase mt-2 px-2">{errors.superficie}</p>}
                </HUDFrame>

                <HUDFrame title="Presupuesto Referencial (CLP)">
                  <input type="number" step="any" value={formData.presupuesto} onChange={e => handleInputChange("presupuesto", e.target.value)}
                    placeholder="EJ: 45000000"
                    className={inputClass} style={inputStyle}
                    onFocus={e => e.target.style.borderColor = "#6366f1"} onBlur={e => e.target.style.borderColor = "var(--border-subtle)"}
                  />
                  {errors.presupuesto && <p className="text-red-500 text-[10px] font-bold uppercase mt-2 px-2">{errors.presupuesto}</p>}
                </HUDFrame>
              </div>

            </div>

            <div className="pt-6 border-t" style={{ borderColor: "var(--border-subtle)" }}>
              <HUDFrame title="Módulos de Especialidad Vinculados">
                <div className="flex flex-wrap gap-3 mt-4">
                  {ESPECIALIDADES.map(esp => (
                    <button key={esp} type="button" onClick={() => toggleEspecialidad(esp)}
                      className={cn("py-2.5 px-6 rounded-xl border text-[10px] font-black uppercase tracking-wider transition-all",
                        formData.especialidades.includes(esp)
                          ? "bg-indigo-500 text-white border-indigo-500 shadow-md shadow-indigo-500/20"
                          : "border-dashed"
                      )}
                      style={!formData.especialidades.includes(esp) ? { background: "var(--bg-elevated)", borderColor: "var(--border-strong)", color: "var(--text-secondary)" } : {}}
                    >
                      {esp}
                    </button>
                  ))}
                </div>
                {errors.especialidades && <p className="text-red-500 text-[10px] font-bold uppercase mt-3 px-2">{errors.especialidades}</p>}
              </HUDFrame>
            </div>

            <div className="pt-8 border-t flex flex-col md:flex-row items-center justify-between gap-6" style={{ borderColor: "var(--border-subtle)" }}>
              <div className="flex items-center gap-4">
                 <div className="p-3 rounded-xl border" style={{ background: "var(--bg-elevated)", borderColor: "var(--border-default)", color: "var(--text-muted)" }}>
                    <Workflow size={20} />
                 </div>
                 <p className="text-[10px] font-bold uppercase tracking-widest leading-none" style={{ color: "var(--text-muted)" }}>
                    Protocolo: Inicialización Segura V6.0
                 </p>
              </div>
              <button type="submit" disabled={loading}
                className="flex items-center justify-center gap-3 bg-indigo-500 hover:bg-indigo-600 hover:scale-[1.02] active:scale-[0.98] text-white py-4 px-10 rounded-xl font-black text-xs uppercase tracking-widest transition-all disabled:opacity-50 shadow-lg shadow-indigo-500/20 w-full md:w-auto"
              >
                {loading ? <Activity className="animate-spin" size={18} /> : <Save size={18} />}
                <span>Inicializar Activo</span>
              </button>
            </div>
          </form>
        </EngineeringCard>

        <TechnicalGlass className="mt-8 p-6 flex flex-col md:flex-row items-center gap-4 justify-center text-center">
           <Zap className="text-indigo-400 opacity-50" size={18} />
           <p className="text-[10px] font-bold uppercase tracking-widest" style={{ color: "var(--text-muted)" }}>
             Los datos se sincronizarán con el nodo central institucional al finalizar
           </p>
        </TechnicalGlass>
      </div>
    </div>
  );
}
