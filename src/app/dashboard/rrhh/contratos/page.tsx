"use client";

import React, { useState, useEffect, useCallback } from "react";
import { BackLink } from "@/components/kernel/BackLink";
import { AlertCircle, Clock, FileSignature, FileWarning, Search, ChevronRight, PenTool } from "lucide-react";
import { toast } from "sonner";
import { useAuth } from "@/contexts/AuthContext";
import { RRHHDocumentosRepository } from "@/lib/repositories/RRHHDocumentosRepository";
import { Trabajador } from "@/types/rrhh";
import ContratoFormModal from "@/components/rrhh/ContratoFormModal";

export default function ContratosPage() {
  /**
   * ⚠ FIX (ago-2026): esta línea decía `const { organizationId } = useAuth()`,
   * pero `AuthContextType` nunca expuso `organizationId` a nivel raíz — la
   * tenancy vive en `sesion.organizationId` (ver AuthContext.tsx). El
   * destructuring devolvía `undefined`, así que el `if (!organizationId) return`
   * de más abajo cortaba SIEMPRE y la pantalla se quedaba cargando para
   * siempre, sin ningún error visible en consola.
   */
  const { sesion } = useAuth();
  const organizationId = sesion?.organizationId;
  const [search, setSearch] = useState("");
  const [modalOpen, setModalOpen] = useState(false);

  const [trabajadores, setTrabajadores] = useState<Trabajador[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  const cargarTrabajadores = useCallback(() => {
    if (!organizationId) return;
    setIsLoading(true);
    RRHHDocumentosRepository.listTrabajadoresActivos(organizationId)
      .then(res => setTrabajadores(res))
      .catch(err => {
        console.error(err);
        toast.error("Error al cargar trabajadores");
      })
      .finally(() => setIsLoading(false));
  }, [organizationId]);

  useEffect(() => {
    cargarTrabajadores();
  }, [cargarTrabajadores]);

  // Funciones helpers de fecha
  const getMillis = (t: any) => {
    if (!t) return 0;
    if (t.toMillis) return t.toMillis();
    if (t.seconds) return t.seconds * 1000;
    return new Date(t).getTime();
  };

  const getFormatDate = (t: any) => {
    const ms = getMillis(t);
    if (!ms) return "N/A";
    return new Date(ms).toLocaleDateString("es-CL");
  };

  const formatTipoContrato = (tipo: string) => {
    switch(tipo) {
      case "plazo_fijo": return "Plazo Fijo";
      case "por_faena": return "Obra/Faena";
      case "indefinido": return "Indefinido";
      case "subcontrato": return "Subcontrato";
      default: return tipo;
    }
  };

  // 1. Escrituración Pendiente (Sin PDF de Contrato)
  const onboardingPendientes = trabajadores.filter(t => {
    const docUrl = (t as any).documentos?.contratoUrl || t.urlContratoAdjunto;
    return !docUrl;
  }).map(t => {
    const isCorto = t.tipoContrato === "por_faena" || t.tipoContrato === "plazo_fijo";
    const diasLegales = isCorto ? 5 : 15;
    
    const msIngreso = getMillis(t.fechaIngreso);
    const diasPasados = msIngreso ? Math.floor((Date.now() - msIngreso) / (1000 * 60 * 60 * 24)) : 0;
    const diasRestantes = diasLegales - diasPasados;

    return {
      id: t.id,
      rut: t.rut,
      name: `${t.nombres} ${t.apellidos}`,
      cargo: t.cargoId || "Sin Cargo",
      tipo: formatTipoContrato(t.tipoContrato),
      fechaIngreso: getFormatDate(t.fechaIngreso),
      diasLegales,
      diasRestantes
    };
  });

  // 2. Vencimientos a Plazo Fijo/Faena (Próximos 30 días o vencidos)
  const contratosVencimiento = trabajadores.filter(t => {
    if (t.tipoContrato !== "plazo_fijo" && t.tipoContrato !== "por_faena") return false;
    if (!t.fechaTermino) return false;
    
    const msTermino = getMillis(t.fechaTermino);
    const diasRestantes = Math.floor((msTermino - Date.now()) / (1000 * 60 * 60 * 24));
    
    return diasRestantes <= 30; // Mostrar vencimientos a 30 días
  }).map(t => {
    const msTermino = getMillis(t.fechaTermino);
    const diasRestantes = Math.floor((msTermino - Date.now()) / (1000 * 60 * 60 * 24));

    return {
      id: t.id,
      rut: t.rut,
      name: `${t.nombres} ${t.apellidos}`,
      cargo: t.cargoId || "Sin Cargo",
      tipo: formatTipoContrato(t.tipoContrato),
      venceEn: getFormatDate(t.fechaTermino),
      diasRestantes,
      renovaciones: 0 // TODO: Se debe leer desde la subcolección anexosFaena en el futuro
    };
  }).sort((a, b) => a.diasRestantes - b.diasRestantes);

  const handleRenovar = (contrato: any) => {
    if (contrato.renovaciones >= 1) {
      toast.error(`¡Atención! La segunda renovación transformará el contrato de ${contrato.name} a Indefinido automáticamente (Art. 159 N°4).`, {
        duration: 5000,
        icon: <AlertCircle className="text-rose-500" />
      });
    } else {
      toast.success(`Iniciando anexo de renovación para ${contrato.name}`);
    }
  };

  return (
    <div className="flex flex-col gap-6 p-4 md:p-8 min-h-screen bg-zinc-50 dark:bg-[#050505]">
      <div className="max-w-[1200px] mx-auto w-full flex flex-col gap-5">
        <BackLink href="/dashboard/rrhh" label="Centro de Operaciones RRHH" />
        
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
          <div>
            <h1 className="text-2xl md:text-3xl font-black text-zinc-900 dark:text-white tracking-tight flex items-center gap-3">
              <FileSignature className="text-blue-500" size={28} />
              Contratos y Anexos
            </h1>
            <p className="text-zinc-500 dark:text-zinc-400 mt-1 text-sm max-w-2xl">
              Gestión documental, contratos laborales y anexos legales.
            </p>
          </div>
          <button 
            onClick={() => setModalOpen(true)}
            className="inline-flex items-center justify-center gap-2 px-5 py-2.5 bg-zinc-900 dark:bg-white text-white dark:text-zinc-900 font-bold rounded-xl shadow-sm hover:scale-[1.02] transition-transform"
          >
            <FileSignature size={18} />
            Crear Contrato
          </button>
        </div>

        {isLoading ? (
          <div className="py-20 text-center text-zinc-500 font-medium">Cargando nómina de trabajadores...</div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            
            {/* PANEL 1: ONBOARDING Y FIRMAS PENDIENTES */}
            <div className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-xl overflow-hidden shadow-sm flex flex-col h-[600px]">
              <div className="p-4 border-b border-zinc-100 dark:border-zinc-800 flex justify-between items-center bg-zinc-50/50 dark:bg-zinc-900/30 shrink-0">
                <h3 className="font-bold text-zinc-900 dark:text-white flex items-center gap-2">
                  <PenTool size={18} className="text-amber-500" /> Escrituración Pendiente
                </h3>
                <span className="text-xs font-bold px-2 py-1 bg-amber-100 text-amber-700 rounded-lg">{onboardingPendientes.length} Alertas</span>
              </div>
              
              <div className="p-4 flex-1 overflow-y-auto space-y-3">
                {onboardingPendientes.length === 0 && (
                  <div className="text-center p-6 text-zinc-500">Todos los trabajadores tienen contrato digitalizado.</div>
                )}
                {onboardingPendientes.map((req) => (
                  <div key={req.id} className={`p-3 border rounded-xl flex flex-col xl:flex-row xl:items-center justify-between gap-3 transition-colors ${req.diasRestantes < 0 ? 'bg-rose-50 border-rose-200 dark:bg-rose-950/20 dark:border-rose-900/50' : 'bg-white border-zinc-200 dark:bg-zinc-900 dark:border-zinc-800 hover:border-amber-300'}`}>
                    <div>
                      <h4 className="font-bold text-zinc-900 dark:text-white">{req.name}</h4>
                      <p className="text-xs text-zinc-500 mt-0.5">{req.rut} • {req.tipo}</p>
                      <p className="text-xs font-mono mt-2 flex items-center gap-1 opacity-80">
                        <Clock size={12}/> Ingreso: {req.fechaIngreso} (Plazo legal: {req.diasLegales} días)
                      </p>
                    </div>
                    <div className="text-right">
                      {req.diasRestantes < 0 ? (
                        <div className="inline-flex items-center gap-1 px-3 py-1.5 bg-rose-100 text-rose-700 font-bold text-xs rounded-lg animate-pulse">
                          <AlertCircle size={14} /> ¡Infracción DT! ({Math.abs(req.diasRestantes)} días tarde)
                        </div>
                      ) : (
                        <div className="inline-flex items-center gap-1 px-3 py-1.5 bg-amber-100 text-amber-700 font-bold text-xs rounded-lg">
                          <Clock size={14} /> Quedan {req.diasRestantes} días
                        </div>
                      )}
                      <button className="block w-full mt-2 text-xs font-bold bg-zinc-900 text-white dark:bg-white dark:text-zinc-900 px-3 py-1.5 rounded-lg hover:scale-105 transition-transform">
                        Firmar Documento
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* PANEL 2: VENCIMIENTOS PLAZO FIJO */}
            <div className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-xl overflow-hidden shadow-sm flex flex-col h-[600px]">
              <div className="p-4 border-b border-zinc-100 dark:border-zinc-800 flex justify-between items-center bg-zinc-50/50 dark:bg-zinc-900/30 shrink-0">
                <h3 className="font-bold text-zinc-900 dark:text-white flex items-center gap-2">
                  <FileWarning size={18} className="text-rose-500" /> Próximos Vencimientos
                </h3>
                <span className="text-xs font-bold px-2 py-1 bg-rose-100 text-rose-700 rounded-lg">{contratosVencimiento.length} Críticos</span>
              </div>
              
              <div className="p-4 flex-1 overflow-y-auto space-y-3">
                {contratosVencimiento.length === 0 && (
                  <div className="text-center p-6 text-zinc-500">No hay contratos por vencer en los próximos 30 días.</div>
                )}
                {contratosVencimiento.map((contrato) => (
                  <div key={contrato.id} className="p-3 bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-xl hover:border-rose-300 transition-colors">
                    <div className="flex justify-between items-start mb-3">
                      <div>
                        <h4 className="font-bold text-zinc-900 dark:text-white">{contrato.name}</h4>
                        <p className="text-xs text-zinc-500 mt-0.5">{contrato.cargo}</p>
                      </div>
                      <div className={`px-2.5 py-1 rounded-md text-xs font-bold border ${contrato.diasRestantes < 0 ? 'bg-red-50 text-red-700 border-red-300 dark:bg-red-900/30 dark:border-red-800 dark:text-red-400' : 'bg-rose-50 dark:bg-rose-900/20 text-rose-600 border-rose-200 dark:border-rose-800/50'}`}>
                        {contrato.diasRestantes < 0 ? `Vencido hace ${Math.abs(contrato.diasRestantes)} días` : `Vence en ${contrato.diasRestantes} días`}
                      </div>
                    </div>
                    
                    <div className="flex items-center gap-2 bg-zinc-50 dark:bg-zinc-800/50 p-2 rounded-lg text-xs font-mono text-zinc-600 dark:text-zinc-400 mb-4">
                      <FileSignature size={14} className="opacity-50" />
                      <span>Renovaciones previas: <strong className={contrato.renovaciones > 0 ? "text-amber-500" : ""}>{contrato.renovaciones}</strong></span>
                    </div>

                    <div className="flex gap-2">
                      <button onClick={() => handleRenovar(contrato)} className="flex-1 bg-zinc-100 hover:bg-zinc-200 dark:bg-zinc-800 dark:hover:bg-zinc-700 text-zinc-900 dark:text-white text-xs font-bold py-2 rounded-lg transition-colors">
                        Renovar Contrato
                      </button>
                      <button onClick={() => toast("Iniciando cálculo de finiquito...")} className="flex-1 bg-rose-50 hover:bg-rose-100 text-rose-600 dark:bg-rose-900/20 dark:hover:bg-rose-900/40 text-xs font-bold py-2 rounded-lg transition-colors border border-rose-200/50">
                        Liquidar / Finiquitar
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>

          </div>
        )}
      </div>

      <ContratoFormModal
        isOpen={modalOpen}
        organizationId={organizationId}
        onClose={() => setModalOpen(false)}
        onSaved={cargarTrabajadores}
      />

    </div>
  );
}
