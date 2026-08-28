"use client";

import React, { useState, useEffect, useCallback } from "react";
import { AlertTriangle, CheckCircle2, XCircle, Clock, FileSpreadsheet, ShieldAlert } from "lucide-react";
import toast from "react-hot-toast";
import { useAuth } from "@/contexts/AuthContext";
import type { ResumenJornada } from "@/types/asistencia";

export default function ConciliacionPage() {
  const { user, loading: authLoading } = useAuth();
  const [registros, setRegistros] = useState<ResumenJornada[]>([]);
  const [loading, setLoading] = useState(true);

  /**
   * Las rutas de conciliación exigen `Authorization: Bearer` (ver
   * `apiSession.ts`: el token nunca se acepta por query string ni body).
   * Antes estas llamadas iban sin header y el servidor respondía 401, pero el
   * `if (res.ok)` lo tragaba en silencio: la tabla quedaba vacía sin decir por
   * qué.
   */
  const authFetch = useCallback(
    async (url: string, init?: RequestInit) => {
      if (!user) throw new Error("Tu sesión expiró. Vuelve a iniciar sesión.");
      const idToken = await user.getIdToken();
      return fetch(url, {
        ...init,
        headers: {
          ...(init?.headers ?? {}),
          Authorization: `Bearer ${idToken}`,
        },
      });
    },
    [user],
  );

  const fetchRegistros = useCallback(async () => {
    if (!user) return;
    setLoading(true);
    try {
      const res = await authFetch("/api/rrhh/conciliacion");
      if (!res.ok) {
        const data: { error?: string } = await res.json().catch(() => ({}));
        toast.error(data.error ?? "No se pudieron cargar las jornadas.");
        setRegistros([]);
        return;
      }
      setRegistros(await res.json());
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Error al cargar conciliaciones");
    } finally {
      setLoading(false);
    }
  }, [user, authFetch]);

  useEffect(() => {
    if (authLoading) return;
    if (!user) {
      setLoading(false);
      return;
    }
    void fetchRegistros();
  }, [authLoading, user, fetchRegistros]);

  const handleAprobar = async (id: string, horas: number) => {
    const toastId = toast.loading("Aprobando...");
    try {
      const res = await authFetch(`/api/rrhh/conciliacion/${id}/aprobar`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ estado: "aprobado", horasAprobadas: horas }),
      });
      const data: { error?: string; horasAprobadas?: number; recortadaAlMarcaje?: boolean } =
        await res.json().catch(() => ({}));
      if (!res.ok) {
        toast.error(data.error ?? "No se pudieron aprobar las horas.", { id: toastId });
        return;
      }
      // Se refleja lo que el SERVIDOR aprobó, no lo que se pidió: el servidor
      // recorta al máximo que el marcaje realmente registró.
      const aplicadas = data.horasAprobadas ?? horas;
      setRegistros(prev =>
        prev.map(r =>
          r.id === id ? { ...r, estadoHorasExtra: "aprobado", horasExtraAprobadas: aplicadas } : r,
        ),
      );
      toast.success(
        data.recortadaAlMarcaje
          ? `Aprobadas ${aplicadas} hrs — ajustado al marcaje registrado.`
          : "Horas extras aprobadas para pago.",
        { id: toastId },
      );
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Error al aprobar", { id: toastId });
    }
  };

  const handleRechazar = async (id: string) => {
    const toastId = toast.loading("Rechazando...");
    try {
      const res = await authFetch(`/api/rrhh/conciliacion/${id}/aprobar`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ estado: "rechazado", horasAprobadas: 0 }),
      });
      if (res.ok) {
        setRegistros(prev => prev.map(r => r.id === id ? { ...r, estadoHorasExtra: "rechazado", horasExtraAprobadas: 0 } : r));
        toast.success("Horas extras rechazadas.", { id: toastId });
      } else {
        throw new Error();
      }
    } catch (error) {
      toast.error("Error al rechazar", { id: toastId });
    }
  };

  // Cálculos agregados
  const totalHorasExtras = registros.reduce((acc, curr) => acc + (curr.horasExtra || 0), 0);
  const totalPendientes = registros.filter(r => r.estadoHorasExtra === "pendiente" || !r.estadoHorasExtra).length;
  const totalInfracciones = registros.filter(r => r.horasExtra > 12).length; // Ejemplo simple: más de 12hrs extra a la semana

  return (
    <div className="min-h-screen bg-zinc-50 dark:bg-zinc-950 p-4 md:p-8 font-sans">
      <div className="max-w-6xl mx-auto space-y-6">
        
        {/* Header */}
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 mb-2">
              <span className="px-3 py-1 bg-amber-100 dark:bg-amber-900/40 text-amber-800 dark:text-amber-400 text-xs font-bold rounded-full border border-amber-200 dark:border-amber-800">
                Art. 31 y 33 (Código del Trabajo)
              </span>
            </div>
            <h1 className="text-3xl font-black tracking-tight text-zinc-900 dark:text-white">
              Conciliador de Jornada
            </h1>
            <p className="text-zinc-500 dark:text-zinc-400 mt-1">
              Aprobación de horas extraordinarias reales para liquidaciones de sueldo.
            </p>
          </div>
          
          <div className="flex items-center gap-3">
            {/*
             * "Exportar" y "Guardar Cierre Semanal" no tenían ningún efecto:
             * el primero no llamaba a nada, el segundo esperaba 1.5s y
             * mostraba "Conciliación guardada" sin escribir nada en ningún
             * lado — el usuario creía haber cerrado la semana y no había
             * pasado nada. Aprobar/Rechazar por fila SÍ escriben de verdad
             * (POST /api/rrhh/conciliacion/[id]/aprobar), así que se dejan
             * como la única acción real de esta pantalla hasta que exista un
             * cierre semanal de verdad.
             */}
            <button
              disabled
              title="Exportar a planilla — todavía no implementado"
              className="flex items-center gap-2 px-4 py-2.5 bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-xl text-zinc-400 dark:text-zinc-600 font-bold cursor-not-allowed opacity-60"
            >
              <FileSpreadsheet size={18} />
              Exportar (próximamente)
            </button>
          </div>
        </div>

        {/* Resumen */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="bg-white dark:bg-zinc-900 p-5 rounded-2xl border border-zinc-200 dark:border-zinc-800 shadow-sm flex items-center gap-4">
            <div className="w-12 h-12 rounded-full bg-blue-100 dark:bg-blue-900/30 flex items-center justify-center text-blue-600 dark:text-blue-400">
              <Clock size={24} />
            </div>
            <div>
              <p className="text-sm font-bold text-zinc-500 uppercase tracking-wider">Total Horas Extras</p>
              <p className="text-2xl font-black text-zinc-900 dark:text-white">{totalHorasExtras.toFixed(1)} <span className="text-sm font-medium text-zinc-500">hrs</span></p>
            </div>
          </div>
          <div className="bg-white dark:bg-zinc-900 p-5 rounded-2xl border border-zinc-200 dark:border-zinc-800 shadow-sm flex items-center gap-4">
            <div className="w-12 h-12 rounded-full bg-amber-100 dark:bg-amber-900/30 flex items-center justify-center text-amber-600 dark:text-amber-400">
              <AlertTriangle size={24} />
            </div>
            <div>
              <p className="text-sm font-bold text-zinc-500 uppercase tracking-wider">Por Aprobar</p>
              <p className="text-2xl font-black text-zinc-900 dark:text-white">{totalPendientes} <span className="text-sm font-medium text-zinc-500">registros</span></p>
            </div>
          </div>
          <div className="bg-red-50 dark:bg-red-900/10 p-5 rounded-2xl border border-red-200 dark:border-red-900/30 shadow-sm flex items-center gap-4">
            <div className="w-12 h-12 rounded-full bg-red-100 dark:bg-red-900/30 flex items-center justify-center text-red-600 dark:text-red-400">
              <ShieldAlert size={24} />
            </div>
            <div>
              <p className="text-sm font-bold text-red-600 dark:text-red-500 uppercase tracking-wider">Alertas Legales (DT)</p>
              <p className="text-2xl font-black text-red-700 dark:text-red-400">{totalInfracciones} <span className="text-sm font-medium text-red-500">infracción</span></p>
            </div>
          </div>
        </div>

        {/* Tabla Conciliación */}
        <div className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-2xl shadow-sm overflow-hidden">
          <div className="overflow-x-auto">
            {loading ? (
              <div className="p-12 text-center text-zinc-500">Cargando marcajes...</div>
            ) : registros.length === 0 ? (
              <div className="p-12 text-center text-zinc-500">No hay horas extras registradas en este periodo.</div>
            ) : (
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-zinc-50 dark:bg-zinc-900/50 border-b border-zinc-200 dark:border-zinc-800">
                  <th className="px-6 py-4 text-xs font-bold text-zinc-500 uppercase tracking-wider">Trabajador / Fecha</th>
                  <th className="px-6 py-4 text-xs font-bold text-zinc-500 uppercase tracking-wider text-center">Jornada Ordinaria</th>
                  <th className="px-6 py-4 text-xs font-bold text-zinc-500 uppercase tracking-wider text-center">Horas Extras</th>
                  <th className="px-6 py-4 text-xs font-bold text-zinc-500 uppercase tracking-wider text-center">Estado</th>
                  <th className="px-6 py-4 text-xs font-bold text-zinc-500 uppercase tracking-wider text-right">Aprobación</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-100 dark:divide-zinc-800">
                {registros.map((r) => (
                  <tr key={r.id} className="hover:bg-zinc-50 dark:hover:bg-zinc-800/50 transition-colors">
                    <td className="px-6 py-4">
                      <p className="font-bold text-zinc-900 dark:text-white">{r.trabajadorNombre}</p>
                      <p className="text-xs font-mono text-zinc-500">{r.fecha}</p>
                      {r.horasExtra > 12 && (
                        <span className="inline-flex mt-2 items-center gap-1 text-[10px] font-bold px-2 py-1 bg-red-100 text-red-700 rounded-md dark:bg-red-900/30 dark:text-red-400 border border-red-200 dark:border-red-800">
                          <ShieldAlert size={12} /> Excede máximo legal
                        </span>
                      )}
                    </td>
                    <td className="px-6 py-4 text-center font-mono text-zinc-600 dark:text-zinc-400">{r.horasOrdinarias.toFixed(2)} hrs</td>
                    <td className="px-6 py-4 text-center">
                      <span className={`font-mono font-bold ${r.horasExtra > 12 ? 'text-red-600' : 'text-blue-600 dark:text-blue-400'}`}>{r.horasExtra.toFixed(2)} hrs</span>
                    </td>
                    <td className="px-6 py-4 text-center">
                      {(!r.estadoHorasExtra || r.estadoHorasExtra === "pendiente") && <span className="px-3 py-1 bg-amber-100 text-amber-800 text-xs font-bold rounded-full dark:bg-amber-900/30 dark:text-amber-400">Pendiente</span>}
                      {r.estadoHorasExtra === "aprobado" && <span className="px-3 py-1 bg-emerald-100 text-emerald-800 text-xs font-bold rounded-full dark:bg-emerald-900/30 dark:text-emerald-400">Aprobado</span>}
                      {r.estadoHorasExtra === "rechazado" && <span className="px-3 py-1 bg-red-100 text-red-800 text-xs font-bold rounded-full dark:bg-red-900/30 dark:text-red-400">Rechazado</span>}
                    </td>
                    <td className="px-6 py-4 text-right">
                      {(!r.estadoHorasExtra || r.estadoHorasExtra === "pendiente") ? (
                        <div className="flex items-center justify-end gap-2">
                          <button onClick={() => handleRechazar(r.id)} className="p-2 text-red-600 hover:bg-red-50 rounded-xl transition-colors" title="Rechazar">
                            <XCircle size={20} />
                          </button>
                          <button onClick={() => handleAprobar(r.id, r.horasExtra)} className="p-2 text-emerald-600 hover:bg-emerald-50 rounded-xl transition-colors" title="Aprobar para pago">
                            <CheckCircle2 size={20} />
                          </button>
                        </div>
                      ) : (
                        <span className="text-xs font-bold text-zinc-400">Procesado</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            )}
          </div>
        </div>

      </div>
    </div>
  );
}
