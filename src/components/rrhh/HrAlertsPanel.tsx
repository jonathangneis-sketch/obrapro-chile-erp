"use client";

import React, { useEffect, useState } from "react";
import { AlertTriangle, Calendar, Sun, CheckCircle, BellRing, Sparkles, Loader2 } from "lucide-react";
import { useAuth } from "@/contexts/AuthContext";

// Tipos basados en vencimientosRRHHService.ts
type NivelVencimiento = "vencido" | "critico" | "urgente" | "proximo";

interface AlertaVencimientoRRHH {
  trabajadorId: string;
  trabajadorNombre: string;
  rut: string;
  tipo: string;
  detalle: string;
  fechaVencimiento: string | null;
  diasRestantes: number | null;
  nivel: NivelVencimiento;
  accionSugerida: string;
}

interface CumpleanosRRHH {
  trabajadorId: string;
  trabajadorNombre: string;
  rut: string;
  fechaNacimiento: string;
  dia: number;
  esHoy: boolean;
}

export function HrAlertsPanel() {
  const { user } = useAuth();
  const [loading, setLoading] = useState(true);
  const [alertas, setAlertas] = useState<AlertaVencimientoRRHH[]>([]);
  const [cumpleanos, setCumpleanos] = useState<CumpleanosRRHH[]>([]);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    async function fetchData() {
      if (!user) return;
      try {
        setLoading(true);
        const token = await user.getIdToken();
        const res = await fetch("/api/rrhh/vencimientos", {
          headers: { Authorization: `Bearer ${token}` },
        });
        if (!res.ok) throw new Error("Error al obtener alertas");
        const data = await res.json();
        setAlertas(data.alertas || []);
        setCumpleanos(data.cumpleanos || []);
      } catch (err: any) {
        setError(err.message);
      } finally {
        setLoading(false);
      }
    }
    fetchData();
  }, [user]);

  // Agrupar alertas
  const alertasCriticas = alertas.filter(
    (a) => a.nivel === "vencido" || a.nivel === "critico" || a.nivel === "urgente"
  );
  
  // Para las "próximas capacitaciones" o eventos generales, usamos las alertas nivel "proximo"
  const proximosEventos = alertas.filter((a) => a.nivel === "proximo");

  // Cumpleaños de hoy (si hay)
  const hoyCumple = cumpleanos.find((c) => c.esHoy);

  return (
    <div className="flex flex-col h-full w-full bg-white dark:bg-zinc-900">
      {/* Cabecera del Panel */}
      <div className="p-5 border-b border-black/[0.05] dark:border-white/[0.05] flex items-center justify-between bg-zinc-50 dark:bg-zinc-900/50">
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 rounded-full bg-indigo-500/10 flex items-center justify-center text-indigo-600 dark:text-indigo-400">
            <BellRing size={16} strokeWidth={2.5} />
          </div>
          <div>
            <h2 className="text-[15px] font-black text-zinc-800 dark:text-zinc-100 tracking-tight">Alertas y Eventos</h2>
            <p className="text-[11px] font-bold text-zinc-500 uppercase tracking-widest mt-0.5">Centro de Notificaciones</p>
          </div>
        </div>
        {loading && <Loader2 className="animate-spin text-zinc-400" size={16} />}
      </div>

      <div className="p-5 flex flex-col gap-8 overflow-y-auto">
        
        {/* Sub-sección Alertas */}
        <div className="flex flex-col gap-4">
          <div className="flex items-center gap-2 pb-2 border-b border-black/[0.05] dark:border-white/[0.05]">
            <span className="w-1.5 h-1.5 rounded-full bg-amber-500" />
            <h3 className="text-[12px] font-black text-zinc-800 dark:text-zinc-200 uppercase tracking-widest">
              Vencimientos Críticos ({alertasCriticas.length})
            </h3>
          </div>
          <div className="flex flex-col gap-3">
            {!loading && alertasCriticas.length === 0 && (
              <p className="text-sm text-zinc-500">No hay alertas críticas vigentes.</p>
            )}
            {alertasCriticas.slice(0, 5).map(alert => (
              <div key={`${alert.trabajadorId}-${alert.tipo}`} className="group flex gap-3 p-3 rounded-xl hover:bg-zinc-50 dark:hover:bg-zinc-800/50 transition-colors border border-transparent hover:border-black/[0.03] dark:hover:border-white/[0.03]">
                <div className="mt-0.5">
                  <AlertTriangle size={16} className={alert.nivel === "vencido" ? "text-red-500" : "text-amber-500 drop-shadow-sm group-hover:scale-110 transition-transform"} />
                </div>
                <div>
                  <p className="text-[13px] font-bold text-zinc-700 dark:text-zinc-300">
                    {alert.trabajadorNombre}
                  </p>
                  <p className="text-[12px] font-medium text-zinc-600 dark:text-zinc-400 leading-snug">
                    {alert.detalle} 
                    {alert.diasRestantes !== null && alert.diasRestantes >= 0 && ` (en ${alert.diasRestantes} días)`}
                    {alert.diasRestantes !== null && alert.diasRestantes < 0 && ` (vencido hace ${Math.abs(alert.diasRestantes)} días)`}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Sub-sección Capacitaciones y Eventos Próximos */}
        <div className="flex flex-col gap-4">
          <div className="flex items-center gap-2 pb-2 border-b border-black/[0.05] dark:border-white/[0.05]">
            <span className="w-1.5 h-1.5 rounded-full bg-blue-500" />
            <h3 className="text-[12px] font-black text-zinc-800 dark:text-zinc-200 uppercase tracking-widest">
              Próximos Eventos ({proximosEventos.length})
            </h3>
          </div>
          <div className="flex flex-col gap-3">
            {!loading && proximosEventos.length === 0 && (
               <p className="text-sm text-zinc-500">Sin eventos en los próximos 30 días.</p>
            )}
            {proximosEventos.slice(0, 3).map(event => (
              <div key={`${event.trabajadorId}-${event.tipo}`} className="flex items-center justify-between p-3 rounded-xl bg-zinc-50/50 dark:bg-zinc-800/20 border border-black/[0.02] dark:border-white/[0.02]">
                <div className="flex flex-col">
                  <span className="text-[13px] font-bold text-zinc-700 dark:text-zinc-300">{event.detalle}</span>
                  <span className="text-[11px] font-medium text-zinc-500">{event.trabajadorNombre}</span>
                </div>
                {event.fechaVencimiento && (
                  <span className="text-[11px] font-bold text-zinc-400 bg-zinc-100 dark:bg-zinc-800 px-2 py-1 rounded-md whitespace-nowrap ml-2">
                    {event.fechaVencimiento}
                  </span>
                )}
              </div>
            ))}
          </div>
        </div>

        {/* Clima Laboral Premium Block */}
        <div className="mt-4 p-5 rounded-[1.5rem] bg-gradient-to-br from-amber-50 to-orange-50/50 dark:from-amber-950/20 dark:to-orange-900/10 border border-amber-500/10 relative overflow-hidden group">
          <div className="absolute top-0 right-0 w-32 h-32 bg-amber-500/10 blur-2xl rounded-full translate-x-10 -translate-y-10" />
          
          <div className="relative z-10 flex items-center gap-3 mb-6">
            <div className="p-2 bg-amber-500/20 rounded-xl text-amber-600 dark:text-amber-500">
              <Sun size={20} strokeWidth={2.5} />
            </div>
            <div>
              <h3 className="text-[14px] font-black text-amber-900 dark:text-amber-500 tracking-tight">Clima Laboral</h3>
              <p className="text-[12px] font-medium text-amber-700/70 dark:text-amber-600/70">{cumpleanos.length} Cumpleaños este Mes</p>
            </div>
          </div>

          {hoyCumple && (
            <div className="relative z-10 flex items-center gap-4 p-3 bg-white/60 dark:bg-zinc-900/60 backdrop-blur-sm rounded-xl border border-white/40 dark:border-zinc-800/50 shadow-sm mb-3">
              <div className="relative w-10 h-10 rounded-full bg-gradient-to-br from-rose-400 to-pink-500 flex items-center justify-center shadow-inner shadow-white/20">
                <Sparkles size={16} className="text-white" />
              </div>
              <div className="flex flex-col">
                <span className="text-[13px] font-black text-zinc-800 dark:text-zinc-200">{hoyCumple.trabajadorNombre}</span>
                <span className="text-[11px] font-bold text-rose-500 uppercase tracking-widest">¡Felicítalo hoy!</span>
              </div>
            </div>
          )}
          
          {!hoyCumple && cumpleanos.length > 0 && (
             <div className="relative z-10 flex flex-col gap-2">
                <p className="text-xs font-bold text-amber-800/60 uppercase">Próximos:</p>
                {cumpleanos.filter(c => !c.esHoy && c.dia >= new Date().getDate()).slice(0, 3).map(c => (
                  <div key={c.trabajadorId} className="flex justify-between items-center text-sm border-b border-amber-900/10 pb-1">
                    <span className="text-amber-900/80 font-medium truncate">{c.trabajadorNombre}</span>
                    <span className="text-amber-700 font-black">{c.dia} del mes</span>
                  </div>
                ))}
             </div>
          )}
        </div>

      </div>
    </div>
  );
}
