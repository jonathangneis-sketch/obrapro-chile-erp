"use client";

import React, { useCallback, useEffect, useState } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { toast, Toaster } from "sonner";
import { rrhhDocumentosApplicationService } from "@/lib/services/rrhhDocumentosApplicationService";
import { organizacionRepository } from "@/lib/repositories/OrganizacionRepository";
import type { Trabajador, ContratoTrabajo, Finiquito } from "@/types/rrhh";
import { Loader2, Download, FileText, Building2, Clock } from "lucide-react";
import { motion } from "framer-motion";

export default function FiscalizacionDTPage() {
  const { user, sesion, loading: authLoading, isAnonymous } = useAuth();
  const organizationId = sesion?.organizationId;
  const [trabajadores, setTrabajadores] = useState<Record<string, Trabajador>>({});
  const [contratos, setContratos] = useState<ContratoTrabajo[]>([]);
  const [finiquitos, setFiniquitos] = useState<Finiquito[]>([]);
  const [orgPerfil, setOrgPerfil] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [isExporting, setIsExporting] = useState<string | null>(null);

  const cargar = useCallback(async () => {
    if (authLoading || !organizationId || isAnonymous) return;
    setLoading(true);
    try {
      const [perfil, trList, contList, finiqList] = await Promise.all([
        organizacionRepository.getPerfil(organizationId),
        rrhhDocumentosApplicationService.listTrabajadores(organizationId),
        rrhhDocumentosApplicationService.listContratos<ContratoTrabajo>(organizationId),
        rrhhDocumentosApplicationService.listFiniquitos<Finiquito>(organizationId),
      ]);
      setOrgPerfil(perfil);
      
      const trMap: Record<string, Trabajador> = {};
      trList.forEach((t) => { trMap[t.id] = t; });
      setTrabajadores(trMap);
      setContratos(contList);
      setFiniquitos(finiqList);
    } catch (error) {
      console.error("Error cargando datos:", error);
      toast.error("No se pudieron cargar los datos.");
    } finally {
      setLoading(false);
    }
  }, [organizationId, authLoading, isAnonymous]);

  useEffect(() => {
    cargar();
  }, [cargar]);

  const rutEmpresa = orgPerfil?.rut || "11111111-1";
  const razonSocial = orgPerfil?.nombre || orgPerfil?.razonSocial || "Empresa Desconocida";

  const handleExportarContrato = async (c: ContratoTrabajo) => {
    setIsExporting(c.id);
    try {
      const payload = {
        tipo: "contrato",
        rutEmpresa,
        razonSocial,
        rutTrabajador: c.trabajadorRut || c.trabajadorId,
        nombreTrabajador: c.trabajadorNombre,
        cargo: c.cargo,
        sueldoBase: c.sueldoBase,
        fechaInicio: c.fechaInicio?.toDate?.()?.toISOString().slice(0, 10) || new Date().toISOString().slice(0, 10),
        tipoContrato: c.tipoContrato,
        jornada: "completa",
        horasSemanales: 42,
      };
      
      if (c.fechaTermino) {
        (payload as any).fechaTermino = c.fechaTermino?.toDate?.()?.toISOString().slice(0, 10);
      }

      await downloadXML(payload, `DT_contrato_${c.trabajadorRut}.xml`);
      toast.success("XML generado correctamente.");
    } catch (error) {
      toast.error("Error generando XML.");
      console.error(error);
    } finally {
      setIsExporting(null);
    }
  };

  const handleExportarFiniquito = async (f: Finiquito) => {
    setIsExporting(f.id);
    try {
      const trabajador = trabajadores[f.trabajadorId];
      if (!trabajador) {
        toast.error("Trabajador no encontrado");
        setIsExporting(null);
        return;
      }
      
      const payload = {
        tipo: "finiquito",
        rutEmpresa,
        razonSocial,
        rutTrabajador: trabajador.rut,
        nombreTrabajador: `${trabajador.nombres} ${trabajador.apellidos}`,
        cargo: "Trabajador",
        sueldoBase: trabajador.sueldoBase,
        fechaInicio: trabajador.fechaIngreso?.toDate?.()?.toISOString().slice(0, 10) || new Date().toISOString().slice(0, 10),
        fechaTermino: f.fechaTermino?.toDate?.()?.toISOString().slice(0, 10) || new Date().toISOString().slice(0, 10),
        tipoContrato: trabajador.tipoContrato,
        causalTermino: f.causal,
        montoFiniquito: f.total,
        montoIndemnizacion: f.indemnizacion,
        jornada: "completa",
      };

      await downloadXML(payload, `DT_finiquito_${trabajador.rut}.xml`);
      toast.success("XML generado correctamente.");
    } catch (error) {
      toast.error("Error generando XML.");
      console.error(error);
    } finally {
      setIsExporting(null);
    }
  };

  const handleExportarAsistencia = async () => {
    setIsExporting("asistencia");
    try {
      const payload = {
        tipo: "libro_asistencia",
        rutEmpresa,
        razonSocial,
        mes: new Date().toISOString().slice(0, 7)
      };
      await downloadXML(payload, `DT_LibroAsistencia_${new Date().toISOString().slice(0, 7)}.xml`);
      toast.success("Libro de asistencia generado correctamente.");
    } catch (error) {
      toast.error("Error generando XML.");
      console.error(error);
    } finally {
      setIsExporting(null);
    }
  };

  const downloadXML = async (payload: any, filenameFallback: string) => {
    const token = await user?.getIdToken();
    const res = await fetch("/api/integraciones/dt", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Authorization": `Bearer ${token}`
      },
      body: JSON.stringify(payload),
    });
    
    if (!res.ok) throw new Error("Error en request API DT");
    
    const blob = await res.blob();
    const url = window.URL.createObjectURL(blob);
    
    const contentDisposition = res.headers.get("Content-Disposition");
    let filename = filenameFallback;
    if (contentDisposition && contentDisposition.includes("filename=")) {
      const match = contentDisposition.match(/filename="(.+)"/);
      if (match) filename = match[1];
    }
    
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    window.URL.revokeObjectURL(url);
  };

  if (loading) {
    return (
      <div className="p-10 text-center">
        <Loader2 className="animate-spin mx-auto mb-4" size={32} />
        <p className="text-[var(--text-muted)]">Cargando datos para Dirección del Trabajo...</p>
      </div>
    );
  }

  return (
    <div className="p-6 md:p-8 max-w-7xl mx-auto space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-500">
      <Toaster position="top-right" />
      
      <div className="flex flex-col gap-2">
        <h1 className="text-2xl font-black tracking-tight text-[var(--text-primary)]">
          Portal Fiscalización Dirección del Trabajo
        </h1>
        <p className="text-sm text-[var(--text-secondary)]">
          Generación manual de archivos XML estructurados según el estándar de la DT (Ley 20.123 subcontratación). 
          Selecciona un contrato o finiquito para exportarlo y luego cárgalo manualmente en <a href="https://portal.dt.gob.cl" target="_blank" rel="noreferrer" className="text-blue-500 hover:underline">portal.dt.gob.cl</a>.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
        
        {/* Asistencia Section (Nuevo Dictamen DT) */}
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          className="bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-2xl overflow-hidden shadow-sm lg:col-span-2"
        >
          <div className="p-5 border-b border-[var(--border-subtle)] bg-[var(--bg-elevated)] flex items-center justify-between">
             <div className="flex items-center gap-3">
               <Clock className="text-emerald-500" size={20} />
               <h2 className="font-bold text-[var(--text-primary)]">Libro de Asistencia Electrónico (Dictamen 2927/58)</h2>
             </div>
             <button
                onClick={handleExportarAsistencia}
                disabled={isExporting === "asistencia"}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-emerald-500 text-white text-[13px] font-bold hover:bg-emerald-600 disabled:opacity-50 transition-colors"
             >
                {isExporting === "asistencia" ? <Loader2 size={16} className="animate-spin" /> : <Download size={16} />}
                Exportar Libro Mes Actual
             </button>
          </div>
          <div className="p-6">
             <p className="text-sm text-[var(--text-secondary)]">Genera el archivo consolidado XML requerido por la Inspección del Trabajo, incluyendo el Hash de inmutabilidad y geolocalización de cada marcaje.</p>
          </div>
        </motion.div>

        {/* Contratos Section */}
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          className="bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-2xl overflow-hidden shadow-sm"
        >
          <div className="p-5 border-b border-[var(--border-subtle)] bg-[var(--bg-elevated)] flex items-center gap-3">
            <Building2 className="text-[var(--primary)]" size={20} />
            <h2 className="font-bold text-[var(--text-primary)]">Contratos Registrados</h2>
          </div>
          <div className="overflow-x-auto max-h-[500px] overflow-y-auto">
            <table className="w-full text-left">
              <thead className="bg-[var(--bg-elevated)] border-b border-[var(--border-subtle)] sticky top-0">
                <tr>
                  <th className="px-4 py-3 text-[11px] font-extrabold uppercase tracking-[0.2em] text-[var(--text-muted)]">Trabajador</th>
                  <th className="px-4 py-3 text-[11px] font-extrabold uppercase tracking-[0.2em] text-[var(--text-muted)]">Inicio</th>
                  <th className="px-4 py-3 text-[11px] font-extrabold uppercase tracking-[0.2em] text-[var(--text-muted)] text-right">XML DT</th>
                </tr>
              </thead>
              <tbody>
                {contratos.length === 0 && (
                  <tr>
                    <td colSpan={3} className="p-6 text-center text-sm text-[var(--text-muted)]">No hay contratos registrados.</td>
                  </tr>
                )}
                {contratos.map(c => (
                  <tr key={c.id} className="border-b border-[var(--border-subtle)] hover:bg-[var(--bg-elevated)] transition-colors">
                    <td className="px-4 py-3 text-[12px]">
                      <div className="font-semibold text-[var(--text-primary)]">{c.trabajadorNombre}</div>
                      <div className="text-[var(--text-secondary)] font-mono text-[11px]">{c.trabajadorRut}</div>
                    </td>
                    <td className="px-4 py-3 text-[12px] font-mono text-[var(--text-secondary)]">
                      {c.fechaInicio?.toDate?.()?.toLocaleDateString("es-CL") || "N/A"}
                    </td>
                    <td className="px-4 py-3 text-right">
                      <button
                        onClick={() => handleExportarContrato(c)}
                        disabled={isExporting !== null}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[var(--primary)] text-white text-[11px] font-bold hover:bg-blue-600 disabled:opacity-50 transition-colors"
                      >
                        {isExporting === c.id ? <Loader2 size={12} className="animate-spin" /> : <FileText size={12} />}
                        Exportar
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </motion.div>

        {/* Finiquitos Section */}
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.1 }}
          className="bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-2xl overflow-hidden shadow-sm"
        >
          <div className="p-5 border-b border-[var(--border-subtle)] bg-[var(--bg-elevated)] flex items-center gap-3">
            <FileText className="text-amber-500" size={20} />
            <h2 className="font-bold text-[var(--text-primary)]">Finiquitos Registrados</h2>
          </div>
          <div className="overflow-x-auto max-h-[500px] overflow-y-auto">
            <table className="w-full text-left">
              <thead className="bg-[var(--bg-elevated)] border-b border-[var(--border-subtle)] sticky top-0">
                <tr>
                  <th className="px-4 py-3 text-[11px] font-extrabold uppercase tracking-[0.2em] text-[var(--text-muted)]">Trabajador RUT</th>
                  <th className="px-4 py-3 text-[11px] font-extrabold uppercase tracking-[0.2em] text-[var(--text-muted)]">Término</th>
                  <th className="px-4 py-3 text-[11px] font-extrabold uppercase tracking-[0.2em] text-[var(--text-muted)] text-right">XML DT</th>
                </tr>
              </thead>
              <tbody>
                {finiquitos.length === 0 && (
                  <tr>
                    <td colSpan={3} className="p-6 text-center text-sm text-[var(--text-muted)]">No hay finiquitos registrados.</td>
                  </tr>
                )}
                {finiquitos.map(f => (
                  <tr key={f.id} className="border-b border-[var(--border-subtle)] hover:bg-[var(--bg-elevated)] transition-colors">
                    <td className="px-4 py-3 text-[12px]">
                      <div className="font-semibold text-[var(--text-primary)]">{trabajadores[f.trabajadorId]?.nombres} {trabajadores[f.trabajadorId]?.apellidos}</div>
                      <div className="text-[var(--text-secondary)] font-mono text-[11px]">{f.trabajadorId}</div>
                    </td>
                    <td className="px-4 py-3 text-[12px] font-mono text-[var(--text-secondary)]">
                      {f.fechaTermino?.toDate?.()?.toLocaleDateString("es-CL") || "N/A"}
                    </td>
                    <td className="px-4 py-3 text-right">
                      <button
                        onClick={() => handleExportarFiniquito(f)}
                        disabled={isExporting !== null}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-amber-500 text-white text-[11px] font-bold hover:bg-amber-600 disabled:opacity-50 transition-colors"
                      >
                        {isExporting === f.id ? <Loader2 size={12} className="animate-spin" /> : <Download size={12} />}
                        Exportar
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </motion.div>

      </div>
    </div>
  );
}
