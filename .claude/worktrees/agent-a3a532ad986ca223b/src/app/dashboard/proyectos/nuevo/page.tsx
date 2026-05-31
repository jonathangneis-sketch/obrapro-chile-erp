"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { 
  Save, 
  Database, 
  Cpu, 
  Activity, 
  ChevronLeft, 
  ShieldCheck, 
  Workflow,
  Zap,
  HardHat,
  AlertCircle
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

    // Parsing inputs to their numeric types
    const parsedData = {
      ...formData,
      superficie: Number(formData.superficie),
      presupuesto: Number(formData.presupuesto)
    };

    const validation = projectFormSchema.safeParse(parsedData);

    if (!validation.success) {
      const fieldErrors: Record<string, string> = {};
      validation.error.issues.forEach((err) => {
        if (err.path[0]) {
          fieldErrors[err.path[0] as string] = err.message;
        }
      });
      setErrors(fieldErrors);
      setLoading(false);
      return;
    }

    try {
      const validatedData = validation.data;
      const mockId = "proj_" + Math.random().toString(36).substring(2, 11);
      
      // Save project info in mock_projects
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

      // Initialize detailed data key project_data_${id}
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
        cuadroCargas: [
          { id: "c1", circuito: "C1", nombre: "Alumbrado General", uso: "Alumbrado", potenciaW: 1200, cantidad: 1, fp: 1.0, fdPercent: 100, fasesCount: 1 as const },
          { id: "c2", circuito: "C2", nombre: "Enchufes Fuerza", uso: "Fuerza", potenciaW: 2500, cantidad: 1, fp: 0.93, fdPercent: 80, fasesCount: 1 as const }
        ],
        tableros: [
          { id: "t1", nombre: "TG (Tablero General)", padreId: null, alimentadorMm2: 6.0, proteccionA: 25 },
          { id: "t2", nombre: "TDA-1", padreId: "t1", alimentadorMm2: 4.0, proteccionA: 16 }
        ],
        partidasAPU: [
          { id: "p1", codigo: "1.1", descripcion: "Instalación de Faenas", unidad: "Gl", cantidad: 1, precioUnitario: 850000 },
          { id: "p2", codigo: "1.2", descripcion: "Excavación Manual Cimientos", unidad: "m3", cantidad: 12, precioUnitario: 15000 }
        ]
      };

      localStorage.setItem(`project_data_${mockId}`, JSON.stringify(initialDetailedData));

      // Redirect immediately
      setTimeout(() => {
        router.push(`/dashboard/proyectos/${mockId}`);
      }, 500);

    } catch (err: unknown) {
      setGlobalError("Error de inicialización de activo. Intente de nuevo.");
      setLoading(false);
    }
  };

  return (
    <div className="space-y-12 pb-20">
      <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
        <TelemetryCard label="Estado Registro" value={loading ? "Sincronizando..." : "Esperando Datos"} icon={Database} color="navy" />
        <TelemetryCard label="Protocolo Integridad" value="V6.0 Institucional" icon={ShieldCheck} color="navy" />
        <TelemetryCard label="Autoridad" value={user?.displayName || "Operador"} icon={Cpu} color="navy" />
        <TelemetryCard label="Motor Sync" value="Listo" icon={Activity} color="navy" />
      </div>

      <div className="flex flex-col md:flex-row md:items-center justify-between gap-10">
        <div className="flex items-center gap-8">
          <Link href="/dashboard/proyectos" className="p-5 bg-white border border-slate-100 rounded-[1.5rem] text-slate-300 hover:text-engineering-navy hover:border-engineering-navy/20 transition-all group shadow-sm">
            <ChevronLeft size={24} className="group-hover:-translate-x-1 transition-transform" />
          </Link>
          <div className="space-y-2">
            <h1 className="text-4xl font-black text-engineering-navy uppercase tracking-tighter">Inicialización de Activo</h1>
            <p className="text-[11px] font-black text-slate-300 uppercase tracking-[0.5em]">Registro Global de Proyectos // NODO_INSTITUCIONAL</p>
          </div>
        </div>
        <div className="hidden md:block">
           <StatusBadge status="MODO_REGISTRO" variant="navy" />
        </div>
      </div>

      <AnimatePresence>
        {globalError && (
          <motion.div 
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: "auto" }}
            exit={{ opacity: 0, height: 0 }}
            className="bg-yellow-50 border border-yellow-200 p-6 rounded-3xl flex items-center gap-4 text-yellow-800"
          >
            <AlertCircle size={24} />
            <span className="text-sm font-black uppercase tracking-tight">{globalError}</span>
          </motion.div>
        )}
      </AnimatePresence>

      <div className="max-w-5xl mx-auto">
        <EngineeringCard 
          title="Parámetros de Inicialización" 
          subtitle="Sesión Autenticada // FORMULARIO_V6"
          variant="navy"
        >
          <form onSubmit={handleSubmit} className="mt-10 space-y-12">
            <div className="space-y-10">
              
              <HUDFrame title="Nombre Institucional del Proyecto">
                <input 
                  type="text" 
                  value={formData.nombre}
                  onChange={e => handleInputChange("nombre", e.target.value)}
                  placeholder="EJ: CONSTRUCCIÓN CESFAM BICENTENARIO"
                  className="w-full bg-slate-50 border border-slate-100 rounded-2xl px-8 py-6 text-xl font-black text-engineering-navy outline-none focus:border-engineering-red transition-all shadow-inner uppercase tracking-widest"
                />
                {errors.nombre && <p className="text-red-500 text-[10px] font-black uppercase mt-2">{errors.nombre}</p>}
              </HUDFrame>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-10">
                <HUDFrame title="Mandante / Propietario">
                  <input 
                    type="text" 
                    value={formData.mandante}
                    onChange={e => handleInputChange("mandante", e.target.value)}
                    placeholder="EJ: ILUSTRE MUNICIPALIDAD"
                    className="w-full bg-slate-50 border border-slate-100 rounded-2xl px-8 py-6 text-[11px] font-black text-engineering-navy outline-none focus:border-engineering-red transition-all shadow-inner uppercase tracking-widest"
                  />
                  {errors.mandante && <p className="text-red-500 text-[10px] font-black uppercase mt-2">{errors.mandante}</p>}
                </HUDFrame>

                <HUDFrame title="Dirección / Localización">
                  <input 
                    type="text" 
                    value={formData.direccion}
                    onChange={e => handleInputChange("direccion", e.target.value)}
                    placeholder="EJ: AV. LIBERTADOR 123"
                    className="w-full bg-slate-50 border border-slate-100 rounded-2xl px-8 py-6 text-[11px] font-black text-engineering-navy outline-none focus:border-engineering-red transition-all shadow-inner uppercase tracking-widest"
                  />
                  {errors.direccion && <p className="text-red-500 text-[10px] font-black uppercase mt-2">{errors.direccion}</p>}
                </HUDFrame>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-10">
                <HUDFrame title="Tipo de Obra">
                  <select 
                    value={formData.tipo}
                    onChange={e => handleInputChange("tipo", e.target.value)}
                    className="w-full bg-slate-50 border border-slate-100 rounded-2xl px-8 py-6 text-[11px] font-black text-engineering-navy outline-none focus:border-engineering-red transition-all shadow-inner uppercase tracking-widest appearance-none"
                  >
                    {TIPOS_OBRA.map(t => (
                      <option key={t} value={t}>{t}</option>
                    ))}
                  </select>
                </HUDFrame>
                
                <HUDFrame title="Región Operativa">
                  <select 
                    value={formData.region}
                    onChange={e => handleInputChange("region", e.target.value)}
                    className="w-full bg-slate-50 border border-slate-100 rounded-2xl px-8 py-6 text-[11px] font-black text-engineering-navy outline-none focus:border-engineering-red transition-all shadow-inner uppercase tracking-widest appearance-none"
                  >
                    {REGIONES_CHILE.map(region => (
                      <option key={region} value={region}>{region}</option>
                    ))}
                  </select>
                </HUDFrame>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-10">
                <HUDFrame title="Superficie Total (m²)">
                  <input 
                    type="number"
                    step="any"
                    value={formData.superficie}
                    onChange={e => handleInputChange("superficie", e.target.value)}
                    placeholder="EJ: 250"
                    className="w-full bg-slate-50 border border-slate-100 rounded-2xl px-8 py-6 text-[11px] font-black text-engineering-navy outline-none focus:border-engineering-red transition-all shadow-inner uppercase tracking-widest"
                  />
                  {errors.superficie && <p className="text-red-500 text-[10px] font-black uppercase mt-2">{errors.superficie}</p>}
                </HUDFrame>

                <HUDFrame title="Presupuesto Referencial (CLP)">
                  <input 
                    type="number"
                    step="any"
                    value={formData.presupuesto}
                    onChange={e => handleInputChange("presupuesto", e.target.value)}
                    placeholder="EJ: 45000000"
                    className="w-full bg-slate-50 border border-slate-100 rounded-2xl px-8 py-6 text-[11px] font-black text-engineering-navy outline-none focus:border-engineering-red transition-all shadow-inner uppercase tracking-widest"
                  />
                  {errors.presupuesto && <p className="text-red-500 text-[10px] font-black uppercase mt-2">{errors.presupuesto}</p>}
                </HUDFrame>
              </div>

            </div>

            <div className="pt-10 border-t border-slate-50">
              <HUDFrame title="Módulos de Especialidad Vinculados">
                <div className="flex flex-wrap gap-4 mt-6">
                  {ESPECIALIDADES.map(esp => (
                    <button
                      key={esp}
                      type="button"
                      onClick={() => toggleEspecialidad(esp)}
                      className={cn(
                        "py-4 px-8 rounded-[1.5rem] border text-[10px] font-black uppercase tracking-[0.2em] transition-all shadow-sm",
                        formData.especialidades.includes(esp)
                          ? "bg-engineering-red text-white border-engineering-red shadow-lg"
                          : "bg-white border-slate-100 text-slate-300 hover:text-engineering-navy"
                      )}
                    >
                      {esp}
                    </button>
                  ))}
                </div>
                {errors.especialidades && <p className="text-red-500 text-[10px] font-black uppercase mt-2">{errors.especialidades}</p>}
              </HUDFrame>
            </div>

            <div className="pt-10 border-t border-slate-50 flex items-center justify-between">
              <div className="flex items-center gap-5">
                 <div className="p-4 bg-slate-50 rounded-xl border border-slate-100 text-slate-300">
                    <Workflow size={24} />
                 </div>
                 <p className="text-[10px] font-black text-slate-300 uppercase tracking-widest leading-none">
                    Protocolo: Inicialización Segura V6.0
                 </p>
              </div>
              <button
                type="submit"
                disabled={loading}
                className="flex items-center gap-6 bg-engineering-navy hover:bg-engineering-red hover:scale-[1.05] active:scale-95 text-white py-6 px-12 rounded-[2rem] font-black text-[11px] uppercase tracking-[0.3em] transition-all disabled:opacity-50 disabled:cursor-not-allowed shadow-lg"
              >
                {loading ? (
                  <Activity className="animate-spin" size={20} />
                ) : (
                  <Save size={20} />
                )}
                <span>Inicializar Registro de Activo</span>
              </button>
            </div>
          </form>
        </EngineeringCard>

        <TechnicalGlass className="mt-10 p-8 border-slate-100 bg-white rounded-[3rem] flex items-center gap-6 justify-center shadow-premium">
           <Zap className="text-slate-100" size={20} />
           <p className="text-[10px] font-black text-slate-300 uppercase tracking-[0.5em]">Los datos se sincronizarán con el nodo central institucional al finalizar</p>
        </TechnicalGlass>
      </div>
    </div>
  );
}
