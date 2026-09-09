"use client";

import React, { useState, useEffect, useCallback } from "react";
import { Calendar as CalendarIcon, CheckCircle2, XCircle, Clock, Save, FileText, BriefcaseMedical, Baby, Palmtree, RefreshCw, AlertTriangle } from "lucide-react";
import { toast } from "sonner";
import { useProyectoActivo } from "@/hooks/useProyectoActivo";
import { rrhhDocumentosApplicationService as RRHHDocumentosService } from "@/lib/services/rrhhDocumentosApplicationService";
import { motion, AnimatePresence } from "framer-motion";

export default function VacacionesPage() {
  const { proyectoId } = useProyectoActivo();
  const [solicitudes, setSolicitudes] = useState<any[]>([]);
  const [cargando, setCargando] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [confirmDialog, setConfirmDialog] = useState<{
    isOpen: boolean;
    title: string;
    message: string;
    action: () => Promise<void>;
    type: "approve" | "reject";
  }>({
    isOpen: false,
    title: "",
    message: "",
    action: async () => {},
    type: "approve",
  });

  const cargarSolicitudes = useCallback(async () => {
    if (!proyectoId) return;
    setCargando(true);
    try {
      const data = await RRHHDocumentosService.listVacaciones(proyectoId);
      
      const ordenadas = data.sort((a: any, b: any) => {
        const timeA = a.createdAt?.seconds || 0;
        const timeB = b.createdAt?.seconds || 0;
        return timeB - timeA;
      });

      setSolicitudes(ordenadas);
    } catch (error) {
      console.error("Error cargando vacaciones:", error);
      toast.error("No se pudieron cargar las solicitudes.");
    } finally {
      setCargando(false);
    }
  }, [proyectoId]);

  useEffect(() => {
    cargarSolicitudes();
  }, [cargarSolicitudes]);

  const confirmAction = (title: string, message: string, action: () => Promise<void>, type: "approve" | "reject") => {
    setConfirmDialog({
      isOpen: true,
      title,
      message,
      action,
      type,
    });
  };

  const handleAprobar = async (id: string) => {
    if (!proyectoId) return;
    
    confirmAction(
      "Aprobar Solicitud",
      "¿Seguro que deseas aprobar esta solicitud? Se descontarán los días del saldo del trabajador.",
      async () => {
        try {
          const { auth } = await import("@/lib/firebase");
          const user = auth.currentUser;
          if (!user) throw new Error("No autenticado");
          const token = await user.getIdToken();

          const res = await fetch(`/api/rrhh/vacaciones/${id}/aprobar`, {
            method: "POST",
            headers: {
              "Authorization": `Bearer ${token}`,
              "Content-Type": "application/json"
            }
          });
          
          const data = await res.json();
          if (!res.ok) throw new Error(data.error || "Error al aprobar la solicitud");

          toast.success(data.mensaje || "Solicitud aprobada correctamente.");
          cargarSolicitudes(); 
        } catch (error: any) {
          console.error(error);
          toast.error(error.message || "Error al aprobar la solicitud.");
        }
      },
      "approve"
    );
  };

  const handleRechazar = async (id: string) => {
    if (!proyectoId) return;

    confirmAction(
      "Rechazar Solicitud",
      "¿Seguro que deseas RECHAZAR esta solicitud?",
      async () => {
        try {
          await RRHHDocumentosService.actualizarEstadoVacaciones(id, "Rechazado");
          toast.error("Solicitud rechazada.");
          cargarSolicitudes(); 
        } catch (error) {
          console.error(error);
          toast.error("Error al rechazar la solicitud.");
        }
      },
      "reject"
    );
  };

  const getTipoIcon = (tipo: string) => {
    const t = tipo?.toLowerCase() || "";
    if (t.includes("vacaciones") || t.includes("feriado legal")) return <Palmtree size={18} className="text-emerald-500" />;
    if (t.includes("fallecimiento") || t.includes("médico") || t.includes("enfermedad")) return <BriefcaseMedical size={18} className="text-zinc-500" />;
    if (t.includes("goce")) return <Clock size={18} className="text-amber-500" />;
    if (t.includes("nacimiento")) return <Baby size={18} className="text-blue-500" />;
    return <FileText size={18} className="text-indigo-500" />;
  };

  const enVacaciones = solicitudes.filter(s => s.estado === "Aprobado" || s.estado === "Aprobada").length;
  const pendientes = solicitudes.filter(s => s.estado === "Pendiente").length;

  return (
    <div 
      className="min-h-screen p-4 md:p-8 font-sans transition-colors duration-200"
      style={{ backgroundColor: 'var(--bg-surface)' }}
    >
      <motion.div 
        className="max-w-7xl mx-auto space-y-6"
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.3 }}
      >
        
        {/* Header */}
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 mb-2">
              <span className="px-3 py-1 bg-emerald-100 dark:bg-emerald-900/40 text-emerald-800 dark:text-emerald-400 text-xs font-bold rounded-full border border-emerald-200 dark:border-emerald-800">
                Art. 67 (Código del Trabajo)
              </span>
            </div>
            <h1 className="text-3xl font-black tracking-tight" style={{ color: 'var(--text-primary)' }}>
              Vacaciones y Permisos
            </h1>
            <p className="mt-1" style={{ color: 'var(--text-secondary)' }}>
              Gestión de Feriado Legal (15 días hábiles al año) y Permisos Especiales de los trabajadores.
            </p>
          </div>
          
          <div className="flex items-center gap-3">
            <button 
              onClick={cargarSolicitudes}
              className="flex items-center gap-2 px-4 py-2.5 rounded-xl shadow-sm transition-colors border"
              style={{ backgroundColor: 'var(--bg-elevated)', borderColor: 'var(--border-color)', color: 'var(--text-primary)' }}
            >
              <RefreshCw size={18} className={cargando ? "animate-spin" : ""} />
            </button>
            <button 
              onClick={() => setModalOpen(true)}
              className="flex items-center gap-2 px-6 py-2.5 font-bold rounded-xl shadow-sm transition-transform"
              style={{ backgroundColor: 'var(--text-primary)', color: 'var(--bg-surface)' }}
            >
              <CalendarIcon size={18} />
              Nueva Solicitud
            </button>
          </div>
        </div>

        {/* KPIs */}
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
          <div 
            className="p-5 rounded-2xl border shadow-sm flex flex-col"
            style={{ backgroundColor: 'var(--bg-elevated)', borderColor: 'var(--border-color)' }}
          >
            <span className="text-sm font-bold uppercase tracking-wider mb-2" style={{ color: 'var(--text-secondary)' }}>Trabajadores Aprobados</span>
            <span className="text-3xl font-black text-emerald-600 dark:text-emerald-400">{enVacaciones}</span>
            <span className="text-xs mt-2" style={{ color: 'var(--text-secondary)' }}>Histórico de aprobados</span>
          </div>
          <div 
            className="p-5 rounded-2xl border shadow-sm flex flex-col"
            style={{ backgroundColor: 'var(--bg-elevated)', borderColor: 'var(--border-color)' }}
          >
            <span className="text-sm font-bold uppercase tracking-wider mb-2" style={{ color: 'var(--text-secondary)' }}>Solicitudes Pendientes</span>
            <span className="text-3xl font-black text-amber-600 dark:text-amber-400">{pendientes}</span>
            <span className="text-xs mt-2" style={{ color: 'var(--text-secondary)' }}>Esperando revisión de RRHH</span>
          </div>
          <div 
            className="p-5 rounded-2xl border shadow-sm flex flex-col md:col-span-2 justify-center"
            style={{ backgroundColor: 'var(--bg-elevated)', borderColor: 'var(--border-color)' }}
          >
            <div className="flex items-start gap-4">
              <div className="p-3 bg-blue-50 dark:bg-blue-900/20 rounded-xl text-blue-600 dark:text-blue-400">
                <FileText size={24} />
              </div>
              <div>
                <h4 className="font-bold" style={{ color: 'var(--text-primary)' }}>Alerta de Feriado Progresivo</h4>
                <p className="text-sm mt-1" style={{ color: 'var(--text-secondary)' }}>Revisa periódicamente el saldo de los trabajadores para evitar que acumulen más de 2 períodos de vacaciones (30 días). Según la DT, se debe acordar su uso para evitar contingencias.</p>
              </div>
            </div>
          </div>
        </div>

        {/* Tabla Solicitudes */}
        <div 
          className="border rounded-2xl shadow-sm overflow-hidden"
          style={{ backgroundColor: 'var(--bg-elevated)', borderColor: 'var(--border-color)' }}
        >
          <div 
            className="p-5 border-b"
            style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-color)' }}
          >
            <h2 className="font-bold" style={{ color: 'var(--text-primary)' }}>Bandeja de Solicitudes</h2>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b" style={{ borderColor: 'var(--border-color)' }}>
                  <th className="px-6 py-4 text-xs font-bold uppercase tracking-wider" style={{ color: 'var(--text-secondary)' }}>Trabajador</th>
                  <th className="px-6 py-4 text-xs font-bold uppercase tracking-wider" style={{ color: 'var(--text-secondary)' }}>Tipo de Permiso</th>
                  <th className="px-6 py-4 text-xs font-bold uppercase tracking-wider text-center" style={{ color: 'var(--text-secondary)' }}>Días</th>
                  <th className="px-6 py-4 text-xs font-bold uppercase tracking-wider text-center" style={{ color: 'var(--text-secondary)' }}>Fechas</th>
                  <th className="px-6 py-4 text-xs font-bold uppercase tracking-wider" style={{ color: 'var(--text-secondary)' }}>Observaciones</th>
                  <th className="px-6 py-4 text-xs font-bold uppercase tracking-wider text-center" style={{ color: 'var(--text-secondary)' }}>Estado</th>
                  <th className="px-6 py-4 text-xs font-bold uppercase tracking-wider text-right" style={{ color: 'var(--text-secondary)' }}>Acciones</th>
                </tr>
              </thead>
              <tbody className="divide-y" style={{ borderColor: 'var(--border-color)' }}>
                {cargando ? (
                  <tr>
                    <td colSpan={7} className="px-6 py-12 text-center font-medium" style={{ color: 'var(--text-secondary)' }}>Cargando solicitudes...</td>
                  </tr>
                ) : solicitudes.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="px-6 py-12 text-center font-medium" style={{ color: 'var(--text-secondary)' }}>No hay solicitudes registradas.</td>
                  </tr>
                ) : (
                  solicitudes.map((s) => (
                    <tr key={s.id} className="hover:bg-zinc-50 dark:hover:bg-zinc-800/20 transition-colors">
                      <td className="px-6 py-4 whitespace-nowrap">
                        <p className="font-bold" style={{ color: 'var(--text-primary)' }}>{s.trabajadorNombre}</p>
                        <p className="text-xs font-mono" style={{ color: 'var(--text-secondary)' }}>{s.trabajadorRut}</p>
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap">
                        <div className="flex items-center gap-2">
                          {getTipoIcon(s.tipo)}
                          <span className="font-medium" style={{ color: 'var(--text-primary)' }}>{s.tipo || "Feriado Legal (Vacaciones)"}</span>
                        </div>
                      </td>
                      <td className="px-6 py-4 text-center font-black whitespace-nowrap" style={{ color: 'var(--text-primary)' }}>
                        {s.diasHabiles || s.dias}
                      </td>
                      <td className="px-6 py-4 text-center whitespace-nowrap">
                        <p className="text-sm font-mono" style={{ color: 'var(--text-secondary)' }}>
                          {typeof s.fechaInicio === "string" ? s.fechaInicio : s.fechaInicio?.toDate ? s.fechaInicio.toDate().toLocaleDateString("es-CL") : "-"}
                        </p>
                        <p className="text-xs" style={{ color: 'var(--text-secondary)' }}>
                          al {typeof s.fechaFin === "string" ? s.fechaFin : s.fechaFin?.toDate ? s.fechaFin.toDate().toLocaleDateString("es-CL") : "-"}
                        </p>
                      </td>
                      <td className="px-6 py-4">
                        <p className="text-sm line-clamp-2 max-w-xs" style={{ color: 'var(--text-secondary)' }} title={s.observaciones}>
                          {s.observaciones || "-"}
                        </p>
                      </td>
                      <td className="px-6 py-4 text-center whitespace-nowrap">
                        {s.estado === "Pendiente" && <span className="px-3 py-1 bg-amber-100 text-amber-800 text-xs font-bold rounded-full dark:bg-amber-900/30 dark:text-amber-400">Pendiente</span>}
                        {s.estado === "Aprobado" && <span className="px-3 py-1 bg-emerald-100 text-emerald-800 text-xs font-bold rounded-full dark:bg-emerald-900/30 dark:text-emerald-400">Aprobado</span>}
                        {s.estado === "Rechazado" && <span className="px-3 py-1 bg-red-100 text-red-800 text-xs font-bold rounded-full dark:bg-red-900/30 dark:text-red-400">Rechazado</span>}
                      </td>
                      <td className="px-6 py-4 text-right whitespace-nowrap">
                        {s.estado === "Pendiente" ? (
                          <div className="flex items-center justify-end gap-2">
                            <button onClick={() => handleRechazar(s.id)} className="p-2 text-red-600 hover:bg-red-50 dark:hover:bg-red-900/20 rounded-xl transition-colors" title="Rechazar">
                              <XCircle size={20} />
                            </button>
                            <button onClick={() => handleAprobar(s.id)} className="p-2 text-emerald-600 hover:bg-emerald-50 dark:hover:bg-emerald-900/20 rounded-xl transition-colors" title="Aprobar Permiso">
                              <CheckCircle2 size={20} />
                            </button>
                          </div>
                        ) : (
                          <span className="text-xs font-bold" style={{ color: 'var(--text-secondary)' }}>Procesado</span>
                        )}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>

        {/* Modal Nueva Solicitud (Administrativa) */}
        <AnimatePresence>
          {modalOpen && (
            <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4">
              <motion.div 
                initial={{ opacity: 0, scale: 0.95 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.95 }}
                className="w-full max-w-lg rounded-[2rem] shadow-2xl overflow-hidden flex flex-col border"
                style={{ backgroundColor: 'var(--bg-elevated)', borderColor: 'var(--border-color)' }}
              >
                <div className="p-6 border-b flex items-center justify-between" style={{ borderColor: 'var(--border-color)' }}>
                  <h3 className="text-xl font-bold" style={{ color: 'var(--text-primary)' }}>Nueva Solicitud</h3>
                  <button onClick={() => setModalOpen(false)} className="w-8 h-8 flex items-center justify-center rounded-full transition-colors" style={{ backgroundColor: 'var(--bg-surface)', color: 'var(--text-secondary)' }}>
                    ×
                  </button>
                </div>
                
                <div className="p-6 text-center">
                  <div className="w-16 h-16 bg-blue-50 dark:bg-blue-900/20 text-blue-500 rounded-full flex items-center justify-center mx-auto mb-4">
                    <InfoIcon size={24} />
                  </div>
                  <h4 className="text-lg font-bold mb-2" style={{ color: 'var(--text-primary)' }}>Ingreso por Portal</h4>
                  <p className="text-sm" style={{ color: 'var(--text-secondary)' }}>
                    Las solicitudes ahora deben ser ingresadas por el propio trabajador desde su <strong>Portal del Trabajador</strong>. Esto asegura que la firma y el registro queden debidamente documentados.
                  </p>
                </div>

                <div className="p-6 border-t flex justify-end" style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-color)' }}>
                  <button 
                    onClick={() => setModalOpen(false)}
                    className="px-6 py-2.5 bg-blue-600 text-white font-bold rounded-xl shadow-sm hover:bg-blue-700 transition-colors w-full"
                  >
                    Entendido
                  </button>
                </div>
              </motion.div>
            </div>
          )}
        </AnimatePresence>

        {/* Modal de Confirmación */}
        <AnimatePresence>
          {confirmDialog.isOpen && (
            <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4">
              <motion.div 
                initial={{ opacity: 0, scale: 0.95 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.95 }}
                className="w-full max-w-sm rounded-[2rem] shadow-2xl overflow-hidden flex flex-col border"
                style={{ backgroundColor: 'var(--bg-elevated)', borderColor: 'var(--border-color)' }}
              >
                <div className="p-6 text-center flex flex-col items-center">
                  <div className={`w-12 h-12 rounded-full flex items-center justify-center mb-4 ${
                    confirmDialog.type === 'approve' 
                      ? 'bg-emerald-100 text-emerald-600 dark:bg-emerald-900/30' 
                      : 'bg-red-100 text-red-600 dark:bg-red-900/30'
                  }`}>
                    <AlertTriangle size={24} />
                  </div>
                  <h3 className="text-xl font-bold mb-2" style={{ color: 'var(--text-primary)' }}>{confirmDialog.title}</h3>
                  <p className="text-sm" style={{ color: 'var(--text-secondary)' }}>{confirmDialog.message}</p>
                </div>

                <div className="p-6 border-t flex gap-3" style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-color)' }}>
                  <button 
                    onClick={() => setConfirmDialog(prev => ({ ...prev, isOpen: false }))}
                    className="flex-1 px-4 py-2.5 font-bold rounded-xl border transition-colors"
                    style={{ backgroundColor: 'var(--bg-elevated)', borderColor: 'var(--border-color)', color: 'var(--text-primary)' }}
                  >
                    Cancelar
                  </button>
                  <button 
                    onClick={async () => {
                      await confirmDialog.action();
                      setConfirmDialog(prev => ({ ...prev, isOpen: false }));
                    }}
                    className={`flex-1 px-4 py-2.5 text-white font-bold rounded-xl shadow-sm transition-colors ${
                      confirmDialog.type === 'approve' ? 'bg-emerald-600 hover:bg-emerald-700' : 'bg-red-600 hover:bg-red-700'
                    }`}
                  >
                    Confirmar
                  </button>
                </div>
              </motion.div>
            </div>
          )}
        </AnimatePresence>

      </motion.div>
    </div>
  );
}

function InfoIcon(props: any) {
  return (
    <svg {...props} xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <circle cx="12" cy="12" r="10"/><path d="M12 16v-4"/><path d="M12 8h.01"/>
    </svg>
  );
}
