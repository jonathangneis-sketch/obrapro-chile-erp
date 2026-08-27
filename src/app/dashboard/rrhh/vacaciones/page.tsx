"use client";

import React, { useState, useEffect, useCallback } from "react";
import { Calendar as CalendarIcon, CheckCircle2, XCircle, Clock, Save, FileText, BriefcaseMedical, Baby, Palmtree, RefreshCw } from "lucide-react";
import toast from "react-hot-toast";
import { useProyectoActivo } from "@/hooks/useProyectoActivo";
import { rrhhDocumentosApplicationService as RRHHDocumentosService } from "@/lib/services/rrhhDocumentosApplicationService";

export default function VacacionesPage() {
  const { proyectoId } = useProyectoActivo();
  const [solicitudes, setSolicitudes] = useState<any[]>([]);
  const [cargando, setCargando] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);

  const cargarSolicitudes = useCallback(async () => {
    if (!proyectoId) return;
    setCargando(true);
    try {
      // Usamos el servicio de RRHH para obtener las vacaciones de toda la organización (proyecto)
      const data = await RRHHDocumentosService.listVacaciones(proyectoId);
      
      // Ordenar por fecha de creación descendente (las más nuevas primero)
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

  const handleAprobar = async (id: string) => {
    if (!proyectoId) return;
    const confirmacion = window.confirm("¿Seguro que deseas aprobar esta solicitud? Se descontarán los días del saldo del trabajador.");
    if (!confirmacion) return;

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
      cargarSolicitudes(); // refrescar
    } catch (error: any) {
      console.error(error);
      toast.error(error.message || "Error al aprobar la solicitud.");
    }
  };

  const handleRechazar = async (id: string) => {
    if (!proyectoId) return;
    const confirmacion = window.confirm("¿Seguro que deseas RECHAZAR esta solicitud?");
    if (!confirmacion) return;

    try {
      await RRHHDocumentosService.actualizarEstadoVacaciones(id, "Rechazado");
      toast.error("Solicitud rechazada.");
      cargarSolicitudes(); // refrescar
    } catch (error) {
      console.error(error);
      toast.error("Error al rechazar la solicitud.");
    }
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
    <div className="min-h-screen bg-zinc-50 dark:bg-[#050505] p-4 md:p-8 font-sans">
      <div className="max-w-7xl mx-auto space-y-6">
        
        {/* Header */}
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 mb-2">
              <span className="px-3 py-1 bg-emerald-100 dark:bg-emerald-900/40 text-emerald-800 dark:text-emerald-400 text-xs font-bold rounded-full border border-emerald-200 dark:border-emerald-800">
                Art. 67 (Código del Trabajo)
              </span>
            </div>
            <h1 className="text-3xl font-black tracking-tight text-zinc-900 dark:text-white">
              Vacaciones y Permisos
            </h1>
            <p className="text-zinc-500 dark:text-zinc-400 mt-1">
              Gestión de Feriado Legal (15 días hábiles al año) y Permisos Especiales de los trabajadores.
            </p>
          </div>
          
          <div className="flex items-center gap-3">
            <button 
              onClick={cargarSolicitudes}
              className="flex items-center gap-2 px-4 py-2.5 bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 text-zinc-700 dark:text-zinc-300 font-bold rounded-xl shadow-sm hover:bg-zinc-50 transition-colors"
            >
              <RefreshCw size={18} className={cargando ? "animate-spin" : ""} />
            </button>
            <button 
              onClick={() => setModalOpen(true)}
              className="flex items-center gap-2 px-6 py-2.5 bg-zinc-900 dark:bg-white text-white dark:text-zinc-900 font-bold rounded-xl shadow-sm hover:scale-[1.02] transition-transform"
            >
              <CalendarIcon size={18} />
              Nueva Solicitud
            </button>
          </div>
        </div>

        {/* KPIs */}
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
          <div className="bg-white dark:bg-zinc-900 p-5 rounded-2xl border border-zinc-200 dark:border-zinc-800 shadow-sm flex flex-col">
            <span className="text-sm font-bold text-zinc-500 uppercase tracking-wider mb-2">Trabajadores Aprobados</span>
            <span className="text-3xl font-black text-emerald-600 dark:text-emerald-400">{enVacaciones}</span>
            <span className="text-xs text-zinc-400 mt-2">Histórico de aprobados</span>
          </div>
          <div className="bg-white dark:bg-zinc-900 p-5 rounded-2xl border border-zinc-200 dark:border-zinc-800 shadow-sm flex flex-col">
            <span className="text-sm font-bold text-zinc-500 uppercase tracking-wider mb-2">Solicitudes Pendientes</span>
            <span className="text-3xl font-black text-amber-600 dark:text-amber-400">{pendientes}</span>
            <span className="text-xs text-zinc-400 mt-2">Esperando revisión de RRHH</span>
          </div>
          <div className="bg-white dark:bg-zinc-900 p-5 rounded-2xl border border-zinc-200 dark:border-zinc-800 shadow-sm flex flex-col md:col-span-2 justify-center">
            <div className="flex items-start gap-4">
              <div className="p-3 bg-blue-50 dark:bg-blue-900/20 rounded-xl text-blue-600 dark:text-blue-400">
                <FileText size={24} />
              </div>
              <div>
                <h4 className="font-bold text-zinc-900 dark:text-white">Alerta de Feriado Progresivo</h4>
                <p className="text-sm text-zinc-500 dark:text-zinc-400 mt-1">Revisa periódicamente el saldo de los trabajadores para evitar que acumulen más de 2 períodos de vacaciones (30 días). Según la DT, se debe acordar su uso para evitar contingencias.</p>
              </div>
            </div>
          </div>
        </div>

        {/* Tabla Solicitudes */}
        <div className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-2xl shadow-sm overflow-hidden">
          <div className="p-5 border-b border-zinc-100 dark:border-zinc-800 bg-zinc-50/50 dark:bg-zinc-900/50">
            <h2 className="font-bold text-zinc-900 dark:text-white">Bandeja de Solicitudes</h2>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-zinc-200 dark:border-zinc-800">
                  <th className="px-6 py-4 text-xs font-bold text-zinc-500 uppercase tracking-wider">Trabajador</th>
                  <th className="px-6 py-4 text-xs font-bold text-zinc-500 uppercase tracking-wider">Tipo de Permiso</th>
                  <th className="px-6 py-4 text-xs font-bold text-zinc-500 uppercase tracking-wider text-center">Días</th>
                  <th className="px-6 py-4 text-xs font-bold text-zinc-500 uppercase tracking-wider text-center">Fechas</th>
                  <th className="px-6 py-4 text-xs font-bold text-zinc-500 uppercase tracking-wider">Observaciones</th>
                  <th className="px-6 py-4 text-xs font-bold text-zinc-500 uppercase tracking-wider text-center">Estado</th>
                  <th className="px-6 py-4 text-xs font-bold text-zinc-500 uppercase tracking-wider text-right">Acciones</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-100 dark:divide-zinc-800">
                {cargando ? (
                  <tr>
                    <td colSpan={7} className="px-6 py-12 text-center text-zinc-500 font-medium">Cargando solicitudes...</td>
                  </tr>
                ) : solicitudes.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="px-6 py-12 text-center text-zinc-500 font-medium">No hay solicitudes registradas.</td>
                  </tr>
                ) : (
                  solicitudes.map((s) => (
                    <tr key={s.id} className="hover:bg-zinc-50 dark:hover:bg-zinc-800/50 transition-colors">
                      <td className="px-6 py-4 whitespace-nowrap">
                        <p className="font-bold text-zinc-900 dark:text-white">{s.trabajadorNombre}</p>
                        <p className="text-xs font-mono text-zinc-500">{s.trabajadorRut}</p>
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap">
                        <div className="flex items-center gap-2">
                          {getTipoIcon(s.tipo)}
                          <span className="font-medium text-zinc-700 dark:text-zinc-300">{s.tipo || "Feriado Legal (Vacaciones)"}</span>
                        </div>
                      </td>
                      <td className="px-6 py-4 text-center font-black text-zinc-900 dark:text-white whitespace-nowrap">
                        {s.diasHabiles || s.dias}
                      </td>
                      <td className="px-6 py-4 text-center whitespace-nowrap">
                        <p className="text-sm font-mono text-zinc-600 dark:text-zinc-400">
                          {typeof s.fechaInicio === "string" ? s.fechaInicio : s.fechaInicio?.toDate ? s.fechaInicio.toDate().toLocaleDateString("es-CL") : "-"}
                        </p>
                        <p className="text-xs text-zinc-400">
                          al {typeof s.fechaFin === "string" ? s.fechaFin : s.fechaFin?.toDate ? s.fechaFin.toDate().toLocaleDateString("es-CL") : "-"}
                        </p>
                      </td>
                      <td className="px-6 py-4">
                        <p className="text-sm text-zinc-600 dark:text-zinc-400 line-clamp-2 max-w-xs" title={s.observaciones}>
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
                          <span className="text-xs font-bold text-zinc-400">Procesado</span>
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
        {modalOpen && (
          <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4">
            <div className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 w-full max-w-lg rounded-[2rem] shadow-2xl overflow-hidden flex flex-col">
              <div className="p-6 border-b border-zinc-100 dark:border-zinc-800 flex items-center justify-between">
                <h3 className="text-xl font-bold text-zinc-900 dark:text-white">Nueva Solicitud</h3>
                <button onClick={() => setModalOpen(false)} className="w-8 h-8 flex items-center justify-center rounded-full bg-zinc-100 hover:bg-zinc-200 dark:bg-zinc-800 dark:hover:bg-zinc-700 text-zinc-500 transition-colors">
                  ×
                </button>
              </div>
              
              <div className="p-6 text-center">
                <div className="w-16 h-16 bg-blue-50 dark:bg-blue-900/20 text-blue-500 rounded-full flex items-center justify-center mx-auto mb-4">
                  <InfoIcon size={24} />
                </div>
                <h4 className="text-lg font-bold text-zinc-900 dark:text-white mb-2">Ingreso por Portal</h4>
                <p className="text-zinc-600 dark:text-zinc-400 text-sm">
                  Las solicitudes ahora deben ser ingresadas por el propio trabajador desde su <strong>Portal del Trabajador</strong>. Esto asegura que la firma y el registro queden debidamente documentados.
                </p>
              </div>

              <div className="p-6 border-t border-zinc-100 dark:border-zinc-800 flex justify-end bg-zinc-50/50 dark:bg-zinc-900/50">
                <button 
                  onClick={() => setModalOpen(false)}
                  className="px-6 py-2.5 bg-blue-600 text-white font-bold rounded-xl shadow-sm hover:bg-blue-700 transition-colors w-full"
                >
                  Entendido
                </button>
              </div>
            </div>
          </div>
        )}

      </div>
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
