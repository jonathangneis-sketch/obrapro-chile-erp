"use client";

import React, { useState, useEffect, useCallback } from "react";
import { Calendar as CalendarIcon, CheckCircle2, XCircle, FileText, RefreshCw, AlertTriangle, InfoIcon } from "lucide-react";
import { toast } from "sonner";
import { formatFechaCL } from "@/lib/utils/fechaChile";
import { useAuth } from "@/contexts/AuthContext";
import { rrhhDocumentosApplicationService as RRHHDocumentosService } from "@/lib/services/rrhhDocumentosApplicationService";
import { motion, AnimatePresence } from "framer-motion";
import { B2BHeader, B2BButton, B2BTable, B2BTableHeader, B2BTableBody, B2BTableRow } from "@/components/b2b";

export default function VacacionesPage() {
  // Las solicitudes viven por organización (colección `vacaciones` con
  // organizationId). Antes se consultaban con el id del proyecto activo y la
  // pantalla salía siempre vacía.
  const { sesion } = useAuth();
  const orgId = sesion?.organizationId;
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
    if (!orgId) return;
    setCargando(true);
    try {
      const data = await RRHHDocumentosService.listVacaciones(orgId);
      
      const ordenadas = data.sort((a: any, b: any) => {
        const timeA = a.creadoEn?.seconds || 0;
        const timeB = b.creadoEn?.seconds || 0;
        return timeB - timeA;
      });

      setSolicitudes(ordenadas);
    } catch (error) {
      console.error("Error cargando vacaciones:", error);
      toast.error("No se pudieron cargar las solicitudes.");
    } finally {
      setCargando(false);
    }
  }, [orgId]);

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
    if (!orgId) return;
    
    confirmAction(
      "APROBAR SOLICITUD",
      "¿SEGURO QUE DESEAS APROBAR ESTA SOLICITUD? SE DESCONTARÁN LOS DÍAS DEL SALDO DEL TRABAJADOR.",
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
    if (!orgId) return;
    confirmAction(
      "RECHAZAR SOLICITUD",
      "¿ESTÁS SEGURO DE RECHAZAR ESTA SOLICITUD?",
      async () => {
        try {
          const { auth } = await import("@/lib/firebase");
          const user = auth.currentUser;
          if (!user) throw new Error("No autenticado");
          const token = await user.getIdToken();

          const res = await fetch(`/api/rrhh/vacaciones/${id}/rechazar`, {
            method: "POST",
            headers: {
              "Authorization": `Bearer ${token}`,
              "Content-Type": "application/json"
            }
          });
          
          const data = await res.json();
          if (!res.ok) throw new Error(data.error || "Error al rechazar");

          toast.success("Solicitud rechazada.");
          cargarSolicitudes();
        } catch (error: any) {
          console.error(error);
          toast.error(error.message || "Error al rechazar la solicitud.");
        }
      },
      "reject"
    );
  };

  const enVacaciones = solicitudes.filter(s => s.estado === "Aprobado").length;
  const pendientes = solicitudes.filter(s => s.estado === "Pendiente").length;

  const getTipoLabel = (tipo: string) => {
    switch(tipo) {
      case "licencia": return "LICENCIA MÉDICA";
      case "permiso_sin_goce": return "PERMISO SIN GOCE";
      case "permiso_con_goce": return "PERMISO CON GOCE";
      default: return "FERIADO LEGAL";
    }
  };

  return (
    <div className="bg-[var(--bg-base)] text-[var(--text-primary)] pb-24">
      <motion.div 
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        className="max-w-7xl mx-auto px-4 sm:px-6 pt-10"
      >
        <B2BHeader 
          title="VACACIONES Y PERMISOS" 
          subtitle="GESTIÓN DE FERIADO LEGAL Y PERMISOS ESPECIALES DE LOS TRABAJADORES."
          className="mb-8"
        >
          <B2BButton variant="outline" onClick={cargarSolicitudes} icon={RefreshCw}>
            {cargando ? "ACTUALIZANDO" : "ACTUALIZAR"}
          </B2BButton>
          <B2BButton onClick={() => setModalOpen(true)} icon={CalendarIcon}>
            NUEVA SOLICITUD
          </B2BButton>
        </B2BHeader>

        {/* KPIs */}
        <div className="grid grid-cols-1 @sm:grid-cols-2 @4xl:grid-cols-4 gap-0 border-t border-l border-[var(--text-primary)] bg-[var(--bg-surface)] mb-8">
          <div className="border-r border-b border-[var(--text-primary)] p-6">
            <span className="text-[10px] font-mono font-bold uppercase tracking-widest text-[var(--text-muted)] mb-2 block">TRABAJADORES APROBADOS</span>
            <span className="text-3xl font-mono font-black text-[var(--text-primary)]">{enVacaciones}</span>
            <span className="text-[10px] font-mono text-[var(--text-muted)] mt-2 block uppercase">HISTÓRICO DE APROBADOS</span>
          </div>
          <div className="border-r border-b border-[var(--text-primary)] p-6">
            <span className="text-[10px] font-mono font-bold uppercase tracking-widest text-[var(--text-muted)] mb-2 block">SOLICITUDES PENDIENTES</span>
            <span className="text-3xl font-mono font-black text-[var(--text-primary)]">{pendientes}</span>
            <span className="text-[10px] font-mono text-[var(--text-muted)] mt-2 block uppercase">ESPERANDO REVISIÓN DE RRHH</span>
          </div>
          <div className="@sm:col-span-2 border-r border-b border-[var(--text-primary)] p-6 flex flex-col justify-center">
            <div className="flex items-start gap-4">
              <div className="shrink-0 p-3 bg-[var(--bg-elevated)] border border-[var(--text-primary)] text-[var(--text-primary)]">
                <FileText size={20} />
              </div>
              <div className="min-w-0">
                <h4 className="text-[11px] font-mono font-bold text-[var(--text-primary)] uppercase tracking-widest">ALERTA DE FERIADO PROGRESIVO</h4>
                <p className="text-[10px] font-mono mt-1 text-[var(--text-muted)] uppercase">Revisa periódicamente el saldo de los trabajadores para evitar que acumulen más de 2 períodos de vacaciones (30 días). Según la DT, se debe acordar su uso.</p>
              </div>
            </div>
          </div>
        </div>

        {/* Tabla Solicitudes */}
        <div className="mb-6">
          <h2 className="text-[11px] font-mono font-bold uppercase tracking-widest text-[var(--text-primary)] mb-4">BANDEJA DE SOLICITUDES</h2>
          <B2BTable>
            <B2BTableHeader className="@5xl:hidden @6xl:grid grid-cols-12">
              <div className="col-span-2">TRABAJADOR</div>
              <div className="col-span-2">TIPO DE PERMISO</div>
              <div className="col-span-1 text-center">DÍAS</div>
              <div className="col-span-2 text-center">FECHAS</div>
              <div className="col-span-2">OBSERVACIONES</div>
              <div className="col-span-2 text-center">ESTADO</div>
              <div className="col-span-1 text-right">ACCIONES</div>
            </B2BTableHeader>
            
            <B2BTableBody>
              {cargando ? (
                <div className="p-12 text-center text-[11px] font-mono text-[var(--text-muted)] uppercase tracking-widest">CARGANDO SOLICITUDES...</div>
              ) : solicitudes.length === 0 ? (
                <div className="p-12 text-center text-[11px] font-mono text-[var(--text-muted)] uppercase tracking-widest">NO HAY SOLICITUDES REGISTRADAS.</div>
              ) : (
                solicitudes.map((s) => (
                  <B2BTableRow key={s.id} className="@5xl:flex @6xl:grid grid-cols-12 items-stretch @5xl:items-stretch @6xl:items-center">
                    <div className="col-span-12 @6xl:col-span-2 min-w-0">
                      <p className="text-[12px] font-mono font-bold text-[var(--text-primary)] uppercase truncate">{s.trabajadorNombre}</p>
                      <p className="text-[10px] font-mono text-[var(--text-muted)] uppercase">{s.trabajadorRut}</p>
                    </div>
                    <div className="col-span-12 @6xl:col-span-2">
                      <span className="text-[10px] font-mono font-bold text-[var(--text-primary)] uppercase">{getTipoLabel(s.tipo)}</span>
                    </div>
                    <div className="col-span-12 @6xl:col-span-1 @6xl:text-center text-[11px] font-mono font-bold text-[var(--text-primary)]">
                      {s.diasHabiles || s.dias}
                    </div>
                    <div className="col-span-12 @6xl:col-span-2 @6xl:text-center">
                      <p className="text-[10px] font-mono text-[var(--text-primary)] uppercase">
                        {formatFechaCL(s.fechaInicio, "-")}
                      </p>
                      <p className="text-[9.5px] font-mono text-[var(--text-muted)] uppercase">
                        AL {formatFechaCL(s.fechaFin, "-")}
                      </p>
                    </div>
                    <div className="col-span-12 @6xl:col-span-2 min-w-0">
                      <p className="text-[10px] font-mono text-[var(--text-muted)] uppercase line-clamp-2 break-words" title={s.observaciones}>
                        {s.observaciones || "-"}
                      </p>
                    </div>
                    <div className="col-span-12 @6xl:col-span-2 @6xl:text-center">
                      {s.estado === "Pendiente" && <span className="px-2 py-1 bg-[var(--bg-surface)] border border-[var(--text-primary)] text-[var(--text-primary)] text-[9.5px] font-mono font-bold uppercase tracking-widest">PENDIENTE</span>}
                      {s.estado === "Aprobado" && <span className="px-2 py-1 bg-[var(--text-primary)] text-[var(--bg-surface)] text-[9.5px] font-mono font-bold uppercase tracking-widest border border-[var(--text-primary)]">APROBADO</span>}
                      {s.estado === "Rechazado" && <span className="px-2 py-1 bg-[var(--bg-base)] text-[var(--text-muted)] text-[9.5px] font-mono font-bold uppercase tracking-widest border border-[var(--border-default)]">RECHAZADO</span>}
                    </div>
                    <div className="col-span-12 @6xl:col-span-1 @6xl:text-right flex items-center justify-end gap-2">
                      {s.estado === "Pendiente" ? (
                        <>
                          <button onClick={() => handleRechazar(s.id)} className="p-1.5 border border-[var(--text-primary)] text-[var(--text-primary)] hover:bg-[var(--bg-base)] transition-colors" title="RECHAZAR">
                            <XCircle size={16} />
                          </button>
                          <button onClick={() => handleAprobar(s.id)} className="p-1.5 border border-[var(--text-primary)] bg-[var(--text-primary)] text-[var(--bg-surface)] hover:bg-[var(--text-primary)] transition-colors" title="APROBAR PERMISO">
                            <CheckCircle2 size={16} />
                          </button>
                        </>
                      ) : (
                        <span className="text-[9.5px] font-mono font-bold text-[var(--text-muted)] uppercase tracking-widest">PROCESADO</span>
                      )}
                    </div>
                  </B2BTableRow>
                ))
              )}
            </B2BTableBody>
          </B2BTable>
        </div>

        {/* Modal Nueva Solicitud */}
        <AnimatePresence>
          {modalOpen && (
            <div className="fixed inset-0 z-50 bg-[color-mix(in_srgb,var(--bg-surface)_80%,transparent)] backdrop-blur-sm flex items-center justify-center p-4">
              <motion.div 
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: 20 }}
                className="w-full max-w-lg max-h-[90dvh] overflow-y-auto bg-[var(--bg-surface)] border border-[var(--text-primary)] shadow-2xl flex flex-col rounded-none"
              >
                <div className="p-6 border-b border-[var(--text-primary)] flex items-center justify-between bg-[var(--bg-elevated)]">
                  <h3 className="text-[13px] font-mono font-black text-[var(--text-primary)] uppercase tracking-widest">NUEVA SOLICITUD</h3>
                  <button onClick={() => setModalOpen(false)} className="shrink-0 h-9 w-9 -mr-2 flex items-center justify-center text-[var(--text-primary)] hover:text-[var(--text-muted)]">
                    <XCircle size={20} />
                  </button>
                </div>
                
                <div className="p-6 sm:p-8 text-center">
                  <div className="w-16 h-16 border border-[var(--text-primary)] bg-[var(--bg-elevated)] text-[var(--text-primary)] flex items-center justify-center mx-auto mb-6">
                    <AlertTriangle size={24} />
                  </div>
                  <h4 className="text-[13px] font-mono font-bold mb-3 text-[var(--text-primary)] uppercase tracking-widest">INGRESO POR PORTAL</h4>
                  <p className="text-[11px] font-mono text-[var(--text-muted)] uppercase leading-relaxed">
                    LAS SOLICITUDES AHORA DEBEN SER INGRESADAS POR EL PROPIO TRABAJADOR DESDE SU <strong>PORTAL DEL TRABAJADOR</strong>. ESTO ASEGURA QUE LA FIRMA Y EL REGISTRO QUEDEN DEBIDAMENTE DOCUMENTADOS EN LA PLATAFORMA.
                  </p>
                </div>

                <div className="p-6 border-t border-[var(--text-primary)] flex justify-end bg-[var(--bg-elevated)]">
                  <B2BButton onClick={() => setModalOpen(false)} className="w-full">
                    ENTENDIDO
                  </B2BButton>
                </div>
              </motion.div>
            </div>
          )}
        </AnimatePresence>

        {/* Modal de Confirmación */}
        <AnimatePresence>
          {confirmDialog.isOpen && (
            <div className="fixed inset-0 z-50 bg-[color-mix(in_srgb,var(--bg-surface)_80%,transparent)] backdrop-blur-sm flex items-center justify-center p-4">
              <motion.div 
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: 20 }}
                className="w-full max-w-sm max-h-[90dvh] overflow-y-auto bg-[var(--bg-surface)] border border-[var(--text-primary)] shadow-2xl flex flex-col rounded-none"
              >
                <div className="p-8 text-center flex flex-col items-center">
                  <div className={`w-12 h-12 border border-[var(--text-primary)] flex items-center justify-center mb-6 ${
                    confirmDialog.type === 'approve' ? 'bg-[var(--bg-elevated)] text-[var(--text-primary)]' : 'bg-[var(--text-primary)] text-[var(--bg-surface)]'
                  }`}>
                    <AlertTriangle size={20} />
                  </div>
                  <h3 className="text-[13px] font-mono font-black mb-3 text-[var(--text-primary)] uppercase tracking-widest">{confirmDialog.title}</h3>
                  <p className="text-[10px] font-mono text-[var(--text-muted)] uppercase leading-relaxed">{confirmDialog.message}</p>
                </div>

                <div className="p-6 border-t border-[var(--text-primary)] flex gap-4 bg-[var(--bg-elevated)]">
                  <B2BButton variant="outline" onClick={() => setConfirmDialog(prev => ({ ...prev, isOpen: false }))} className="flex-1">
                    CANCELAR
                  </B2BButton>
                  <B2BButton 
                    onClick={async () => {
                      await confirmDialog.action();
                      setConfirmDialog(prev => ({ ...prev, isOpen: false }));
                    }}
                    className="flex-1"
                  >
                    CONFIRMAR
                  </B2BButton>
                </div>
              </motion.div>
            </div>
          )}
        </AnimatePresence>

      </motion.div>
    </div>
  );
}
