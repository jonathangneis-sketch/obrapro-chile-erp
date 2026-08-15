"use client";

import React, { useEffect, useState } from "react";
import { motion } from "framer-motion";
import { Users, FileSignature, AlertTriangle, FileText, CheckCircle } from "lucide-react";
import { CPHSRepo } from "@/lib/repositories/CPHSRepo";
import { CPHSRegistro } from "@/types/rrhh/compliance";
import { useAuth } from "@/contexts/AuthContext";
import { toast } from "sonner";
import { Timestamp } from "firebase/firestore";

export default function CPHSDashboard() {
  const { sesion } = useAuth();
  const [comites, setComites] = useState<CPHSRegistro[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    // ⚠️ CORREGIDO 2026-08-13: la organización estaba HARDCODEADA como "org_1".
    //
    // El módulo consultaba siempre los comités de una organización ficticia, así
    // que para cualquier empresa real aparecía vacío — el Comité Paritario es
    // obligatorio por Ley 16.744 sobre 25 trabajadores, y el módulo simplemente
    // no funcionaba para ningún cliente. Además, si algún día existiera una
    // organización llamada "org_1", esto habría filtrado sus datos a todos.
    if (!sesion?.organizationId) {
      setLoading(false);
      return;
    }
    const orgId = sesion.organizationId;

    async function loadComites() {
      try {
        const data = await CPHSRepo.getCPHSActivos(orgId);
        setComites(data);
      } catch {
        toast.error("Error al cargar Comités Paritarios");
      } finally {
        setLoading(false);
      }
    }
    loadComites();
  }, [sesion?.organizationId]);

  const calculateDaysRemaining = (fechaCurso?: Timestamp) => {
    if (!fechaCurso) return 0;
    const diasDesdeCurso = Math.ceil((new Date().getTime() - fechaCurso.toDate().getTime()) / (1000 * 60 * 60 * 24));
    return (365 * 2) - diasDesdeCurso; // 2 años
  };

  return (
    <div className="p-8 max-w-[1200px] mx-auto">
      <motion.div initial={{ opacity: 0, y: -20 }} animate={{ opacity: 1, y: 0 }} className="mb-8 flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-black text-slate-900 dark:text-white">Comité Paritario (CPHS)</h1>
          <p className="text-sm text-slate-500 mt-1">Gestión de integrantes, cursos y actas mensuales</p>
        </div>
        {/* Sin onClick: nunca generó un acta. El acta mensual del CPHS (Ley 16.744,
            DS 54) es un documento que se firma y se envía a la mutual — un botón
            que parece generarlo y no lo hace es peor que su ausencia. */}
        <button
          disabled
          title="Generación de actas no disponible todavía: el acta mensual del CPHS debe redactarse y firmarse fuera del sistema."
          className="flex items-center gap-2 px-4 py-2 rounded-xl font-bold border border-[var(--border-default)] text-[var(--text-muted)] opacity-50 cursor-not-allowed"
        >
          <FileSignature size={18} />
          Generar Acta del Mes
        </button>
      </motion.div>

      {loading ? (
        <div className="animate-pulse space-y-4">
          <div className="h-40 bg-slate-100 dark:bg-slate-800/50 rounded-2xl w-full"></div>
        </div>
      ) : comites.length === 0 ? (
        <div className="text-center py-12 bg-white dark:bg-[#1a1d24] rounded-2xl border border-slate-200 dark:border-slate-800">
          <Users size={48} className="text-slate-300 dark:text-slate-700 mx-auto mb-4" />
          <h3 className="text-lg font-bold text-slate-700 dark:text-slate-300">No hay comités activos</h3>
          <p className="text-sm text-slate-500 mb-4">Las empresas con más de 25 trabajadores deben tener un CPHS.</p>
          {/* Sin onClick: no existe flujo de constitución del comité (elección de
              representantes, acta de constitución, registro en la mutual). */}
          <button
            disabled
            title="La constitución del comité aún no se gestiona desde el sistema. Realiza la elección y el acta de constitución fuera de ObraPro y registra aquí a los integrantes cuando el módulo lo permita."
            className="px-4 py-2 rounded-lg font-bold text-sm border border-[var(--border-default)] text-[var(--text-muted)] opacity-50 cursor-not-allowed"
          >
            Constituir CPHS
          </button>
        </div>
      ) : (
        <div className="space-y-6">
          {comites.map(cphs => (
            <div key={cphs.id} className="bg-white dark:bg-[#1a1d24] border border-slate-200 dark:border-slate-800 rounded-2xl p-6 shadow-sm">
              <div className="flex items-center justify-between mb-6 pb-4 border-b border-slate-100 dark:border-slate-800">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 bg-blue-50 dark:bg-blue-500/10 rounded-xl flex items-center justify-center">
                    <Users className="text-blue-500" size={20} />
                  </div>
                  <div>
                    <h2 className="text-lg font-bold text-slate-800 dark:text-slate-200">CPHS Proyecto {cphs.proyectoId}</h2>
                    <p className="text-xs text-slate-500">Constituido el {cphs.fechaConstitucion?.toDate ? cphs.fechaConstitucion.toDate().toLocaleDateString() : 'N/A'}</p>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <span className="px-3 py-1 bg-emerald-100 dark:bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 font-bold text-xs rounded-full">
                    ACTIVO
                  </span>
                </div>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                <div>
                  <h3 className="text-sm font-bold text-slate-700 dark:text-slate-300 mb-4 flex items-center gap-2">
                    Miembros y Cursos 16h
                  </h3>
                  <div className="space-y-3">
                    {cphs.miembros.map(miembro => {
                      const diasRestantes = calculateDaysRemaining(miembro.cursoPrevencion?.fechaCurso);
                      let semaforo = "bg-emerald-500";
                      if (!miembro.cursoPrevencion?.realizado) semaforo = "bg-rose-500";
                      else if (diasRestantes <= 30) semaforo = "bg-amber-500";

                      return (
                        <div key={miembro.id} className="flex items-center justify-between p-3 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-100 dark:border-slate-800">
                          <div>
                            <p className="text-sm font-bold text-slate-800 dark:text-slate-200">{miembro.nombre}</p>
                            <p className="text-xs text-slate-500 uppercase">{miembro.rol} - {miembro.tipo}</p>
                          </div>
                          <div className="flex items-center gap-2">
                            <div className="text-right">
                              <p className="text-[10px] text-slate-500">Curso 16h</p>
                              {miembro.cursoPrevencion?.realizado ? (
                                <p className="text-xs font-bold text-slate-700 dark:text-slate-300">{diasRestantes} días</p>
                              ) : (
                                <p className="text-xs font-bold text-rose-500">FALTANTE</p>
                              )}
                            </div>
                            <div className={`w-2 h-2 rounded-full ${semaforo}`} />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>

                <div>
                  <div className="flex items-center justify-between mb-4">
                    <h3 className="text-sm font-bold text-slate-700 dark:text-slate-300 flex items-center gap-2">
                      <FileText size={16} className="text-slate-400" />
                      Actas Mensuales
                    </h3>
                  </div>
                  <div className="bg-slate-50 dark:bg-slate-900 rounded-xl border border-slate-100 dark:border-slate-800 p-8 text-center flex flex-col items-center justify-center h-[calc(100%-2rem)]">
                    <AlertTriangle size={32} className="text-amber-500 mb-2" />
                    <p className="text-sm font-bold text-slate-700 dark:text-slate-300">Acta de {new Date().toLocaleString('es-CL', { month: 'long' })} pendiente</p>
                    <p className="text-xs text-slate-500 mb-4">El documento debe ser firmado y enviado a la mutual.</p>
                    {/* Sin onClick y sin historial que mostrar: no hay colección de
                        actas. Se declara en vez de fingir un enlace. */}
                    <span className="text-xs font-bold text-[var(--text-muted)]">
                      Historial de actas no disponible
                    </span>
                  </div>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
