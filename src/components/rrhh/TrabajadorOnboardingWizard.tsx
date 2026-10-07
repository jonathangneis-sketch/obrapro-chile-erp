"use client";

import { motion, AnimatePresence } from "framer-motion";
import { 
  X, UserPlus, Save, Briefcase, FileText, AlertCircle, 
  Calendar, Hash, ShieldCheck, Landmark, Phone, HeartHandshake, 
  ChevronRight, ChevronLeft, CheckCircle2, GraduationCap, HardHat 
} from "lucide-react";
import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { Timestamp, collection, getDocs, query, where } from "firebase/firestore";
import { db } from "@/lib/firebase";
import { toast } from "sonner";
import { RRHHDocumentosRepository } from "@/lib/repositories/RRHHDocumentosRepository";
import type { Trabajador } from "@/types/rrhh";
import { validarRUT } from "@/lib/security/rut";
import { sanitizeRUT, sanitizeString } from "@/lib/security/sanitize";

const AFPS = ["Capital", "Cuprum", "Habitat", "Modelo", "PlanVital", "ProVida", "Uno", "IPS"];
const MUTUALES = ["achs", "mutual_seguridad", "ist", "isl"];

interface TrabajadorOnboardingWizardProps {
  isOpen: boolean;
  organizationId: string | undefined;
  onClose: () => void;
  onSaved: () => void;
}

const ESTADO_INICIAL = {
  // Step 1: Identificación y Migración
  rut: "",
  nombres: "",
  apellidos: "",
  fechaNacimiento: "",
  estadoCivil: "" as "" | NonNullable<Trabajador["estadoCivil"]>,
  nacionalidad: "Chilena",
  nacionalidadOtra: "",
  tipoVisa: "",
  vencimientoVisa: "",
  contactoNombre: "",
  contactoTelefono: "",
  contactoParentesco: "",

  // Step 2: Relación Laboral
  proyectoId: "",
  cargoId: "",
  tipoContrato: "indefinido" as Trabajador["tipoContrato"],
  jornada: "ordinaria" as NonNullable<Trabajador["jornada"]>,
  distribucionJornada: "lunes_a_sabado" as NonNullable<Trabajador["distribucionJornada"]>,
  sueldoBase: "",
  fechaIngreso: "",

  // Step 3: Matriz Previsional
  afp: "Habitat",
  prevision: "fonasa" as Trabajador["prevision"],
  pactoIsapreUF: "",
  trabajoPesado: false,
  mutual: "achs" as Trabajador["mutual"],
  asignacionTramo: "" as "" | NonNullable<Trabajador["asignacionFamiliar"]>["tramo"],
  numeroCargas: "0",

  // Step 4: Acreditaciones Técnicas
  acreditaciones: [] as { tipo: string; numero: string; vencimiento: string }[],

  // Step 5: Prevención de Riesgos
  contratoFirmado: false,
  tieneODI: false,
  fechaODI: "",
  eppEntregado: false,
  fechaEPP: "",
  riohsEntregado: false,
  discapacidad: false,
};

const STEPS = [
  { id: 1, title: "Identificación Legal", icon: FileText },
  { id: 2, title: "Relación Laboral", icon: Briefcase },
  { id: 3, title: "Matriz Previsional", icon: Landmark },
  { id: 4, title: "Acreditaciones", icon: GraduationCap },
  { id: 5, title: "Prevención & Cierre", icon: ShieldCheck },
];

export default function TrabajadorOnboardingWizard({
  isOpen,
  organizationId,
  onClose,
  onSaved,
}: TrabajadorOnboardingWizardProps) {
  const [loading, setLoading] = useState(false);
  const [currentStep, setCurrentStep] = useState(1);
  const [form, setForm] = useState(ESTADO_INICIAL);
  const [mounted, setMounted] = useState(false);
  const [proyectos, setProyectos] = useState<{ id: string; nombre: string }[]>([]);

  useEffect(() => {
    setMounted(true);
    if (isOpen && organizationId) {
      // Cargar proyectos activos de la organización para el selector
      const fetchProyectos = async () => {
        try {
          const q = query(collection(db, "proyectos"), where("organizationId", "==", organizationId));
          const snap = await getDocs(q);
          setProyectos(snap.docs.map((d) => ({ id: d.id, nombre: d.data().nombre })));
        } catch (e) {
          console.error("Error cargando proyectos", e);
        }
      };
      fetchProyectos();
    }
  }, [isOpen, organizationId]);

  const set = <K extends keyof typeof ESTADO_INICIAL>(key: K, value: (typeof ESTADO_INICIAL)[K]) =>
    setForm((f) => ({ ...f, [key]: value }));

  const nextStep = () => {
    // Validaciones por paso
    if (currentStep === 1) {
      if (!validarRUT(form.rut)) {
        toast.error("El RUT ingresado no es válido.");
        return;
      }
      if (!form.nombres || !form.apellidos) {
        toast.error("Nombres y apellidos son obligatorios.");
        return;
      }
      if (form.nacionalidad === "Extranjera" && !form.vencimientoVisa) {
        toast.error("Debe ingresar el vencimiento de la visa.");
        return;
      }
    }

    if (currentStep === 2) {
      if (!form.proyectoId || !form.cargoId) {
        toast.error("Debe asignar una obra y un cargo.");
        return;
      }
      if (!form.fechaIngreso) {
        toast.error("La fecha de ingreso es obligatoria.");
        return;
      }
      if (!form.sueldoBase || Number(form.sueldoBase) <= 0) {
        toast.error("Ingrese un sueldo base válido.");
        return;
      }
    }

    if (currentStep < 5) setCurrentStep((c) => c + 1);
  };

  const prevStep = () => {
    if (currentStep > 1) setCurrentStep((c) => c - 1);
  };

  const addAcreditacion = () => {
    setForm((f) => ({
      ...f,
      acreditaciones: [...f.acreditaciones, { tipo: "", numero: "", vencimiento: "" }],
    }));
  };

  const updateAcreditacion = (index: number, key: string, value: string) => {
    const acs = [...form.acreditaciones];
    acs[index] = { ...acs[index], [key]: value };
    set("acreditaciones", acs);
  };

  const removeAcreditacion = (index: number) => {
    set("acreditaciones", form.acreditaciones.filter((_, i) => i !== index));
  };

  const handleSave = async () => {
    if (!organizationId) return;

    if (!form.tieneODI) {
      toast.error("El trabajador no puede ser habilitado sin Charla ODI (DS 40).");
      return;
    }
    if (!form.eppEntregado) {
      toast.error("El trabajador debe recibir su EPP (DS 594).");
      return;
    }

    setLoading(true);
    try {
      const data: Omit<Trabajador, "id" | "organizationId"> = {
        rut: sanitizeRUT(form.rut).toUpperCase(),
        nombres: sanitizeString(form.nombres, 100),
        apellidos: sanitizeString(form.apellidos, 100),
        cargoId: sanitizeString(form.cargoId, 100),
        proyectoId: form.proyectoId,
        tipoContrato: form.tipoContrato,
        jornada: form.jornada,
        // AGREGADO 2026-09-03: antes no se persistía y se perdía la distribución
        // de días al crear desde el wizard (sí se guarda al crear contrato posterior).
        distribucionJornada: form.distribucionJornada,
        fechaIngreso: Timestamp.fromDate(new Date(`${form.fechaIngreso}T00:00:00`)),
        sueldoBase: Number(form.sueldoBase),
        afp: form.afp,
        prevision: form.prevision,
        mutual: form.mutual,
        estado: "activo",
        trabajoPesado: form.trabajoPesado,
        nacionalidad: form.nacionalidad === "Extranjera" ? sanitizeString(form.nacionalidadOtra, 60) : "Chilena",
        
        ...(form.nacionalidad === "Extranjera" && {
          tipoVisa: form.tipoVisa as Trabajador["tipoVisa"],
          vencimientoVisa: form.vencimientoVisa ? Timestamp.fromDate(new Date(`${form.vencimientoVisa}T00:00:00`)) : undefined,
        }),
        ...(form.fechaNacimiento && {
          fechaNacimiento: Timestamp.fromDate(new Date(`${form.fechaNacimiento}T00:00:00`)),
        }),
        ...(form.estadoCivil && { estadoCivil: form.estadoCivil }),
        ...(form.contactoNombre.trim() && {
          contactoEmergencia: {
            nombre: sanitizeString(form.contactoNombre, 100),
            telefono: sanitizeString(form.contactoTelefono, 30),
            parentesco: sanitizeString(form.contactoParentesco, 40),
          },
        }),
        ...(form.asignacionTramo && {
          asignacionFamiliar: {
            tramo: form.asignacionTramo,
            numeroCargas: Math.max(0, Number(form.numeroCargas) || 0),
          },
        }),
        ...(form.discapacidad && { discapacidad: true }),
        ...(form.prevision === "isapre" &&
          form.pactoIsapreUF.trim() !== "" && {
            valorPlanSalud: Number(form.pactoIsapreUF),
          }),

        // Confirmación administrativa de RRHH de que el contrato se firmó en
        // papel al momento del alta — ver la nota en `Trabajador.contratoFirmado`.
        // ⚠ FIX (21-ago-2026): este checkbox existía en el formulario pero
        // `handleSave` no lo incluía en el objeto persistido — se descartaba
        // en silencio.
        contratoFirmado: form.contratoFirmado,

        // Acreditaciones
        ...(form.acreditaciones.length > 0 && {
          acreditaciones: form.acreditaciones
            .filter((a) => a.tipo && a.vencimiento)
            .map((a) => ({
              tipo: sanitizeString(a.tipo, 50),
              numero: sanitizeString(a.numero, 50),
              vencimiento: Timestamp.fromDate(new Date(`${a.vencimiento}T00:00:00`)),
            })),
        }),

        // Seguridad
        seguridad: {
          tieneODI: form.tieneODI,
          fechaODI: form.fechaODI ? Timestamp.fromDate(new Date(`${form.fechaODI}T00:00:00`)) : Timestamp.now(),
          eppEntregado: form.eppEntregado,
          fechaEntregaEPP: form.fechaEPP ? Timestamp.fromDate(new Date(`${form.fechaEPP}T00:00:00`)) : Timestamp.now(),
          // ⚠ FIX (21-ago-2026): `riohsEntregado` existía en el formulario
          // (checkbox "RIOHS Entregado") pero `handleSave` no lo incluía en
          // el objeto persistido — se descartaba en silencio, igual que
          // `contratoFirmado`. Sin fecha propia en el wizard: se registra el
          // momento del alta, mismo criterio que `fechaODI`/`fechaEntregaEPP`
          // cuando no se especifica una fecha distinta.
          ...(form.riohsEntregado && {
            riohsEntregado: true,
            fechaEntregaRIOHS: Timestamp.now(),
          }),
        },
      };

      await RRHHDocumentosRepository.crearTrabajador(organizationId, data);
      toast.success("Trabajador registrado y habilitado para obra.");
      setForm(ESTADO_INICIAL);
      setCurrentStep(1);
      onSaved();
      onClose();
    } catch (error) {
      console.error("Error guardando trabajador:", error);
      toast.error("Ocurrió un error al intentar guardar el trabajador.");
    } finally {
      setLoading(false);
    }
  };

  if (!mounted) return null;

  return createPortal(
    <AnimatePresence>
      {isOpen && (
        <div className="fixed inset-0 z-[200] flex items-center justify-center p-4 sm:p-6 lg:p-8">
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.3 }}
            onClick={onClose}
            className="absolute inset-0 bg-[color-mix(in_srgb,var(--ink)_60%,transparent)] backdrop-blur-md"
          />

          <motion.div
            initial={{ opacity: 0, scale: 0.95, y: 20 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95, y: 20 }}
            transition={{ type: "spring", damping: 30, stiffness: 400, mass: 0.8 }}
            className="relative w-full max-w-5xl h-[85dvh] bg-[var(--bg-surface)] rounded-none shadow-2xl border border-[var(--border-subtle)] flex flex-col overflow-hidden"
          >
            {/* Header */}
            <div className="flex items-center justify-between px-8 py-6 bg-[var(--bg-elevated)] border-b border-[var(--border-subtle)]">
              <div className="flex items-center gap-4">
                <div className="w-12 h-12 rounded-2xl bg-[var(--primary)]/10 text-[var(--primary)] flex items-center justify-center shadow-inner border border-[var(--primary)]/20">
                  <UserPlus size={22} strokeWidth={2.5} />
                </div>
                <div>
                  <h2 className="text-xl font-black font-sora tracking-tight text-[var(--text-primary)]">
                    Alta de Trabajador
                  </h2>
                  <p className="text-[13px] font-medium text-[var(--text-secondary)] mt-0.5">
                    Proceso de habilitación guiado y cumplimiento normativo
                  </p>
                </div>
              </div>
              <button onClick={onClose} className="p-2 text-[var(--text-muted)] hover:text-[var(--status-error)] rounded-xl transition-all">
                <X size={20} />
              </button>
            </div>

            {/* Steps Progress */}
            <div className="px-8 py-4 bg-[var(--bg-surface)] border-b border-[var(--border-subtle)]">
              <div className="flex items-center justify-between">
                {STEPS.map((step, index) => {
                  const Icon = step.icon;
                  const isActive = currentStep === step.id;
                  const isPast = currentStep > step.id;
                  return (
                    <div key={step.id} className="flex items-center">
                      <div className={`flex flex-col items-center gap-2 ${isActive ? "opacity-100" : isPast ? "opacity-70" : "opacity-40"}`}>
                        <div className={`w-10 h-10 rounded-full flex items-center justify-center border-2 transition-colors duration-300 ${isActive ? "bg-[var(--primary)] border-[var(--primary)] text-[var(--bg-surface)]" : isPast ? "bg-[var(--primary)]/20 border-[var(--primary)] text-[var(--primary)]" : "bg-[var(--bg-muted)] border-[var(--border-subtle)] text-[var(--text-muted)]"}`}>
                          {isPast ? <CheckCircle2 size={18} /> : <Icon size={18} />}
                        </div>
                        <span className="text-[11px] font-bold uppercase tracking-wider">{step.title}</span>
                      </div>
                      {index < STEPS.length - 1 && (
                        <div className={`w-12 sm:w-24 h-0.5 mx-2 rounded-full ${isPast ? "bg-[var(--primary)]/50" : "bg-[var(--border-subtle)]"}`} />
                      )}
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Form Content */}
            <div className="flex-1 overflow-y-auto p-8 relative">
              <AnimatePresence mode="wait">
                <motion.div
                  key={currentStep}
                  initial={{ opacity: 0, x: 20 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={{ opacity: 0, x: -20 }}
                  transition={{ duration: 0.2 }}
                  className="space-y-8"
                >
                  {/* PASO 1 */}
                  {currentStep === 1 && (
                    <div className="space-y-8">
                      <div>
                        <h3 className="text-lg font-bold">Datos Personales y Migratorios</h3>
                        <p className="text-sm text-[var(--text-secondary)]">Identificación legal para LRE y Previred.</p>
                      </div>
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                        <div>
                          <label className="block text-[13px] font-bold text-[var(--text-secondary)] mb-2">RUT / Pasaporte</label>
                          <input
                            type="text"
                            value={form.rut}
                            onChange={(e) => set("rut", e.target.value)}
                            placeholder="12.345.678-9"
                            className="w-full bg-[var(--bg-muted)] border border-[var(--border-subtle)] rounded-xl px-4 py-3 text-sm focus:outline-none focus:border-[var(--primary)]"
                          />
                        </div>
                        <div>
                          <label className="block text-[13px] font-bold text-[var(--text-secondary)] mb-2">Nombres</label>
                          <input
                            type="text"
                            value={form.nombres}
                            onChange={(e) => set("nombres", e.target.value)}
                            className="w-full bg-[var(--bg-muted)] border border-[var(--border-subtle)] rounded-xl px-4 py-3 text-sm focus:outline-none focus:border-[var(--primary)]"
                          />
                        </div>
                        <div>
                          <label className="block text-[13px] font-bold text-[var(--text-secondary)] mb-2">Apellidos</label>
                          <input
                            type="text"
                            value={form.apellidos}
                            onChange={(e) => set("apellidos", e.target.value)}
                            className="w-full bg-[var(--bg-muted)] border border-[var(--border-subtle)] rounded-xl px-4 py-3 text-sm focus:outline-none focus:border-[var(--primary)]"
                          />
                        </div>
                        <div>
                          <label className="block text-[13px] font-bold text-[var(--text-secondary)] mb-2">Nacionalidad</label>
                          <select
                            value={form.nacionalidad}
                            onChange={(e) => set("nacionalidad", e.target.value)}
                            className="w-full bg-[var(--bg-muted)] border border-[var(--border-subtle)] rounded-xl px-4 py-3 text-sm focus:outline-none focus:border-[var(--primary)]"
                          >
                            <option value="Chilena">Chilena</option>
                            <option value="Extranjera">Extranjera</option>
                          </select>
                        </div>
                        <div>
                          <label className="block text-[13px] font-bold text-[var(--text-secondary)] mb-2">Fecha Nacimiento</label>
                          <input
                            type="date"
                            value={form.fechaNacimiento}
                            onChange={(e) => set("fechaNacimiento", e.target.value)}
                            className="w-full bg-[var(--bg-muted)] border border-[var(--border-subtle)] rounded-xl px-4 py-3 text-sm focus:outline-none focus:border-[var(--primary)]"
                          />
                        </div>
                        {form.nacionalidad === "Extranjera" && (
                          <>
                            <div className="col-span-full border-t border-[var(--border-subtle)] pt-6 mt-2">
                              <h4 className="text-sm font-bold text-[var(--status-warning)] flex items-center gap-2 mb-4">
                                <AlertCircle size={16} /> Filtro Migratorio Requerido
                              </h4>
                              <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                                <div>
                                  <label className="block text-[13px] font-bold text-[var(--text-secondary)] mb-2">Especifique País</label>
                                  <input
                                    type="text"
                                    value={form.nacionalidadOtra}
                                    onChange={(e) => set("nacionalidadOtra", e.target.value)}
                                    placeholder="Ej: Peruana, Colombiana..."
                                    className="w-full bg-[var(--bg-muted)] border border-[var(--border-subtle)] rounded-xl px-4 py-3 text-sm focus:outline-none focus:border-[var(--primary)]"
                                  />
                                </div>
                                <div>
                                  <label className="block text-[13px] font-bold text-[var(--text-secondary)] mb-2">Tipo de Visa</label>
                                  <select
                                    value={form.tipoVisa}
                                    onChange={(e) => set("tipoVisa", e.target.value)}
                                    className="w-full bg-[var(--bg-muted)] border border-[var(--border-subtle)] rounded-xl px-4 py-3 text-sm focus:outline-none focus:border-[var(--primary)]"
                                  >
                                    <option value="">Seleccionar...</option>
                                    <option value="Definitiva">Definitiva</option>
                                    <option value="Sujeta a Contrato">Sujeta a Contrato</option>
                                    <option value="Temporaria">Temporaria</option>
                                    <option value="Refugio">Refugio</option>
                                  </select>
                                </div>
                                <div>
                                  <label className="block text-[13px] font-bold text-[var(--text-secondary)] mb-2">Vencimiento Visa *</label>
                                  <input
                                    type="date"
                                    value={form.vencimientoVisa}
                                    onChange={(e) => set("vencimientoVisa", e.target.value)}
                                    className="w-full bg-[var(--bg-muted)] border border-[var(--border-subtle)] rounded-xl px-4 py-3 text-sm focus:outline-none focus:border-[var(--primary)]"
                                  />
                                </div>
                              </div>
                            </div>
                          </>
                        )}
                      </div>
                    </div>
                  )}

                  {/* PASO 2 */}
                  {currentStep === 2 && (
                    <div className="space-y-8">
                      <div>
                        <h3 className="text-lg font-bold">Relación Laboral</h3>
                        <p className="text-sm text-[var(--text-secondary)]">Asignación de proyecto, cargo y remuneración base.</p>
                      </div>
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                        <div>
                          <label className="block text-[13px] font-bold text-[var(--text-secondary)] mb-2">Obra / Proyecto</label>
                          <select
                            value={form.proyectoId}
                            onChange={(e) => set("proyectoId", e.target.value)}
                            className="w-full bg-[var(--bg-muted)] border border-[var(--border-subtle)] rounded-xl px-4 py-3 text-sm focus:outline-none focus:border-[var(--primary)]"
                          >
                            <option value="">Seleccione Obra</option>
                            {proyectos.map((p) => (
                              <option key={p.id} value={p.id}>{p.nombre}</option>
                            ))}
                          </select>
                        </div>
                        <div>
                          <label className="block text-[13px] font-bold text-[var(--text-secondary)] mb-2">Cargo / Oficio</label>
                          <input
                            type="text"
                            value={form.cargoId}
                            onChange={(e) => set("cargoId", e.target.value)}
                            placeholder="Ej: Albañil, Maestro..."
                            className="w-full bg-[var(--bg-muted)] border border-[var(--border-subtle)] rounded-xl px-4 py-3 text-sm focus:outline-none focus:border-[var(--primary)]"
                          />
                        </div>
                        <div>
                          <label className="block text-[13px] font-bold text-[var(--text-secondary)] mb-2">Fecha Ingreso</label>
                          <input
                            type="date"
                            value={form.fechaIngreso}
                            onChange={(e) => set("fechaIngreso", e.target.value)}
                            className="w-full bg-[var(--bg-muted)] border border-[var(--border-subtle)] rounded-xl px-4 py-3 text-sm focus:outline-none focus:border-[var(--primary)]"
                          />
                        </div>
                        <div>
                          <label className="block text-[13px] font-bold text-[var(--text-secondary)] mb-2">Tipo Contrato</label>
                          <select
                            value={form.tipoContrato}
                            onChange={(e) => set("tipoContrato", e.target.value as any)}
                            className="w-full bg-[var(--bg-muted)] border border-[var(--border-subtle)] rounded-xl px-4 py-3 text-sm focus:outline-none focus:border-[var(--primary)]"
                          >
                            <option value="indefinido">Indefinido</option>
                            <option value="plazo_fijo">Plazo Fijo</option>
                            <option value="por_faena">Por Obra o Faena</option>
                          </select>
                        </div>
                        <div>
                          <label className="block text-[13px] font-bold text-[var(--text-secondary)] mb-2">Jornada</label>
                          <select
                            value={form.jornada}
                            onChange={(e) => set("jornada", e.target.value as any)}
                            className="w-full bg-[var(--bg-muted)] border border-[var(--border-subtle)] rounded-xl px-4 py-3 text-sm focus:outline-none focus:border-[var(--primary)]"
                          >
                            <option value="ordinaria">Ordinaria (42 hrs — Ley 21.561)</option>
                            <option value="turno">Turnos Excepcionales</option>
                            <option value="art22">Art. 22 (Sin límite horario)</option>
                          </select>
                        </div>
                        <div>
                          <label className="block text-[13px] font-bold text-[var(--text-secondary)] mb-2">Distribución Semanal</label>
                          <select
                            value={form.distribucionJornada}
                            onChange={(e) => set("distribucionJornada", e.target.value as any)}
                            className="w-full bg-[var(--bg-muted)] border border-[var(--border-subtle)] rounded-xl px-4 py-3 text-sm focus:outline-none focus:border-[var(--primary)]"
                          >
                            <option value="lunes_a_viernes">Lunes a Viernes (8,4 h/día)</option>
                            <option value="lunes_a_sabado">Lunes a Sábado (7,0 h/día)</option>
                            <option value="turnos">Sistema de Turnos</option>
                          </select>
                          <p className="text-[10px] text-[var(--text-muted)] mt-1">Determina el umbral de horas extra por día. En construcción lo habitual es L-S.</p>
                        </div>
                        <div>
                          <label className="block text-[13px] font-bold text-[var(--text-secondary)] mb-2">Sueldo Base ($)</label>
                          <input
                            type="number"
                            value={form.sueldoBase}
                            onChange={(e) => set("sueldoBase", e.target.value)}
                            placeholder="500000"
                            className="w-full bg-[var(--bg-muted)] border border-[var(--border-subtle)] rounded-xl px-4 py-3 text-sm focus:outline-none focus:border-[var(--primary)] font-mono"
                          />
                        </div>
                      </div>
                    </div>
                  )}

                  {/* PASO 3 */}
                  {currentStep === 3 && (
                    <div className="space-y-8">
                      <div>
                        <h3 className="text-lg font-bold">Matriz Previsional</h3>
                        <p className="text-sm text-[var(--text-secondary)]">Datos para liquidaciones y archivo Previred 105 campos.</p>
                      </div>
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                        <div>
                          <label className="block text-[13px] font-bold text-[var(--text-secondary)] mb-2">AFP</label>
                          <select
                            value={form.afp}
                            onChange={(e) => set("afp", e.target.value)}
                            className="w-full bg-[var(--bg-muted)] border border-[var(--border-subtle)] rounded-xl px-4 py-3 text-sm focus:outline-none focus:border-[var(--primary)]"
                          >
                            {AFPS.map((afp) => (
                              <option key={afp} value={afp}>{afp}</option>
                            ))}
                          </select>
                        </div>
                        <div className="flex items-end pb-2">
                          <label className="flex items-center gap-3 cursor-pointer">
                            <input
                              type="checkbox"
                              checked={form.trabajoPesado}
                              onChange={(e) => set("trabajoPesado", e.target.checked)}
                              className="w-5 h-5 rounded border-[var(--border-subtle)] text-[var(--primary)] focus:ring-[var(--primary)]"
                            />
                            <div>
                              <span className="text-[13px] font-bold text-[var(--text-primary)] block">Aplica Trabajo Pesado (DS 71)</span>
                              <span className="text-[11px] text-[var(--text-secondary)]">Activa sobretasa de cotización.</span>
                            </div>
                          </label>
                        </div>
                        <div>
                          <label className="block text-[13px] font-bold text-[var(--text-secondary)] mb-2">Previsión Salud</label>
                          <select
                            value={form.prevision}
                            onChange={(e) => set("prevision", e.target.value as any)}
                            className="w-full bg-[var(--bg-muted)] border border-[var(--border-subtle)] rounded-xl px-4 py-3 text-sm focus:outline-none focus:border-[var(--primary)]"
                          >
                            <option value="fonasa">FONASA (7%)</option>
                            <option value="isapre">ISAPRE</option>
                          </select>
                        </div>
                        {form.prevision === "isapre" && (
                          <div>
                            <label className="block text-[13px] font-bold text-[var(--text-secondary)] mb-2">Monto Pactado ISAPRE (UF)</label>
                            <input
                              type="number"
                              step="0.01"
                              value={form.pactoIsapreUF}
                              onChange={(e) => set("pactoIsapreUF", e.target.value)}
                              placeholder="Ej: 2.5"
                              className="w-full bg-[var(--bg-muted)] border border-[var(--border-subtle)] rounded-xl px-4 py-3 text-sm focus:outline-none focus:border-[var(--primary)] font-mono"
                            />
                          </div>
                        )}
                        <div>
                          <label className="block text-[13px] font-bold text-[var(--text-secondary)] mb-2">Mutualidad</label>
                          <select
                            value={form.mutual}
                            onChange={(e) => set("mutual", e.target.value as any)}
                            className="w-full bg-[var(--bg-muted)] border border-[var(--border-subtle)] rounded-xl px-4 py-3 text-sm focus:outline-none focus:border-[var(--primary)]"
                          >
                            {MUTUALES.map((m) => (
                              <option key={m} value={m}>{m.toUpperCase()}</option>
                            ))}
                          </select>
                        </div>
                        <div className="grid grid-cols-2 gap-4">
                          <div>
                            <label className="block text-[13px] font-bold text-[var(--text-secondary)] mb-2">Tramo Asignación</label>
                            <select
                              value={form.asignacionTramo}
                              onChange={(e) => set("asignacionTramo", e.target.value as any)}
                              className="w-full bg-[var(--bg-muted)] border border-[var(--border-subtle)] rounded-xl px-4 py-3 text-sm focus:outline-none focus:border-[var(--primary)]"
                            >
                              <option value="">Ninguno</option>
                              <option value="A">Tramo A</option>
                              <option value="B">Tramo B</option>
                              <option value="C">Tramo C</option>
                              <option value="D">Tramo D</option>
                            </select>
                          </div>
                          <div>
                            <label className="block text-[13px] font-bold text-[var(--text-secondary)] mb-2">Cargas</label>
                            <input
                              type="number"
                              value={form.numeroCargas}
                              onChange={(e) => set("numeroCargas", e.target.value)}
                              min="0"
                              className="w-full bg-[var(--bg-muted)] border border-[var(--border-subtle)] rounded-xl px-4 py-3 text-sm focus:outline-none focus:border-[var(--primary)]"
                            />
                          </div>
                        </div>
                      </div>
                    </div>
                  )}

                  {/* PASO 4 */}
                  {currentStep === 4 && (
                    <div className="space-y-8">
                      <div>
                        <h3 className="text-lg font-bold">Acreditaciones Técnicas</h3>
                        <p className="text-sm text-[var(--text-secondary)]">Registra credenciales SEC, SISS, Licencias de Conducir y certificaciones críticas para bloquear asignaciones indebidas.</p>
                      </div>

                      <div className="space-y-4">
                        {form.acreditaciones.map((ac, index) => (
                          <div key={index} className="flex flex-wrap md:flex-nowrap gap-4 items-end bg-[var(--bg-muted)] p-4 rounded-xl border border-[var(--border-subtle)]">
                            <div className="flex-1 min-w-[min(200px,100%)]">
                              <label className="block text-[11px] font-bold text-[var(--text-secondary)] mb-1">Tipo de Acreditación</label>
                              <select
                                value={ac.tipo}
                                onChange={(e) => updateAcreditacion(index, "tipo", e.target.value)}
                                className="w-full bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-[var(--primary)]"
                              >
                                <option value="">Seleccionar...</option>
                                <option value="SEC Clase A">SEC Clase A (Alta Tensión)</option>
                                <option value="SEC Clase B">SEC Clase B (Baja Tensión)</option>
                                <option value="SEC Gas">SEC Gas</option>
                                <option value="SISS">SISS Sanitario</option>
                                <option value="Licencia D">Licencia Clase D (Maquinaria)</option>
                                <option value="Operador Grúa">Certificado Operador Grúa</option>
                                <option value="Otro">Otro</option>
                              </select>
                            </div>
                            <div className="flex-1 min-w-[150px]">
                              <label className="block text-[11px] font-bold text-[var(--text-secondary)] mb-1">N° Folio/Licencia</label>
                              <input
                                type="text"
                                value={ac.numero}
                                onChange={(e) => updateAcreditacion(index, "numero", e.target.value)}
                                className="w-full bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-[var(--primary)]"
                              />
                            </div>
                            <div className="flex-1 min-w-[150px]">
                              <label className="block text-[11px] font-bold text-[var(--text-secondary)] mb-1">Vencimiento</label>
                              <input
                                type="date"
                                value={ac.vencimiento}
                                onChange={(e) => updateAcreditacion(index, "vencimiento", e.target.value)}
                                className="w-full bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-[var(--primary)]"
                              />
                            </div>
                            <button
                              type="button"
                              onClick={() => removeAcreditacion(index)}
                              className="p-2 text-[var(--status-error)] bg-[color-mix(in_srgb,var(--status-error)_10%,transparent)] hover:bg-[color-mix(in_srgb,var(--status-error)_20%,transparent)] rounded-lg mb-[2px]"
                            >
                              <X size={18} />
                            </button>
                          </div>
                        ))}

                        <button
                          type="button"
                          onClick={addAcreditacion}
                          className="flex items-center gap-2 text-sm font-bold text-[var(--primary)] hover:bg-[var(--primary)]/10 px-4 py-3 rounded-xl border border-dashed border-[var(--primary)]/30 w-full justify-center transition-colors"
                        >
                          + Agregar Acreditación
                        </button>
                      </div>
                    </div>
                  )}

                  {/* PASO 5 */}
                  {currentStep === 5 && (
                    <div className="space-y-8">
                      <div>
                        <h3 className="text-lg font-bold text-[var(--status-error)] flex items-center gap-2">
                          <ShieldCheck /> Habilitación Faena y Cierre Legal
                        </h3>
                        <p className="text-sm text-[var(--text-secondary)] mt-1">
                          Sin estos requisitos, el trabajador será creado pero <strong className="text-[var(--status-error)]">bloqueado</strong> para ingresar a faena y marcar asistencia.
                        </p>
                      </div>

                      <div className="space-y-6">
                        <div className="bg-[color-mix(in_srgb,var(--status-error)_5%,transparent)] border border-[color-mix(in_srgb,var(--status-error)_20%,transparent)] p-5 rounded-2xl">
                          <label className="flex items-start gap-4 cursor-pointer">
                            <input
                              type="checkbox"
                              checked={form.contratoFirmado}
                              onChange={(e) => set("contratoFirmado", e.target.checked)}
                              className="mt-1 w-5 h-5 rounded border-[color-mix(in_srgb,var(--status-error)_30%,transparent)] text-[var(--status-error)] focus:ring-[var(--status-error)]"
                            />
                            <div className="flex-1">
                              <span className="text-[14px] font-bold text-[var(--text-primary)] block">Contrato Firmado</span>
                              <span className="text-[12px] text-[var(--text-secondary)]">
                                Confirmo que el trabajador ha firmado su contrato de trabajo.
                              </span>
                            </div>
                          </label>
                        </div>

                        <div className="bg-[var(--bg-muted)] border border-[var(--border-subtle)] p-5 rounded-2xl grid grid-cols-1 md:grid-cols-2 gap-4">
                          <label className="flex items-start gap-4 cursor-pointer">
                            <input
                              type="checkbox"
                              checked={form.tieneODI}
                              onChange={(e) => set("tieneODI", e.target.checked)}
                              className="mt-1 w-5 h-5 rounded border-[var(--border-subtle)] text-[var(--primary)] focus:ring-[var(--primary)]"
                            />
                            <div className="flex-1">
                              <span className="text-[14px] font-bold text-[var(--text-primary)] block">Charla ODI Obligatoria (DS 40)</span>
                              <span className="text-[12px] text-[var(--text-secondary)]">
                                Obligación de informar los riesgos laborales.
                              </span>
                            </div>
                          </label>
                          {form.tieneODI && (
                            <input
                              type="date"
                              value={form.fechaODI}
                              onChange={(e) => set("fechaODI", e.target.value)}
                              className="w-full bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-xl px-4 py-2 text-sm"
                            />
                          )}
                        </div>

                        <div className="bg-[var(--bg-muted)] border border-[var(--border-subtle)] p-5 rounded-2xl grid grid-cols-1 md:grid-cols-2 gap-4">
                          <label className="flex items-start gap-4 cursor-pointer">
                            <input
                              type="checkbox"
                              checked={form.eppEntregado}
                              onChange={(e) => set("eppEntregado", e.target.checked)}
                              className="mt-1 w-5 h-5 rounded border-[var(--border-subtle)] text-[var(--primary)] focus:ring-[var(--primary)]"
                            />
                            <div className="flex-1">
                              <span className="text-[14px] font-bold text-[var(--text-primary)] block">Entrega de EPP (DS 594)</span>
                              <span className="text-[12px] text-[var(--text-secondary)]">
                                Registro de entrega de Equipos de Protección Personal.
                              </span>
                            </div>
                          </label>
                          {form.eppEntregado && (
                            <input
                              type="date"
                              value={form.fechaEPP}
                              onChange={(e) => set("fechaEPP", e.target.value)}
                              className="w-full bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-xl px-4 py-2 text-sm"
                            />
                          )}
                        </div>

                        <div className="bg-[var(--bg-muted)] border border-[var(--border-subtle)] p-5 rounded-2xl">
                          <label className="flex items-start gap-4 cursor-pointer">
                            <input
                              type="checkbox"
                              checked={form.riohsEntregado}
                              onChange={(e) => set("riohsEntregado", e.target.checked)}
                              className="mt-1 w-5 h-5 rounded border-[var(--border-subtle)] text-[var(--primary)] focus:ring-[var(--primary)]"
                            />
                            <div className="flex-1">
                              <span className="text-[14px] font-bold text-[var(--text-primary)] block">RIOHS Entregado</span>
                              <span className="text-[12px] text-[var(--text-secondary)]">
                                Reglamento Interno de Orden, Higiene y Seguridad entregado al trabajador.
                              </span>
                            </div>
                          </label>
                        </div>
                      </div>
                    </div>
                  )}
                </motion.div>
              </AnimatePresence>
            </div>

            {/* Footer Actions */}
            <div className="px-8 py-5 bg-[var(--bg-elevated)] border-t border-[var(--border-subtle)] flex items-center justify-between">
              {currentStep > 1 ? (
                <button
                  type="button"
                  onClick={prevStep}
                  className="px-6 py-3 rounded-xl font-bold text-[13px] bg-[var(--bg-muted)] text-[var(--text-primary)] hover:bg-[var(--bg-surface)] transition-all flex items-center gap-2"
                >
                  <ChevronLeft size={16} /> Volver
                </button>
              ) : (
                <div /> // Spacer
              )}

              {currentStep < 5 ? (
                <button
                  type="button"
                  onClick={nextStep}
                  className="px-8 py-3 rounded-xl font-bold text-[13px] bg-[var(--primary)] text-[var(--bg-surface)] hover:opacity-90 transition-all flex items-center gap-2 shadow-lg shadow-[var(--primary)]/20"
                >
                  Siguiente <ChevronRight size={16} />
                </button>
              ) : (
                <button
                  type="button"
                  onClick={handleSave}
                  disabled={loading || !form.tieneODI || !form.eppEntregado}
                  className="px-8 py-3 rounded-xl font-bold text-[13px] bg-[var(--status-success)] text-[var(--bg-surface)] hover:brightness-110 disabled:opacity-50 disabled:cursor-not-allowed transition-all flex items-center gap-2 shadow-lg shadow-[color:color-mix(in_srgb,var(--status-success)_20%,transparent)]"
                >
                  {loading ? (
                    <span className="animate-pulse">Guardando...</span>
                  ) : (
                    <>
                      <Save size={16} /> Habilitar Trabajador
                    </>
                  )}
                </button>
              )}
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>,
    document.body
  );
}
