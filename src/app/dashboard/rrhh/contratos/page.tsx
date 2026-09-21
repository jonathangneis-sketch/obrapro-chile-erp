"use client";

import React, { useState, useEffect, useCallback } from "react";
import { BackLink } from "@/components/kernel/BackLink";
import { AlertCircle, Clock, FileSignature, FileWarning, PenTool, RefreshCw, ShieldAlert } from "lucide-react";
import { toast } from "sonner";
import { useAuth } from "@/contexts/AuthContext";
import { useRouter } from "next/navigation";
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
  const router = useRouter();
  const organizationId = sesion?.organizationId;
  const [search, setSearch] = useState("");
  const [modalOpen, setModalOpen] = useState(false);
  const [selectedTrabajadorId, setSelectedTrabajadorId] = useState<string | undefined>(undefined);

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
    return diasRestantes <= 30;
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
      diasRestantes
    };
  }).sort((a, b) => a.diasRestantes - b.diasRestantes);

  /**
   * 3. Alerta Legal: Contratos plazo fijo que superan (o están a punto de superar)
   * los 90 días corridos — Código del Trabajo Art. 159 N°4.
   * Después de 2 renovaciones o más de 1 año de servicios continuos,
   * el contrato se entiende por tiempo indefinido (se muestra alerta preventiva).
   * Aquí mostramos una alerta temprana a los 75 días para dar margen al empleador.
   */
  const alertasConversionIndefinido = trabajadores.filter(t => {
    if (t.tipoContrato !== "plazo_fijo") return false;
    const msIngreso = getMillis(t.fechaIngreso);
    if (!msIngreso) return false;
    const diasTranscurridos = Math.floor((Date.now() - msIngreso) / (1000 * 60 * 60 * 24));
    return diasTranscurridos >= 75; // Alerta a 75 días (margen de 15 días antes de los 90)
  }).map(t => {
    const msIngreso = getMillis(t.fechaIngreso);
    const diasTranscurridos = Math.floor((Date.now() - msIngreso) / (1000 * 60 * 60 * 24));
    const yaConvertido = diasTranscurridos >= 90;
    return {
      id: t.id,
      rut: t.rut,
      name: `${t.nombres} ${t.apellidos}`,
      cargo: t.cargoId || "Sin Cargo",
      diasTranscurridos,
      yaConvertido,
    };
  }).sort((a, b) => b.diasTranscurridos - a.diasTranscurridos);

  /** FIX: Renovar navega a la ficha del trabajador para crear el anexo desde ahí */
  const handleRenovar = (contrato: { id: string; name: string }) => {
    router.push(`/dashboard/rrhh/trabajadores/${contrato.id}`);
    toast.info(`Abriendo ficha de ${contrato.name} para generar el Anexo de Renovación`);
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
            onClick={() => {
              setSelectedTrabajadorId(undefined);
              setModalOpen(true);
            }}
            className="inline-flex items-center justify-center gap-2 px-5 py-2.5 bg-zinc-900 dark:bg-white text-white dark:text-zinc-900 font-bold rounded-xl shadow-sm hover:scale-[1.02] transition-transform"
          >
            <FileSignature size={18} />
            Crear Contrato
          </button>
        </div>

        {isLoading ? (
          <div className="py-20 text-center text-zinc-500 font-medium">Cargando nómina de trabajadores...</div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-2 xl:grid-cols-3 gap-4">
            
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
                      <button 
                        onClick={() => {
                          setSelectedTrabajadorId(req.id);
                          setModalOpen(true);
                        }}
                        className="block w-full mt-2 text-xs font-bold bg-zinc-900 text-white dark:bg-white dark:text-zinc-900 px-3 py-1.5 rounded-lg hover:scale-105 transition-transform"
                      >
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
                      <span>Requiere verificar cantidad de anexos previos.</span>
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

            {/* PANEL 3: ALERTA LEGAL — CONVERSIÓN A INDEFINIDO (Art. 159 N°4) */}
            <div className="bg-white dark:bg-zinc-900 border border-amber-300 dark:border-amber-800/60 rounded-xl overflow-hidden shadow-sm flex flex-col h-[600px]">
              <div className="p-4 border-b border-amber-200 dark:border-amber-800/50 flex justify-between items-center bg-amber-50 dark:bg-amber-900/10 shrink-0">
                <h3 className="font-bold text-zinc-900 dark:text-white flex items-center gap-2">
                  <ShieldAlert size={18} className="text-amber-500" /> Riesgo Legal: Indefinido
                </h3>
                <span className="text-xs font-bold px-2 py-1 bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-400 rounded-lg">{alertasConversionIndefinido.length} Alertas</span>
              </div>
              <div className="p-3 bg-amber-50/70 dark:bg-amber-900/5 border-b border-amber-100 dark:border-amber-800/30 shrink-0">
                <p className="text-[11px] text-amber-700 dark:text-amber-400 font-medium leading-relaxed">
                  Art. 159 N°4 CT: Un contrato plazo fijo que supera los 90 días continuos se convierte <strong>automáticamente en indefinido</strong> por ley. Alerta preventiva a los 75 días.
                </p>
              </div>
              <div className="p-4 flex-1 overflow-y-auto space-y-3">
                {alertasConversionIndefinido.length === 0 && (
                  <div className="text-center p-6 text-zinc-500 text-sm">
                    No hay contratos plazo fijo próximos a convertirse en indefinidos.
                  </div>
                )}
                {alertasConversionIndefinido.map((item) => (
                  <div
                    key={item.id}
                    className={`p-3 border rounded-xl flex flex-col gap-2 ${
                      item.yaConvertido
                        ? 'bg-red-50 border-red-300 dark:bg-red-950/20 dark:border-red-800/50'
                        : 'bg-amber-50 border-amber-200 dark:bg-amber-900/10 dark:border-amber-800/40'
                    }`}
                  >
                    <div className="flex justify-between items-start">
                      <div>
                        <h4 className="font-bold text-zinc-900 dark:text-white text-sm">{item.name}</h4>
                        <p className="text-xs text-zinc-500">{item.rut} • {item.cargo}</p>
                      </div>
                      <div className={`px-2.5 py-1 rounded-md text-xs font-bold ${
                        item.yaConvertido
                          ? 'bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400'
                          : 'bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-400'
                      }`}>
                        {item.yaConvertido ? `⚠ ${item.diasTranscurridos} días — Ya es Indefinido` : `${item.diasTranscurridos}/90 días`}
                      </div>
                    </div>
                    <button
                      onClick={() => router.push(`/dashboard/rrhh/trabajadores/${item.id}`)}
                      className="w-full flex items-center justify-center gap-1.5 text-xs font-bold bg-zinc-900 dark:bg-white text-white dark:text-zinc-900 py-1.5 rounded-lg hover:scale-[1.02] transition-transform"
                    >
                      <RefreshCw size={12} />
                      {item.yaConvertido ? "Formalizar como Indefinido" : "Renovar antes del límite"}
                    </button>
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
        initialTrabajadorId={selectedTrabajadorId}
        onClose={() => setModalOpen(false)}
        onSaved={cargarTrabajadores}
      />

    </div>
  );
}
