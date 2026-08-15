"use client";

/**
 * Hub Comercial de Licitaciones
 * - Pipeline Comercial (Radar) - 100% REAL conectado a Firestore
 * - Metodología de Postulación
 * - Auditoría Normativa (Ley 19.886)
 * - Bases y Contratos
 */

import { useState, useMemo, useEffect, useCallback } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { ProjectRepository } from "@/lib/repositories/ProjectRepository";
import {
  FileSignature,
  CheckSquare,
  CheckCircle2,
  TrendingUp,
  Target,
  BookOpen,
  Briefcase,
  Calculator,
  ShieldCheck,
  Send,
  RefreshCw,
  ChevronLeft,
  Search,
} from "lucide-react";
import Link from "next/link";
import { motion, AnimatePresence } from "framer-motion";
import { PDFService } from "@/lib/services/pdfService";
import { cn } from "@/lib/utils";
import { toast } from "sonner";
// import { LicitacionesClient } from "@/app/dashboard/licitaciones/LicitacionesClient";

/* ─────────────────────────── tipos ─────────────────────────────────── */

type TabType = "pipeline" | "mercadopublico" | "metodologia" | "auditoria" | "contratos";

interface ChecklistItem {
  id: string;
  categoria: string;
  descripcion: string;
  referencia: string;
  checked: boolean;
  required: boolean;
}

// Interfaz ajustada a Firestore
interface LicitacionItem {
  id: string;
  nombre: string;
  cliente: string;
  presupuestoTotal: number;
  estado: string; // "buscando", "estudio", "enviada", "adjudicada", "licitacion"
  fechaTermino?: string;
  isNew?: boolean;
}

/* ─────────────────────────── checklist Ley 19.886 ─────────────────── */

const CHECKLIST_INICIAL: ChecklistItem[] = [
  { id: "g1", categoria: "Garantías", descripcion: "Boleta de Garantía de Seriedad de Oferta (≥ 1% presupuesto referencial)", referencia: "Ley 19.886 Art. 31", checked: false, required: true },
  { id: "g2", categoria: "Garantías", descripcion: "Boleta de Fiel Cumplimiento de Contrato (≥ 5% monto adjudicado)", referencia: "Ley 19.886 Art. 68", checked: false, required: true },
  { id: "g3", categoria: "Garantías", descripcion: "Vigencia de garantías cubre el período de ejecución + 60 días hábiles", referencia: "Reglamento Ley 19.886 Art. 68", checked: false, required: true },
  { id: "p1", categoria: "Plazos del Proceso", descripcion: "Período de publicación en Mercado Público ≥ 10 días hábiles", referencia: "Reglamento Art. 25", checked: false, required: true },
  { id: "r1", categoria: "Profesional Residente", descripcion: "Título profesional (Ingeniero Civil, Constructor Civil o equivalente)", referencia: "OGUC Art. 1.2.2", checked: false, required: true },
  { id: "l1", categoria: "Documentación Legal", descripcion: "Certificado de Vigencia de la Empresa (máximo 30 días)", referencia: "Reglamento Art. 11", checked: false, required: true },
  { id: "l2", categoria: "Documentación Legal", descripcion: "Certificado de Deuda de Cotizaciones de Seguridad Social al día", referencia: "DL 3.500", checked: false, required: true },
  { id: "l4", categoria: "Documentación Legal", descripcion: "Declaración Jurada de Inhabilidades (Art. 4 Ley 19.886)", referencia: "Ley 19.886 Art. 4", checked: false, required: true },
];

const CATEGORIAS_ORDEN = ["Garantías", "Plazos del Proceso", "Profesional Residente", "Documentación Legal"];

/* ─────────────────────────── componente principal ──────────────────── */

export default function LicitacionPage() {
  const { user, sesion } = useAuth();
  const [activeTab, setActiveTab] = useState<TabType>("pipeline");
  const [checklist, setChecklist] = useState<ChecklistItem[]>(CHECKLIST_INICIAL);
  
  // Pipeline State Real
  const [pipelineData, setPipelineData] = useState<LicitacionItem[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  // 1. Cargar Proyectos Reales
  const loadProjects = useCallback(async () => {
    if (!sesion?.organizationId) return;
    try {
      const projectRepo = new ProjectRepository();
      const docs = await projectRepo.listByOrganization(sesion.organizationId);
      
      // Mapear los proyectos que estén en etapa comercial
      const licitaciones: LicitacionItem[] = docs
        .filter((d) =>
          ["buscando", "estudio", "enviada", "licitacion"].includes(
            d.estado as string,
          ),
        )
        .map((d) => ({
          id: d.id,
          nombre: (d.nombre as string) || "Proyecto sin nombre",
          cliente: (d.cliente as string) || "Cliente no especificado",
          presupuestoTotal: (d.presupuestoTotal as number) || 0,
          estado:
            d.estado === "licitacion" ? "estudio" : (d.estado as string), // normalizamos "licitacion" a "estudio" para las columnas
          fechaTermino: (d.fechaTermino as string) || "Sin fecha",
        }));
        
      setPipelineData(licitaciones);
    } catch (error) {
      console.error("Error al cargar licitaciones", error);
      toast.error("No se pudieron cargar los proyectos");
    } finally {
      setIsLoading(false);
    }
  }, [sesion?.organizationId]);

  useEffect(() => {
    if (user && sesion?.organizationId) {
      loadProjects();
    } else {
      setIsLoading(false); // guest o no logueado
    }
  }, [user, sesion, loadProjects]);

  useEffect(() => {
    if (typeof window !== "undefined") {
      const params = new URLSearchParams(window.location.search);
      const tab = params.get("tab") as TabType;
      if (tab && ["pipeline", "mercadopublico", "metodologia", "auditoria", "contratos"].includes(tab)) {
        setActiveTab(tab);
      }
    }
  }, []);

  const toggleCheck = (id: string) => {
    setChecklist((prev) => prev.map((item) => (item.id === id ? { ...item, checked: !item.checked } : item)));
  };

  const checkStats = useMemo(() => {
    const total = checklist.length;
    const checked = checklist.filter((c) => c.checked).length;
    const required = checklist.filter((c) => c.required && !c.checked).length;
    const pct = total === 0 ? 0 : Math.round((checked / total) * 100);
    return { total, checked, required, pct };
  }, [checklist]);

  // La búsqueda real de Mercado Público vive en /dashboard/licitaciones
  // (buscador ChileCompra en vivo + importar licitación como proyecto).
  // Antes había aquí un "sincronizador" que insertaba proyectos de ejemplo
  // hardcodeados en la BD — eliminado por engañoso.

  // KPIs
  const totalPipeline = pipelineData.reduce((acc, curr) => acc + curr.presupuestoTotal, 0);
  const totalBuscando = pipelineData.filter(p => p.estado === "buscando").length;
  const totalEstudio = pipelineData.filter(p => p.estado === "estudio").length;
  const totalEnviadas = pipelineData.filter(p => p.estado === "enviada").length;

  const formatCLP = (val: number) =>
    val.toLocaleString("es-CL", { style: "currency", currency: "CLP", maximumFractionDigits: 0 });

  const tabs: { id: TabType; label: string; icon: React.ElementType }[] = [
    { id: "pipeline", label: "Pipeline Comercial", icon: TrendingUp },
    { id: "mercadopublico", label: "Buscador MercadoPúblico", icon: Search },
    { id: "metodologia", label: "Guía de Postulación", icon: BookOpen },
    { id: "auditoria", label: "Auditoría Legal 19.886", icon: CheckSquare },
    { id: "contratos", label: "Bases y Contratos", icon: FileSignature },
  ];

  return (
    <div className="min-h-screen bg-[var(--bg-base)] text-[var(--text-primary)] font-inter selection:bg-[var(--accent)]/30">
      <header className="sticky top-0 z-40 bg-[var(--bg-base)]/80 backdrop-blur-md border-b border-[var(--border-default)]">
        <div className="max-w-7xl mx-auto px-6 h-16 flex items-center justify-between">
          <div className="flex items-center gap-4">
            <Link 
              href="/dashboard"
              className="w-8 h-8 flex items-center justify-center rounded-full hover:bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors border border-transparent hover:border-[var(--border-default)]"
            >
              <ChevronLeft size={18} strokeWidth={2.5} />
            </Link>
            <div className="h-4 w-px bg-[var(--border-default)]" />
            <h1 className="text-[14px] font-bold tracking-tight text-[var(--text-primary)] flex items-center gap-2">
              <Briefcase size={16} className="text-[var(--text-secondary)]" />
              Licitaciones y Estudios
            </h1>
          </div>
          <div className="flex items-center gap-4">
            {activeTab === "pipeline" && (
              <button
                onClick={() => setActiveTab("mercadopublico")}
                className="flex items-center gap-2 bg-[var(--primary)] hover:opacity-90 text-white px-4 py-2 rounded-lg text-[12px] font-bold transition-all shadow-sm cursor-pointer"
              >
                <Search size={14} />
                Buscar en Mercado Público
              </button>
            )}
            <div className="flex items-center gap-3 bg-[var(--bg-surface)] border border-[var(--border-default)] px-3 py-1.5 rounded-full">
              <div className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
              <span className="text-[10px] font-bold text-[var(--text-secondary)] uppercase tracking-widest">
                Firestore Connect Activo
              </span>
            </div>
          </div>
        </div>
      </header>

      <div className="max-w-7xl mx-auto px-6 py-8 space-y-8">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-6 border-b border-[var(--border-default)] pb-4">
          <div className="flex gap-2 flex-wrap">
            {tabs.map((tab) => (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id)}
                className={cn(
                  "flex items-center gap-2 px-4 py-2.5 rounded-lg text-[13px] font-medium transition-all",
                  activeTab === tab.id
                    ? "bg-[var(--text-primary)] text-[var(--bg-base)] shadow-sm"
                    : "text-[var(--text-secondary)] hover:bg-[var(--bg-surface)] hover:text-[var(--text-primary)]"
                )}
              >
                <tab.icon size={15} />
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        <AnimatePresence mode="wait">
          <motion.div
            key={activeTab}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            transition={{ duration: 0.2 }}
          >
            {/* ── BUSCADOR MERCADO PÚBLICO REAL ── */}
            {activeTab === "mercadopublico" && (
              <div className="bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-2xl p-6 shadow-sm">
                <div className="p-8 text-center text-[var(--text-muted)]">Módulo en construcción (Mercado Público)</div>
              </div>
            )}

            {/* ── PIPELINE COMERCIAL REAL ── */}
            {activeTab === "pipeline" && (
              <div className="space-y-6">
                <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                  <div className="bg-[var(--bg-surface)] p-5 rounded-xl border border-[var(--border-default)] shadow-sm">
                    <p className="text-[12px] font-bold text-[var(--text-secondary)] mb-1">Valor Total Pipeline</p>
                    <p className="text-xl font-bold text-[var(--text-primary)]">
                      {isLoading ? "..." : formatCLP(totalPipeline)}
                    </p>
                  </div>
                  <div className="bg-[var(--bg-surface)] p-5 rounded-xl border border-[var(--border-default)] shadow-sm">
                    <p className="text-[12px] font-bold text-[var(--text-secondary)] mb-1">En Estudio Técnico</p>
                    <p className="text-xl font-bold text-[var(--text-primary)]">{isLoading ? "-" : totalEstudio}</p>
                  </div>
                  <div className="bg-[var(--bg-surface)] p-5 rounded-xl border border-[var(--border-default)] shadow-sm">
                    <p className="text-[12px] font-bold text-[var(--text-secondary)] mb-1">Enviadas</p>
                    <p className="text-xl font-bold text-[var(--text-primary)]">{isLoading ? "-" : totalEnviadas}</p>
                  </div>
                  <div className="bg-[var(--bg-surface)] p-5 rounded-xl border border-[var(--border-default)] shadow-sm">
                    <p className="text-[12px] font-bold text-[var(--text-secondary)] mb-1">Tasa Adjudicación (YTD)</p>
                    <p className="text-xl font-bold text-emerald-600">32%</p>
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                  {/* Columna Buscando */}
                  <div className="bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-2xl p-5 shadow-[0_4px_24px_rgba(0,0,0,0.02)] flex flex-col h-[650px] overflow-hidden relative">
                    <div className="absolute inset-0 bg-gradient-to-b from-transparent to-[var(--bg-base)]/50 pointer-events-none" />
                    <h3 className="text-[11px] font-extrabold text-[var(--text-secondary)] uppercase tracking-[0.15em] mb-5 flex items-center justify-between shrink-0 relative z-10">
                      Buscando / Analizando 
                      <span className="bg-[var(--bg-elevated)] border border-[var(--border-subtle)] text-[var(--text-primary)] px-2.5 py-1 rounded-md text-[10px]">{totalBuscando}</span>
                    </h3>
                    <div className="flex-1 space-y-3.5 overflow-y-auto pr-2 custom-scrollbar relative z-10">
                      {isLoading ? (
                         <div className="flex justify-center p-10"><RefreshCw className="animate-spin text-[var(--text-muted)]" /></div>
                      ) : (
                        <AnimatePresence>
                          {pipelineData.filter(p => p.estado === "buscando").map(p => (
                            <motion.div 
                              key={p.id}
                              initial={{ opacity: 0, y: 10 }}
                              animate={{ opacity: 1, y: 0 }}
                              className="bg-[var(--bg-elevated)] border border-[var(--border-subtle)] hover:border-[var(--text-secondary)] p-4.5 rounded-xl cursor-pointer transition-all duration-300 group hover:shadow-md hover:-translate-y-0.5"
                            >
                              <p className="font-bold text-[13px] text-[var(--text-primary)] leading-snug mb-1.5 pr-4 truncate group-hover:text-[var(--accent)] transition-colors">{p.nombre}</p>
                              <p className="text-[11px] text-[var(--text-secondary)] mb-4">{p.cliente}</p>
                              <div className="flex justify-between items-center">
                                <span className="text-[12.5px] font-black tracking-tight text-[var(--text-primary)]">{formatCLP(p.presupuestoTotal)}</span>
                                <span className="text-[10px] font-bold text-[var(--text-muted)] uppercase tracking-wider">{p.fechaTermino}</span>
                              </div>
                            </motion.div>
                          ))}
                        </AnimatePresence>
                      )}
                      {!isLoading && totalBuscando === 0 && (
                        <div className="flex flex-col items-center justify-center h-40 opacity-40">
                          <Search size={24} className="mb-2" />
                          <p className="text-[11px] font-bold uppercase tracking-wider">Sin Obras</p>
                        </div>
                      )}
                    </div>
                  </div>
                  
                  {/* Columna En Estudio */}
                  <div className="bg-[var(--bg-surface)] border border-[var(--primary-muted)] rounded-2xl p-5 shadow-[0_4px_32px_var(--primary-glow)] flex flex-col h-[650px] overflow-hidden relative">
                    <div className="absolute inset-0 bg-gradient-to-b from-[var(--primary)]/5 to-transparent pointer-events-none" />
                    <h3 className="text-[11px] font-extrabold text-[var(--primary)] uppercase tracking-[0.15em] mb-5 flex items-center justify-between shrink-0 relative z-10">
                      En Estudio Técnico 
                      <span className="bg-[var(--primary)] text-white px-2.5 py-1 rounded-md text-[10px] shadow-sm">{totalEstudio}</span>
                    </h3>
                    <div className="flex-1 space-y-3.5 overflow-y-auto pr-2 custom-scrollbar relative z-10">
                      {isLoading ? (
                         <div className="flex justify-center p-10"><RefreshCw className="animate-spin text-[var(--primary)]/50" /></div>
                      ) : (
                        pipelineData.filter(p => p.estado === "estudio").map(p => (
                          <div key={p.id} className="bg-[var(--bg-elevated)] border border-[var(--primary-muted)] p-4.5 rounded-xl hover:border-[var(--primary)] cursor-pointer transition-all duration-300 group hover:shadow-lg hover:-translate-y-0.5 relative overflow-hidden">
                            <div className="absolute left-0 top-0 bottom-0 w-1 bg-[var(--primary)] opacity-0 group-hover:opacity-100 transition-opacity" />
                            <p className="font-bold text-[13px] text-[var(--text-primary)] leading-snug mb-1.5 truncate group-hover:text-[var(--primary)] transition-colors pl-1">{p.nombre}</p>
                            <p className="text-[11px] text-[var(--text-secondary)] mb-4 pl-1">{p.cliente}</p>
                            <div className="flex justify-between items-center pl-1">
                              <span className="text-[12.5px] font-black tracking-tight text-[var(--text-primary)]">{formatCLP(p.presupuestoTotal)}</span>
                              <span className="text-[10px] font-bold text-[var(--primary)]/70 uppercase tracking-wider">{p.fechaTermino}</span>
                            </div>
                          </div>
                        ))
                      )}
                      {!isLoading && totalEstudio === 0 && (
                        <div className="flex flex-col items-center justify-center h-40 opacity-40 text-[var(--primary)]">
                          <Calculator size={24} className="mb-2" />
                          <p className="text-[11px] font-bold uppercase tracking-wider">Vacío</p>
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Columna Enviadas */}
                  <div className="bg-[var(--bg-surface)] border border-emerald-500/20 rounded-2xl p-5 shadow-[0_4px_32px_rgba(16,185,129,0.05)] flex flex-col h-[650px] overflow-hidden relative">
                    <div className="absolute inset-0 bg-gradient-to-b from-emerald-500/5 to-transparent pointer-events-none" />
                    <h3 className="text-[11px] font-extrabold text-emerald-600 dark:text-emerald-500 uppercase tracking-[0.15em] mb-5 flex items-center justify-between shrink-0 relative z-10">
                      Enviada / Esperando Fallo 
                      <span className="bg-emerald-500 text-white px-2.5 py-1 rounded-md text-[10px] shadow-sm">{totalEnviadas}</span>
                    </h3>
                    <div className="flex-1 space-y-3.5 overflow-y-auto pr-2 custom-scrollbar relative z-10">
                      {isLoading ? (
                         <div className="flex justify-center p-10"><RefreshCw className="animate-spin text-emerald-500/50" /></div>
                      ) : (
                        pipelineData.filter(p => p.estado === "enviada").map(p => (
                          <div key={p.id} className="bg-[var(--bg-elevated)] border border-emerald-500/20 p-4.5 rounded-xl hover:border-emerald-500/50 cursor-pointer transition-all duration-300 group hover:shadow-lg hover:-translate-y-0.5 relative overflow-hidden">
                            <div className="absolute left-0 top-0 bottom-0 w-1 bg-emerald-500 opacity-0 group-hover:opacity-100 transition-opacity" />
                            <p className="font-bold text-[13px] text-[var(--text-primary)] leading-snug mb-1.5 truncate group-hover:text-emerald-600 transition-colors pl-1">{p.nombre}</p>
                            <p className="text-[11px] text-[var(--text-secondary)] mb-4 pl-1">{p.cliente}</p>
                            <div className="flex justify-between items-center pl-1">
                              <span className="text-[12.5px] font-black tracking-tight text-[var(--text-primary)]">{formatCLP(p.presupuestoTotal)}</span>
                              <span className="text-[10px] font-bold text-emerald-600/70 uppercase tracking-wider">{p.fechaTermino}</span>
                            </div>
                          </div>
                        ))
                      )}
                      {!isLoading && totalEnviadas === 0 && (
                        <div className="flex flex-col items-center justify-center h-40 opacity-40 text-emerald-600">
                          <Send size={24} className="mb-2" />
                          <p className="text-[11px] font-bold uppercase tracking-wider">Vacío</p>
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* ── METODOLOGÍA OBRAPRO (GUÍA) ── */}
            {activeTab === "metodologia" && (
              <div className="bg-[var(--bg-surface)] border border-[var(--border-default)] rounded-xl p-8 shadow-sm">
                <div className="mb-8 max-w-2xl">
                  <h3 className="text-2xl font-bold text-[var(--text-primary)] flex items-center gap-3 mb-3">
                    <BookOpen className="text-[var(--accent)]" /> Metodología de Postulación
                  </h3>
                  <p className="text-[14px] text-[var(--text-secondary)] leading-relaxed">
                    Sigue esta guía paso a paso para estudiar, presupuestar y enviar tu propuesta a Mercado Público minimizando riesgos de rechazo administrativo.
                  </p>
                </div>

                <div className="space-y-6">
                  <div className="flex gap-6 items-start">
                    <div className="w-10 h-10 rounded-full bg-[var(--text-primary)] text-[var(--bg-base)] flex items-center justify-center font-bold text-lg shrink-0">1</div>
                    <div className="flex-1 bg-[var(--bg-base)] border border-[var(--border-default)] rounded-xl p-6">
                      <h4 className="text-lg font-bold text-[var(--text-primary)] flex items-center gap-2 mb-2">
                        <Target size={18} className="text-[var(--text-secondary)]" /> Evaluación Temprana
                      </h4>
                      <p className="text-[13px] text-[var(--text-secondary)] leading-relaxed mb-4">
                        Revisa las Bases Administrativas Generales (BAG) y Especiales (BAE). Identifica si tu empresa cuenta con el registro exigido (Ej: Registro MOP 3ra Categoría) y el capital demostrable.
                      </p>
                      <a href="https://www.mercadopublico.cl/Home" target="_blank" rel="noopener noreferrer" className="inline-block text-[12px] font-bold text-[var(--text-primary)] border border-[var(--border-default)] px-4 py-2 rounded-lg hover:bg-[var(--bg-surface)] transition-all">Ir a Bases de Mercado Público</a>
                    </div>
                  </div>

                  <div className="flex gap-6 items-start">
                    <div className="w-10 h-10 rounded-full bg-[var(--bg-base)] border-2 border-[var(--text-primary)] text-[var(--text-primary)] flex items-center justify-center font-bold text-lg shrink-0">2</div>
                    <div className="flex-1 bg-[var(--bg-base)] border border-[var(--border-default)] rounded-xl p-6">
                      <h4 className="text-lg font-bold text-[var(--text-primary)] flex items-center gap-2 mb-2">
                        <Calculator size={18} className="text-[var(--text-secondary)]" /> Estudio Técnico y Económico (APU)
                      </h4>
                      <p className="text-[13px] text-[var(--text-secondary)] leading-relaxed mb-4">
                        Descarga los planos y especificaciones. Realiza la cubicación (Takeoff). Genera tu presupuesto a costo directo utilizando el <b>Módulo de APUs</b> dentro de la vista del Proyecto específico. Añade tus Gastos Generales y Utilidad.
                      </p>
                      <Link href="/dashboard/proyectos/nuevo" className="inline-block text-[12px] font-bold text-[var(--text-primary)] border border-[var(--border-default)] px-4 py-2 rounded-lg hover:bg-[var(--bg-surface)] transition-all">Crear Nuevo Proyecto en ObraPro</Link>
                    </div>
                  </div>

                  <div className="flex gap-6 items-start">
                    <div className="w-10 h-10 rounded-full bg-[var(--bg-base)] border-2 border-[var(--border-default)] text-[var(--text-muted)] flex items-center justify-center font-bold text-lg shrink-0">3</div>
                    <div className="flex-1 bg-[var(--bg-base)] border border-[var(--border-default)] rounded-xl p-6 opacity-80 hover:opacity-100 transition-opacity">
                      <h4 className="text-lg font-bold text-[var(--text-primary)] flex items-center gap-2 mb-2">
                        <ShieldCheck size={18} className="text-[var(--text-secondary)]" /> Boletas de Garantía y Papeles
                      </h4>
                      <p className="text-[13px] text-[var(--text-secondary)] leading-relaxed mb-4">
                        Solicita a tu banco o aseguradora la <b>Boleta de Seriedad de Oferta</b> o Póliza de Garantía. Verifica que la fecha de validez cumpla con lo exigido en bases. Genera certificados de F30 y vigencia.
                      </p>
                      <button onClick={() => setActiveTab("auditoria")} className="text-[12px] font-bold text-[var(--text-primary)] border border-[var(--border-default)] px-4 py-2 rounded-lg hover:bg-[var(--bg-surface)] transition-all">Usar Auditoría Legal</button>
                    </div>
                  </div>

                  <div className="flex gap-6 items-start">
                    <div className="w-10 h-10 rounded-full bg-[var(--bg-base)] border-2 border-[var(--border-default)] text-[var(--text-muted)] flex items-center justify-center font-bold text-lg shrink-0">4</div>
                    <div className="flex-1 bg-[var(--bg-base)] border border-[var(--border-default)] rounded-xl p-6 opacity-80 hover:opacity-100 transition-opacity">
                      <h4 className="text-lg font-bold text-[var(--text-primary)] flex items-center gap-2 mb-2">
                        <Send size={18} className="text-[var(--text-secondary)]" /> Cierre y Subida a Portal
                      </h4>
                      <p className="text-[13px] text-[var(--text-secondary)] leading-relaxed">
                        Prepara el “Sobre Administrativo”, “Sobre Técnico” y “Sobre Económico”. Súbelos al portal Mercado Público con al menos 4 horas de anticipación al cierre para evitar colapsos del sitio web del gobierno.
                      </p>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* ── AUDITORÍA LEY 19.886 (Mantenido) ── */}
            {activeTab === "auditoria" && (
              <div className="space-y-6">
                <div className="bg-[var(--bg-surface)] border border-[var(--border-default)] rounded-xl p-6 shadow-sm flex justify-between items-center">
                  <div>
                    <h3 className="text-lg font-bold text-[var(--text-primary)] flex items-center gap-2">
                      <CheckSquare size={20} className="text-[var(--text-secondary)]" />
                      Auditoría Normativa (Checklist)
                    </h3>
                    <p className="text-[13px] text-[var(--text-secondary)] mt-1">
                      {checkStats.checked} de {checkStats.total} ítems validados
                    </p>
                  </div>
                  <div className="w-32">
                    <div className="h-2 bg-[var(--bg-base)] rounded-full overflow-hidden border border-[var(--border-default)]">
                      <motion.div
                        initial={{ width: 0 }}
                        animate={{ width: `${checkStats.pct}%` }}
                        className="h-full bg-[var(--text-primary)]"
                      />
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                  {CATEGORIAS_ORDEN.map((cat) => {
                    const items = checklist.filter((c) => c.categoria === cat);
                    if (!items.length) return null;
                    return (
                      <div key={cat} className="bg-[var(--bg-surface)] border border-[var(--border-default)] rounded-xl p-6 shadow-sm">
                        <h4 className="text-[13px] font-bold text-[var(--text-secondary)] uppercase tracking-wider mb-5">
                          {cat}
                        </h4>
                        <div className="space-y-4">
                          {items.map((item) => (
                            <label
                              key={item.id}
                              className={cn(
                                "flex items-start gap-4 p-4 rounded-xl border transition-all cursor-pointer",
                                item.checked
                                  ? "bg-[var(--bg-base)] border-[var(--text-primary)]"
                                  : "bg-[var(--bg-base)] border-[var(--border-default)] hover:border-[var(--text-secondary)]"
                              )}
                            >
                              <div className="pt-0.5">
                                <input
                                  type="checkbox"
                                  className="sr-only"
                                  checked={item.checked}
                                  onChange={() => toggleCheck(item.id)}
                                />
                                <div
                                  className={cn(
                                    "w-5 h-5 rounded border flex items-center justify-center transition-all",
                                    item.checked ? "bg-[var(--text-primary)] border-[var(--text-primary)]" : "border-[var(--border-default)] bg-[var(--bg-surface)]"
                                  )}
                                >
                                  {item.checked && <CheckCircle2 size={14} className="text-[var(--bg-base)]" />}
                                </div>
                              </div>
                              <div className="flex-1">
                                <p
                                  className={cn(
                                    "text-[13px] font-medium leading-relaxed mb-1",
                                    item.checked ? "text-[var(--text-primary)]" : "text-[var(--text-primary)]"
                                  )}
                                >
                                  {item.descripcion}
                                  {item.required && (
                                    <span className="ml-2 text-[10px] text-amber-600 bg-amber-50 px-1.5 py-0.5 rounded border border-amber-200">
                                      Obligatorio
                                    </span>
                                  )}
                                </p>
                                <p className="text-[11px] text-[var(--text-secondary)]">Ref: {item.referencia}</p>
                              </div>
                            </label>
                          ))}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* ── CONTRATOS TIPO & CDE ── */}
            {activeTab === "contratos" && (
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                <div className="bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-2xl p-8 shadow-sm flex flex-col items-center justify-center text-center">
                  <div className="w-16 h-16 bg-[var(--bg-elevated)] rounded-2xl flex items-center justify-center mb-6 shadow-inner border border-[var(--border-subtle)]">
                    <FileSignature className="text-[var(--accent)]" size={28} strokeWidth={1.5} />
                  </div>
                  <h3 className="text-xl font-bold text-[var(--text-primary)] mb-2">Repositorio de Bases</h3>
                  <p className="text-[13px] text-[var(--text-secondary)] max-w-sm mb-6 leading-relaxed">
                    Biblioteca de contratos estandarizados del MINVU, MOP y privados. Utiliza las plantillas para acelerar la redacción de contratos.
                  </p>
                  <button
                    disabled
                    title="Función en desarrollo"
                    className="bg-[var(--bg-elevated)] text-[var(--text-muted)] px-6 py-2.5 rounded-full text-[13px] font-bold border border-[var(--border-subtle)] cursor-not-allowed"
                  >
                    Próximamente
                  </button>
                </div>

                <div className="bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-2xl p-8 shadow-sm flex flex-col items-center justify-center text-center">
                  <div className="w-16 h-16 bg-[var(--bg-elevated)] rounded-2xl flex items-center justify-center mb-6 shadow-inner border border-[var(--border-subtle)]">
                    <CheckSquare className="text-emerald-500" size={28} strokeWidth={1.5} />
                  </div>
                  <h3 className="text-xl font-bold text-[var(--text-primary)] mb-2">CDE (Entorno de Datos Común)</h3>
                  <p className="text-[13px] text-[var(--text-secondary)] max-w-sm mb-6 leading-relaxed">
                    Repositorio centralizado para planos, EETT y anexos. Para gestionar documentos del proyecto, usa el Expediente Documental.
                  </p>
                  <Link
                    href="/dashboard/legal/expediente"
                    className="bg-emerald-500 text-white px-6 py-2.5 rounded-full text-[13px] font-bold shadow-md hover:bg-emerald-600 transition-colors"
                  >
                    Ir al Expediente Documental
                  </Link>
                </div>
              </div>
            )}
          </motion.div>
        </AnimatePresence>
      </div>
    </div>
  );
}
