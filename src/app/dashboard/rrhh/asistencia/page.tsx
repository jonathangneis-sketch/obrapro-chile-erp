"use client";

import { fechaISOChile } from "@/lib/utils/fechaChile";
import React, { useState, useEffect } from "react";
import { Clock, CheckCircle2, XCircle, AlertCircle, Calendar, MapPin, Search, FileText, ArrowRight } from "lucide-react";
import { toast } from "sonner";
import { useAuth } from "@/contexts/AuthContext";
import { ProyectoRepository } from "@/lib/repositories/ProyectoRepository";
import { asistenciaRepository } from "@/lib/repositories/AsistenciaRepository";
import { RRHHRepository } from "@/lib/repositories/RRHHRepo";
import { Proyecto } from "@/lib/domain/proyectos/models";
import { ResumenJornada } from "@/types/asistencia";
import { Trabajador } from "@/types/rrhh";
import { dotacionParaAsistencia } from "@/lib/domain/hr/asistenciaHoy";
import type { TimestampLike } from "@/lib/utils/firestoreTimestamp";
import { motion } from "framer-motion";
import { useRouter } from "next/navigation";
import { EncabezadoPagina } from "@/components/ui/EncabezadoPagina";
import { B2BButton } from "@/components/b2b/B2BButton";

export default function AsistenciaPage() {
  const { sesion, user } = useAuth();
  const organizationId = sesion?.organizationId;
  const router = useRouter();
  
  const [obras, setObras] = useState<Proyecto[]>([]);
  const [obraActiva, setObraActiva] = useState<string>("");
  const [fecha, setFecha] = useState(fechaISOChile());
  const [busqueda, setBusqueda] = useState("");
  
  const [trabajadores, setTrabajadores] = useState<Trabajador[]>([]);
  const [resumenes, setResumenes] = useState<ResumenJornada[]>([]);
  const [cargadoPara, setCargadoPara] = useState<string | null>(null);
  const claveCarga = organizationId && obraActiva && fecha ? `${organizationId}:${obraActiva}:${fecha}` : null;
  const isLoading = claveCarga === null ? obras.length === 0 : cargadoPara !== claveCarga;

  // 1. Cargar Obras
  useEffect(() => {
    if (!organizationId) return;
    ProyectoRepository.getAll().then(proyectos => {
      setObras(proyectos);
      if (proyectos.length > 0) setObraActiva(proyectos[0].id);
    }).catch(err => {
      console.error(err);
      toast.error("Error al cargar centros de costo");
    });
  }, [organizationId]);

  // 2. Cargar Dotación y Resúmenes Diarios (DT)
  useEffect(() => {
    if (!claveCarga || !organizationId || !obraActiva || !fecha) return;
    let cancelado = false;
    const rrhhRepo = new RRHHRepository();
    Promise.all([
      rrhhRepo.listTrabajadores(organizationId, obraActiva),
      asistenciaRepository.getResumenesPorFecha(organizationId, fecha, obraActiva),
    ]).then(([trab, res]) => {
      if (cancelado) return;
      setTrabajadores(dotacionParaAsistencia(trab));
      setResumenes(res);
    }).catch(err => {
      console.error(err);
      if (!cancelado) toast.error("Error al cargar datos de asistencia");
    }).finally(() => { if (!cancelado) setCargadoPara(claveCarga); });
    return () => { cancelado = true; };
  }, [claveCarga, organizationId, obraActiva, fecha]);

  // Combinar datos para la vista
  const asistenciaDisplay = trabajadores.map(t => {
    // El resumen de jornada guarda el ID de documento del trabajador, no su RUT:
    // `/api/asistencia/marcar` resuelve al trabajador con
    // `db.collection("trabajadores").doc(body.trabajadorId)` y `AsistenciaRepository`
    // persiste ese mismo id en `resumen_jornada.trabajadorId`. Cruzar contra `t.rut`
    // (como hacía antes, con el comentario "Asumiendo trabajadorId = rut") no acertaba
    // NUNCA: el tablero mostraba a toda la obra en "pendiente", los KPIs de
    // presentes/ausentes en cero y las horas extra reales no aparecían jamás.
    const res = resumenes.find(r => r.trabajadorId === t.id);
    return {
      ...t,
      estadoJornada: res?.estadoJornada || "pendiente",
      entrada: res?.entrada,
      salida: res?.salida,
      anomalias: res?.anomalias || [],
      resumenId: res?.id,
      horasExtra: res?.horasExtra || 0,
      estadoHorasExtra: res?.estadoHorasExtra || "pendiente",
      horasExtraAprobadas: res?.horasExtraAprobadas || 0,
    };
  }).filter(t => 
    t.nombres?.toLowerCase().includes(busqueda.toLowerCase()) || 
    t.apellidos?.toLowerCase().includes(busqueda.toLowerCase()) || 
    t.rut?.includes(busqueda)
  );

  const handleAprobarHorasExtra = async (resumenId: string, horas: number, estado: "aprobado" | "rechazado") => {
    if (!organizationId || !user) return;
    try {
      const idToken = await user.getIdToken();
      const res = await fetch(`/api/rrhh/conciliacion/${resumenId}/aprobar`, {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${idToken}` },
        body: JSON.stringify({ estado, horasAprobadas: horas }),
      });
      const data: { error?: string; horasAprobadas?: number; recortadaAlMarcaje?: boolean } =
        await res.json().catch(() => ({}));
      if (!res.ok) {
        toast.error(data.error ?? "No se pudieron actualizar las horas extras.");
        return;
      }

      const aplicadas = data.horasAprobadas ?? (estado === "aprobado" ? horas : 0);
      toast.success(
        estado === "rechazado"
          ? "Horas extras rechazadas"
          : data.recortadaAlMarcaje
            ? `Aprobadas ${aplicadas} hrs — ajustado al marcaje registrado.`
            : "Horas extras aprobadas",
      );

      setResumenes(prev => prev.map(r => 
        r.id === resumenId 
          ? { ...r, estadoHorasExtra: estado, horasExtraAprobadas: aplicadas }
          : r
      ));
    } catch(err) {
      console.error(err);
      toast.error("Error al actualizar horas extras");
    }
  };

  const stats = {
    presentes: asistenciaDisplay.filter(t => t.estadoJornada === "completa" || t.estadoJornada === "parcial").length,
    ausentes: asistenciaDisplay.filter(t => t.estadoJornada === "ausente").length,
    licencias: trabajadores.filter(t => t.estado === "licencia").length,
    pendientes: asistenciaDisplay.filter(t => t.estadoJornada === "pendiente").length,
    total: trabajadores.length
  };

  const formatHora = (t: TimestampLike | string | null | undefined) => {
    if (!t) return "--:--";
    if (typeof t === "string") return t.substring(11, 16); 
    if (typeof t.toDate === "function") return t.toDate().toLocaleTimeString("es-CL", { hour: '2-digit', minute: '2-digit' });
    return "--:--";
  };

  return (
    <div 
      className="min-h-full bg-[var(--bg-base)] font-sans"
    >
      <motion.div 
        className="mx-auto w-full max-w-7xl space-y-6 p-4 @md:p-6 @3xl:p-8"
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.3 }}
      >
        
        {/* Header */}
        <EncabezadoPagina
          seccion="Recursos humanos"
          icono={Clock}
          titulo="Libro de asistencia oficial"
          descripcion="Registro diario automatizado mediante validación QR y geocerca. Los marcajes son inalterables según normativa."
          acciones={
            <B2BButton
              onClick={() => router.push("/dashboard/rrhh/fiscalizacion-dt")}
              className="flex"
            >
              Exportar Libro XML DT <ArrowRight size={18} aria-hidden />
            </B2BButton>
          }
        >
          <div className="mt-4 flex flex-wrap items-center gap-2">
            <span className="px-4 py-1 bg-[color-mix(in_srgb,var(--status-info)_12%,transparent)] text-[var(--status-info)] text-caption font-bold rounded-full border border-[color-mix(in_srgb,var(--status-info)_30%,transparent)]">
              Libro Digital (Solo Lectura)
            </span>
            <span className="px-4 py-1 bg-[var(--border-subtle)] text-[var(--text-secondary)] text-caption font-bold rounded-full">
              Cumplimiento DT Res. 38
            </span>
          </div>
        </EncabezadoPagina>

        {/* Filtros Globales */}
        <div 
          className="p-4 @md:p-6 rounded-2xl shadow-sm border grid grid-cols-1 @3xl:grid-cols-12 gap-4"
          style={{ backgroundColor: 'var(--bg-elevated)', borderColor: 'var(--border-default)' }}
        >
          <div className="@3xl:col-span-4 space-y-2">
            <label htmlFor="asistencia-obra" className="text-cuerpo font-bold flex items-center gap-2" style={{ color: 'var(--text-secondary)' }}>
              <MapPin size={16} className="text-[var(--status-info)]"/> Centro de Costo / Obra
            </label>
            <select 
              id="asistencia-obra"
              value={obraActiva}
              onChange={(e) => setObraActiva(e.target.value)}
              disabled={obras.length === 0}
              className="w-full px-4 py-4 rounded-xl outline-none foco-visible font-medium disabled:opacity-50 border"
              style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-default)', color: 'var(--text-primary)' }}
            >
              {obras.length === 0 && <option>Cargando obras...</option>}
              {obras.map(o => (
                <option key={o.id} value={o.id}>{o.nombre}</option>
              ))}
            </select>
          </div>

          <div className="@3xl:col-span-3 space-y-2">
            <label htmlFor="asistencia-fecha" className="text-cuerpo font-bold flex items-center gap-2" style={{ color: 'var(--text-secondary)' }}>
              <Calendar size={16} className="text-[var(--status-info)]"/> Fecha
            </label>
            <input 
              id="asistencia-fecha"
              type="date" 
              value={fecha}
              onChange={(e) => setFecha(e.target.value)}
              className="w-full px-4 py-4 rounded-xl outline-none foco-visible font-medium border"
              style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-default)', color: 'var(--text-primary)' }} 
            />
          </div>

          <div className="@3xl:col-span-5 space-y-2">
            <label htmlFor="asistencia-buscar-trabajador" className="text-cuerpo font-bold flex items-center gap-2" style={{ color: 'var(--text-secondary)' }}>
              <Search size={16} className="text-[var(--status-info)]"/> Buscar Trabajador
            </label>
            <div className="relative">
              <input id="asistencia-buscar-trabajador" 
                type="text" 
                placeholder="RUT o Apellidos..." 
                value={busqueda}
                onChange={(e) => setBusqueda(e.target.value)}
                className="w-full pl-10 pr-4 py-4 rounded-xl outline-none foco-visible border"
                style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-default)', color: 'var(--text-primary)' }} 
              />
              <Search size={18} className="absolute left-3 top-1/2 -translate-y-1/2 text-[var(--text-muted)]" />
            </div>
          </div>
        </div>

        {/* Resumen del Día */}
        {isLoading ? (
          <div className="text-center py-8" style={{ color: 'var(--text-secondary)' }}>Cargando marcajes...</div>
        ) : (
          <motion.div 
            initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.1 }}
          >
            <div className="grid grid-cols-2 @xl:grid-cols-3 @4xl:grid-cols-5 gap-4 @md:gap-4 mb-6">
              <div 
                className="p-4 rounded-2xl border flex flex-col items-center justify-center text-center shadow-sm"
                style={{ backgroundColor: 'var(--bg-elevated)', borderColor: 'var(--border-default)' }}
              >
                <span className="text-titulo font-black" style={{ color: 'var(--text-primary)' }}>{stats.total}</span>
                <span className="text-caption font-bold uppercase tracking-wider mt-2" style={{ color: 'var(--text-secondary)' }}>Dotación Obra</span>
              </div>
              <div className="bg-[color-mix(in_srgb,var(--status-success)_8%,transparent)] p-4 rounded-2xl border border-[color-mix(in_srgb,var(--status-success)_30%,transparent)] flex flex-col items-center justify-center text-center shadow-sm">
                <span className="text-titulo font-black text-[var(--status-success)]">{stats.presentes}</span>
                <span className="text-caption font-bold text-[var(--status-success)] uppercase tracking-wider mt-2">Presentes</span>
              </div>
              <div className="bg-[color-mix(in_srgb,var(--status-error)_8%,transparent)] p-4 rounded-2xl border border-[color-mix(in_srgb,var(--status-error)_30%,transparent)] flex flex-col items-center justify-center text-center shadow-sm">
                <span className="text-titulo font-black text-[var(--status-error)]">{stats.ausentes}</span>
                <span className="text-caption font-bold text-[var(--status-error)] uppercase tracking-wider mt-2">Ausentes</span>
              </div>
              <div className="bg-[color-mix(in_srgb,var(--status-info)_8%,transparent)] p-4 rounded-2xl border border-[color-mix(in_srgb,var(--status-info)_30%,transparent)] flex flex-col items-center justify-center text-center shadow-sm">
                <span className="text-titulo font-black text-[var(--status-info)]">{stats.licencias}</span>
                <span className="text-caption font-bold text-[var(--status-info)] uppercase tracking-wider mt-2">Licencias</span>
              </div>
              <div className={`p-4 rounded-2xl border flex flex-col items-center justify-center text-center shadow-sm ${stats.pendientes > 0 ? 'bg-[color-mix(in_srgb,var(--status-warning)_8%,transparent)] border-[color-mix(in_srgb,var(--status-warning)_30%,transparent)] ' : 'bg-[var(--bg-elevated)] border-[var(--border-subtle)] '}`}>
                <span className={`text-titulo font-black ${stats.pendientes > 0 ? 'text-[var(--status-warning)] ' : 'text-[var(--text-muted)] '}`}>{stats.pendientes}</span>
                <span className={`text-caption font-bold uppercase tracking-wider mt-2 ${stats.pendientes > 0 ? 'text-[var(--status-warning)] ' : 'text-[var(--text-muted)] '}`}>Sin Marcar</span>
              </div>
            </div>

            {/* Lista de Trabajadores */}
            <div 
              className="border rounded-2xl shadow-sm overflow-hidden"
              style={{ backgroundColor: 'var(--bg-elevated)', borderColor: 'var(--border-default)' }}
            >
              <div 
                className="p-4 border-b flex flex-wrap items-center justify-between gap-2"
                style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-default)' }}
              >
                <h2 className="font-bold flex items-center gap-2" style={{ color: 'var(--text-primary)' }}>
                  <FileText size={18} style={{ color: 'var(--text-secondary)' }} />
                  Registro Diario de Asistencia
                </h2>
                {stats.pendientes > 0 && (
                  <span className="flex items-center gap-2 text-caption font-bold text-[var(--status-warning)] bg-[color-mix(in_srgb,var(--status-warning)_12%,transparent)] px-4 py-1 rounded-full">
                    <AlertCircle size={14} /> {stats.pendientes} sin marcar
                  </span>
                )}
              </div>
              
              <div className="divide-y" style={{ borderColor: 'var(--border-default)' }}>
                {asistenciaDisplay.map((trabajador) => (
                  <div key={trabajador.id} className="p-4 @md:p-6 flex flex-col @4xl:flex-row @4xl:items-center justify-between gap-4 hover:bg-[var(--bg-elevated)] transition-colors">
                    
                    {/* Info Trabajador */}
                    <div className="flex items-start gap-4 flex-1 min-w-0">
                       <div className={`w-10 h-10 rounded-full flex items-center justify-center font-bold text-cuerpo shrink-0 border ${
                          trabajador.estadoJornada === "completa" || trabajador.estadoJornada === "parcial" 
                          ? "bg-[color-mix(in_srgb,var(--status-success)_12%,transparent)] text-[var(--status-success)] border-[color-mix(in_srgb,var(--status-success)_50%,transparent)] "
                          : trabajador.estadoJornada === "ausente"
                          ? "bg-[color-mix(in_srgb,var(--status-error)_12%,transparent)] text-[var(--status-error)] border-[color-mix(in_srgb,var(--status-error)_50%,transparent)] "
                          : trabajador.estado === "licencia"
                          ? "bg-[color-mix(in_srgb,var(--status-info)_12%,transparent)] text-[var(--status-info)] border-[color-mix(in_srgb,var(--status-info)_50%,transparent)] "
                          : "bg-[var(--bg-base)] text-[var(--text-secondary)] border-[var(--border-subtle)] "
                        }`}>
                        {trabajador.nombres.charAt(0)}{trabajador.apellidos.charAt(0)}
                      </div>
                      <div className="min-w-0">
                        <h3 className="font-bold text-cuerpo leading-tight break-words" style={{ color: 'var(--text-primary)' }}>
                          {trabajador.nombres} {trabajador.apellidos}
                        </h3>
                        <p className="text-cuerpo font-medium mt-2" style={{ color: 'var(--text-secondary)' }}>{trabajador.cargoId}</p>
                        <div className="flex flex-wrap items-center gap-2 mt-2">
                          <span className="text-caption font-mono" style={{ color: 'var(--text-secondary)' }}>{trabajador.rut}</span>
                          {trabajador.anomalias?.includes("fuera_geocerca") && (
                            <span className="text-caption bg-[color-mix(in_srgb,var(--status-error)_12%,transparent)] text-[var(--status-error)] px-2 py-0.5 rounded border border-[color-mix(in_srgb,var(--status-error)_30%,transparent)] flex items-center gap-2">
                              <AlertCircle size={10}/> Fuera Geocerca
                            </span>
                          )}
                          {(trabajador.horasExtra) > 0 && (
                            <div className="flex items-center gap-2">
                              {trabajador.estadoHorasExtra === "pendiente" ? (
                                <div className="flex items-center gap-2 bg-[color-mix(in_srgb,var(--status-warning)_8%,transparent)] border border-[color-mix(in_srgb,var(--status-warning)_30%,transparent)] rounded-md px-2 py-0.5">
                                  <span className="text-caption text-[var(--status-warning)] flex items-center gap-2 font-bold">
                                    <Clock size={10}/> {trabajador.horasExtra.toFixed(1)} hrs extra
                                  </span>
                                  <div className="h-3 w-px bg-[color-mix(in_srgb,var(--status-warning)_20%,transparent)] mx-1"></div>
                                  <button onClick={() => trabajador.resumenId && handleAprobarHorasExtra(trabajador.resumenId, trabajador.horasExtra, "aprobado")} className="text-caption text-[var(--status-success)] hover:text-[var(--status-success)] font-bold hover:bg-[color-mix(in_srgb,var(--status-success)_8%,transparent)] px-1 rounded transition-colors" title="Aprobar">✓</button>
                                  <button onClick={() => trabajador.resumenId && handleAprobarHorasExtra(trabajador.resumenId, 0, "rechazado")} className="text-caption text-[var(--status-error)] hover:text-[var(--status-error)] font-bold hover:bg-[color-mix(in_srgb,var(--status-error)_8%,transparent)] px-1 rounded transition-colors" title="Rechazar">✕</button>
                                </div>
                              ) : trabajador.estadoHorasExtra === "aprobado" ? (
                                <span className="text-caption bg-[color-mix(in_srgb,var(--status-success)_12%,transparent)] text-[var(--status-success)] px-2 py-0.5 rounded border border-[color-mix(in_srgb,var(--status-success)_30%,transparent)] flex items-center gap-2 font-bold">
                                  <CheckCircle2 size={10}/> {trabajador.horasExtraAprobadas?.toFixed(1)} hrs aprob.
                                </span>
                              ) : (
                                <span className="text-caption bg-[color-mix(in_srgb,var(--status-error)_12%,transparent)] text-[var(--status-error)] px-2 py-0.5 rounded border border-[color-mix(in_srgb,var(--status-error)_30%,transparent)] flex items-center gap-2 font-bold line-through">
                                  <XCircle size={10}/> {trabajador.horasExtra.toFixed(1)} hrs
                                </span>
                              )}
                            </div>
                          )}
                        </div>
                      </div>
                    </div>

                    {/* Acciones de Estado (Sólo Lectura en ERP) */}
                    <div className="flex flex-wrap items-center gap-2 @4xl:justify-center">
                      <div className={`flex items-center gap-2 px-4 py-2 rounded-lg text-cuerpo font-bold border ${trabajador.estadoJornada === "completa" || trabajador.estadoJornada === "parcial" ? "bg-[color-mix(in_srgb,var(--status-success)_12%,transparent)] border-[color-mix(in_srgb,var(--status-success)_50%,transparent)] text-[var(--status-success)] " : "bg-[var(--bg-base)] border-[var(--border-subtle)] text-[var(--text-muted)] "}`}>
                        <CheckCircle2 size={16} /> {trabajador.estadoJornada === "parcial" ? "Parcial" : "Presente"}
                      </div>
                      <div className={`flex items-center gap-2 px-4 py-2 rounded-lg text-cuerpo font-bold border ${trabajador.estadoJornada === "ausente" ? "bg-[color-mix(in_srgb,var(--status-error)_12%,transparent)] border-[color-mix(in_srgb,var(--status-error)_50%,transparent)] text-[var(--status-error)] " : "bg-[var(--bg-base)] border-[var(--border-subtle)] text-[var(--text-muted)] "}`}>
                        <XCircle size={16} /> Ausente
                      </div>
                      <div className={`flex items-center gap-2 px-4 py-2 rounded-lg text-cuerpo font-bold border ${trabajador.estado === "licencia" ? "bg-[color-mix(in_srgb,var(--status-info)_12%,transparent)] border-[color-mix(in_srgb,var(--status-info)_50%,transparent)] text-[var(--status-info)] " : "bg-[var(--bg-base)] border-[var(--border-subtle)] text-[var(--text-muted)] "}`}>
                        Licencia
                      </div>
                    </div>

                    {/* Tiempos de Marcaje */}
                    <div className="flex items-center gap-4 @4xl:w-48 @4xl:justify-end shrink-0">
                      <div className="flex flex-col items-center">
                        <span className="text-caption font-bold uppercase tracking-wider mb-2" style={{ color: 'var(--text-secondary)' }}>Entrada</span>
                        <div 
                          className="px-4 py-2 border rounded-md text-cuerpo font-mono min-w-[60px] text-center"
                          style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-default)', color: 'var(--text-primary)' }}
                        >
                          {formatHora(trabajador.entrada)}
                        </div>
                      </div>
                      <div className="flex flex-col items-center">
                        <span className="text-caption font-bold uppercase tracking-wider mb-2" style={{ color: 'var(--text-secondary)' }}>Salida</span>
                        <div 
                          className="px-4 py-2 border rounded-md text-cuerpo font-mono min-w-[60px] text-center"
                          style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-default)', color: 'var(--text-primary)' }}
                        >
                          {formatHora(trabajador.salida)}
                        </div>
                      </div>
                    </div>

                  </div>
                ))}
                {asistenciaDisplay.length === 0 && (
                  <div className="p-8 text-center font-medium" style={{ color: 'var(--text-secondary)' }}>
                    No se encontraron trabajadores en esta obra para la búsqueda actual.
                  </div>
                )}
              </div>
            </div>
          </motion.div>
        )}

      </motion.div>
    </div>
  );
}
