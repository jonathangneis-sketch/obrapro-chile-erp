"use client";

import { mensajeErrorUsuario } from "@/lib/utils/mensajeError";
import React, { useState, useEffect, useCallback } from "react";
import { AlertTriangle, CheckCircle2, XCircle, Clock, ShieldAlert } from "lucide-react";
import { toast } from "sonner";
import { useAuth } from "@/contexts/AuthContext";
import { authFetch, mensajeDeError } from "@/lib/utils/authFetch";
import { formatFechaCL } from "@/lib/utils/fechaChile";
import type { ResumenJornada } from "@/types/asistencia";
import { motion } from "framer-motion";
import { EncabezadoPagina } from "@/components/ui/EncabezadoPagina";

/** Art. 31 inc. 1 Código del Trabajo: las horas extraordinarias no pueden exceder de 2 por día. */
const LIMITE_HORAS_EXTRA_DIA = 2;

export default function ConciliacionPage() {
  const { user, loading: authLoading } = useAuth();
  const [registros, setRegistros] = useState<ResumenJornada[]>([]);
  const [loading, setLoading] = useState(true);

  const [errorCarga, setErrorCarga] = useState<string | null>(null);

  const fetchRegistros = useCallback(async () => {
    if (!user) return;
    setLoading(true);
    setErrorCarga(null);
    try {
      const res = await authFetch("/api/rrhh/conciliacion");
      if (!res.ok) {
        setErrorCarga(await mensajeDeError(res, "No se pudieron cargar las jornadas."));
        setRegistros([]);
        return;
      }
      const data: unknown = await res.json();
      setRegistros(Array.isArray(data) ? (data as ResumenJornada[]) : []);
    } catch (error) {
      setErrorCarga(mensajeErrorUsuario(error, "Error al cargar conciliaciones"));
      setRegistros([]);
    } finally {
      setLoading(false);
    }
  }, [user]);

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
      toast.error(mensajeErrorUsuario(error, "Error al aprobar"), { id: toastId });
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
      if (!res.ok) {
        toast.error(await mensajeDeError(res, "No se pudo rechazar el registro."), { id: toastId });
        return;
      }
      setRegistros(prev => prev.map(r => r.id === id ? { ...r, estadoHorasExtra: "rechazado", horasExtraAprobadas: 0 } : r));
      toast.success("Horas extras rechazadas.", { id: toastId });
    } catch (error) {
      toast.error(mensajeErrorUsuario(error, "Error al rechazar"), { id: toastId });
    }
  };

  // Cálculos agregados
  const totalHorasExtras = registros.reduce((acc, curr) => acc + (curr.horasExtra || 0), 0);
  const totalPendientes = registros.filter(r => r.estadoHorasExtra === "pendiente" || !r.estadoHorasExtra).length;
  const totalInfracciones = registros.filter(r => r.horasExtra > LIMITE_HORAS_EXTRA_DIA).length; 

  return (
    <div 
      className="min-h-full bg-[var(--bg-base)] p-4 @md:p-6 @3xl:p-8 font-sans"
    >
      <motion.div 
        className="mx-auto w-full max-w-7xl space-y-6"
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.3 }}
      >
        
        <EncabezadoPagina
          seccion="Recursos humanos"
          icono={Clock}
          titulo="Conciliador de jornada"
          descripcion="Aprobación de horas extraordinarias reales para liquidaciones de sueldo."
        >
          <p className="mt-4 inline-flex font-mono text-caption font-bold uppercase tracking-wider text-[var(--status-warning)]">
            Art. 31 y 33 (Código del Trabajo)
          </p>
        </EncabezadoPagina>

        {/* Resumen */}
        <div className="grid grid-cols-1 @4xl:grid-cols-3 gap-4">
          <div 
            className="p-6 rounded-2xl border shadow-sm flex items-center gap-4"
            style={{ backgroundColor: 'var(--bg-elevated)', borderColor: 'var(--border-default)' }}
          >
            <div className="w-12 h-12 shrink-0 rounded-full bg-[color-mix(in_srgb,var(--status-info)_12%,transparent)] flex items-center justify-center text-[var(--status-info)]">
              <Clock size={24} aria-hidden />
            </div>
            <div className="min-w-0">
              <p className="text-cuerpo font-bold uppercase tracking-wider" style={{ color: 'var(--text-secondary)' }}>Total Horas Extras</p>
              <p className="text-titulo font-black" style={{ color: 'var(--text-primary)' }}>{totalHorasExtras.toLocaleString('es-CL', { maximumFractionDigits: 1 })} <span className="text-cuerpo font-medium" style={{ color: 'var(--text-secondary)' }}>hrs</span></p>
            </div>
          </div>
          <div 
            className="p-6 rounded-2xl border shadow-sm flex items-center gap-4"
            style={{ backgroundColor: 'var(--bg-elevated)', borderColor: 'var(--border-default)' }}
          >
            <div className="w-12 h-12 shrink-0 rounded-full bg-[color-mix(in_srgb,var(--status-warning)_12%,transparent)] flex items-center justify-center text-[var(--status-warning)]">
              <AlertTriangle size={24} aria-hidden />
            </div>
            <div className="min-w-0">
              <p className="text-cuerpo font-bold uppercase tracking-wider" style={{ color: 'var(--text-secondary)' }}>Por Aprobar</p>
              <p className="text-titulo font-black" style={{ color: 'var(--text-primary)' }}>{totalPendientes} <span className="text-cuerpo font-medium" style={{ color: 'var(--text-secondary)' }}>registros</span></p>
            </div>
          </div>
          <div className="bg-[color-mix(in_srgb,var(--status-error)_8%,transparent)] p-6 rounded-2xl border border-[color-mix(in_srgb,var(--status-error)_30%,transparent)] shadow-sm flex items-center gap-4">
            <div className="w-12 h-12 shrink-0 rounded-full bg-[color-mix(in_srgb,var(--status-error)_12%,transparent)] flex items-center justify-center text-[var(--status-error)]">
              <ShieldAlert size={24} aria-hidden />
            </div>
            <div className="min-w-0">
              <p className="text-cuerpo font-bold text-[var(--status-error)] uppercase tracking-wider">Alertas Legales (DT)</p>
              <p className="text-titulo font-black text-[var(--status-error)]">{totalInfracciones} <span className="text-cuerpo font-medium text-[var(--status-error)]">{totalInfracciones === 1 ? 'día sobre el límite' : 'días sobre el límite'}</span></p>
            </div>
          </div>
        </div>

        {/* Tabla Conciliación */}
        <div 
          className="border rounded-2xl shadow-sm overflow-hidden"
          style={{ backgroundColor: 'var(--bg-elevated)', borderColor: 'var(--border-default)' }}
        >
          <div className="overflow-x-auto">
            {loading ? (
              <div className="p-12 text-center" style={{ color: 'var(--text-secondary)' }}>Cargando marcajes...</div>
            ) : errorCarga ? (
              <div className="p-12 text-center space-y-4" role="alert">
                <p style={{ color: 'var(--status-error)' }}>{errorCarga}</p>
                <button
                  onClick={() => void fetchRegistros()}
                  className="px-4 py-2 rounded-xl text-cuerpo font-bold border"
                  style={{ borderColor: 'var(--border-default)', color: 'var(--text-primary)' }}
                >
                  Reintentar
                </button>
              </div>
            ) : registros.length === 0 ? (
              <div className="p-12 text-center" style={{ color: 'var(--text-secondary)' }}>No hay horas extras registradas en este periodo.</div>
            ) : (
            <table className="w-full min-w-[760px] text-left border-collapse">
              <thead>
                <tr className="border-b" style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-default)' }}>
                  <th className="px-6 py-4 text-caption font-bold uppercase tracking-wider" style={{ color: 'var(--text-secondary)' }}>Trabajador / Fecha</th>
                  <th className="px-6 py-4 text-caption font-bold uppercase tracking-wider text-center" style={{ color: 'var(--text-secondary)' }}>Jornada Ordinaria</th>
                  <th className="px-6 py-4 text-caption font-bold uppercase tracking-wider text-center" style={{ color: 'var(--text-secondary)' }}>Horas Extras</th>
                  <th className="px-6 py-4 text-caption font-bold uppercase tracking-wider text-center" style={{ color: 'var(--text-secondary)' }}>Estado</th>
                  <th className="px-6 py-4 text-caption font-bold uppercase tracking-wider text-right" style={{ color: 'var(--text-secondary)' }}>Aprobación</th>
                </tr>
              </thead>
              <tbody className="divide-y" style={{ borderColor: 'var(--border-default)' }}>
                {registros.map((r) => (
                  <tr key={r.id} className="hover:bg-[var(--bg-surface)] transition-colors">
                    <td className="px-6 py-4">
                      <p className="font-bold break-words" style={{ color: 'var(--text-primary)' }}>{r.trabajadorNombre}</p>
                      <p className="text-caption font-mono" style={{ color: 'var(--text-secondary)' }}>{formatFechaCL(r.fecha)}</p>
                      {r.horasExtra > LIMITE_HORAS_EXTRA_DIA && (
                        <span className="inline-flex mt-2 items-center gap-2 text-caption font-bold px-2 py-1 bg-[color-mix(in_srgb,var(--status-error)_12%,transparent)] text-[var(--status-error)] rounded-md border border-[color-mix(in_srgb,var(--status-error)_30%,transparent)]">
                          <ShieldAlert size={12} aria-hidden /> Excede 2 hrs/día (Art. 31)
                        </span>
                      )}
                    </td>
                    <td className="px-6 py-4 text-center font-mono" style={{ color: 'var(--text-secondary)' }}>{(r.horasOrdinarias ?? 0).toLocaleString('es-CL', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} hrs</td>
                    <td className="px-6 py-4 text-center">
                      <span className={`font-mono font-bold ${r.horasExtra > LIMITE_HORAS_EXTRA_DIA ? 'text-[var(--status-error)]' : 'text-[var(--status-info)]'}`}>{(r.horasExtra ?? 0).toLocaleString('es-CL', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} hrs</span>
                    </td>
                    <td className="px-6 py-4 text-center">
                      {(!r.estadoHorasExtra || r.estadoHorasExtra === "pendiente") && <span className="px-4 py-1 bg-[color-mix(in_srgb,var(--status-warning)_12%,transparent)] text-[var(--status-warning)] text-caption font-bold rounded-full">Pendiente</span>}
                      {r.estadoHorasExtra === "aprobado" && <span className="px-4 py-1 bg-[color-mix(in_srgb,var(--status-success)_12%,transparent)] text-[var(--status-success)] text-caption font-bold rounded-full">Aprobado</span>}
                      {r.estadoHorasExtra === "rechazado" && <span className="px-4 py-1 bg-[color-mix(in_srgb,var(--status-error)_12%,transparent)] text-[var(--status-error)] text-caption font-bold rounded-full">Rechazado</span>}
                    </td>
                    <td className="px-6 py-4 text-right">
                      {(!r.estadoHorasExtra || r.estadoHorasExtra === "pendiente") ? (
                        <div className="flex items-center justify-end gap-2">
                          <button onClick={() => handleRechazar(r.id)} className="p-2 text-[var(--status-error)] hover:bg-[color-mix(in_srgb,var(--status-error)_8%,transparent)] rounded-xl transition-colors" title="Rechazar" aria-label="Rechazar horas extras">
                            <XCircle size={20} aria-hidden />
                          </button>
                          <button onClick={() => handleAprobar(r.id, r.horasExtra)} className="p-2 text-[var(--status-success)] hover:bg-[color-mix(in_srgb,var(--status-success)_8%,transparent)] rounded-xl transition-colors" title="Aprobar para pago" aria-label="Aprobar horas extras para pago">
                            <CheckCircle2 size={20} aria-hidden />
                          </button>
                        </div>
                      ) : (
                        <span className="text-caption font-bold" style={{ color: 'var(--text-secondary)' }}>Procesado</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            )}
          </div>
        </div>

      </motion.div>
    </div>
  );
}
