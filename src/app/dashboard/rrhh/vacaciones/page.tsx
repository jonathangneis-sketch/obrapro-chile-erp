"use client";

import { mensajeErrorUsuario } from "@/lib/utils/mensajeError";
import React, { useState, useEffect, useCallback } from "react";
import { Calendar as CalendarIcon, CheckCircle2, XCircle, FileText, RefreshCw, AlertTriangle } from "lucide-react";
import { toast } from "sonner";
import { formatFechaCL } from "@/lib/utils/fechaChile";
import { useAuth } from "@/contexts/AuthContext";
import { rrhhDocumentosApplicationService as RRHHDocumentosService } from "@/lib/services/rrhhDocumentosApplicationService";
import { motion } from "framer-motion";
import { B2BHeader, B2BButton, B2BModal, B2BTable, B2BTableHeader, B2BTableBody, B2BTableRow } from "@/components/b2b";

interface SolicitudVacacionUI {
  id: string;
  trabajadorNombre?: string;
  trabajadorRut?: string;
  tipo: string;
  diasHabiles?: number;
  dias?: number;
  fechaInicio?: string;
  fechaFin?: string;
  observaciones?: string;
  estado?: string;
  creadoEn?: { seconds?: number };
}

export default function VacacionesPage() {
  // Las solicitudes viven por organización (colección `vacaciones` con
  // organizationId). Antes se consultaban con el id del proyecto activo y la
  // pantalla salía siempre vacía.
  const { sesion } = useAuth();
  const orgId = sesion?.organizationId;
  const [solicitudes, setSolicitudes] = useState<SolicitudVacacionUI[]>([]);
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
    action: async () => { },
    type: "approve",
  });

  const cargarSolicitudes = useCallback(async () => {
    if (!orgId) return;
    setCargando(true);
    try {
      const data = (await RRHHDocumentosService.listVacaciones(orgId)) as SolicitudVacacionUI[];

      const ordenadas = data.sort((a, b) => {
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
        } catch (error: unknown) {
          console.error(error);
          toast.error(mensajeErrorUsuario(error, "Error al procesar la solicitud."));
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
        } catch (error: unknown) {
          console.error(error);
          toast.error(mensajeErrorUsuario(error, "Error al rechazar la solicitud."));
        }
      },
      "reject"
    );
  };

  const enVacaciones = solicitudes.filter(s => s.estado === "Aprobado").length;
  const pendientes = solicitudes.filter(s => s.estado === "Pendiente").length;

  const getTipoLabel = (tipo: string) => {
    switch (tipo) {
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
          title="Vacaciones y permisos"
          subtitle="Gestión de feriado legal y permisos especiales de los trabajadores."
          className="mb-8"
        >
          <B2BButton variant="outline" onClick={cargarSolicitudes} icon={RefreshCw}>
            {cargando ? "ACTUALIZANDO" : "ACTUALIZAR"}
          </B2BButton>
          <B2BButton onClick={() => setModalOpen(true)} icon={CalendarIcon}>
            Nueva solicitud
          </B2BButton>
        </B2BHeader>

        {/* KPIs */}
        <div className="grid grid-cols-1 @sm:grid-cols-2 @4xl:grid-cols-4 gap-0 border-t border-l border-[var(--text-primary)] bg-[var(--bg-surface)] mb-8">
          <div className="border-r border-b border-[var(--text-primary)] p-6">
            <span className="text-caption font-mono font-bold uppercase tracking-widest text-[var(--text-muted)] mb-2 block">Trabajadores aprobados</span>
            <span className="text-titulo font-mono font-black text-[var(--text-primary)]">{enVacaciones}</span>
            <span className="text-caption font-mono text-[var(--text-muted)] mt-2 block uppercase">Histórico de aprobados</span>
          </div>
          <div className="border-r border-b border-[var(--text-primary)] p-6">
            <span className="text-caption font-mono font-bold uppercase tracking-widest text-[var(--text-muted)] mb-2 block">Solicitudes pendientes</span>
            <span className="text-titulo font-mono font-black text-[var(--text-primary)]">{pendientes}</span>
            <span className="text-caption font-mono text-[var(--text-muted)] mt-2 block uppercase">Esperando revisión de RRHH</span>
          </div>
          <div className="@sm:col-span-2 border-r border-b border-[var(--text-primary)] p-6 flex flex-col justify-center">
            <div className="flex items-start gap-4">
              <div className="shrink-0 p-4 bg-[var(--bg-elevated)] border border-[var(--text-primary)] text-[var(--text-primary)]">
                <FileText size={20} />
              </div>
              <div className="min-w-0">
                <h4 className="text-caption font-mono font-bold text-[var(--text-primary)] uppercase tracking-widest">Alerta de feriado progresivo</h4>
                <p className="text-caption font-mono mt-2 text-[var(--text-muted)] uppercase">Revisa periódicamente el saldo de los trabajadores para evitar que acumulen más de 2 períodos de vacaciones (30 días). Según la DT, se debe acordar su uso.</p>
              </div>
            </div>
          </div>
        </div>

        {/* Tabla Solicitudes */}
        <div className="mb-6">
          <h2 className="text-caption font-mono font-bold uppercase tracking-widest text-[var(--text-primary)] mb-4">Bandeja de solicitudes</h2>
          <B2BTable>
            <B2BTableHeader className="@5xl:hidden @6xl:grid @6xl:grid-cols-12">
              <div className="col-span-2">Trabajador</div>
              <div className="col-span-2">Tipo de permiso</div>
              <div className="col-span-1 text-center">Días</div>
              <div className="col-span-2 text-center">Fechas</div>
              <div className="col-span-2">Observaciones</div>
              <div className="col-span-2 text-center">Estado</div>
              <div className="col-span-1 text-right">Acciones</div>
            </B2BTableHeader>

            <B2BTableBody>
              {cargando ? (
                <div className="p-12 text-center text-caption font-mono text-[var(--text-muted)] uppercase tracking-widest">Cargando solicitudes...</div>
              ) : solicitudes.length === 0 ? (
                <div className="p-12 text-center text-caption font-mono text-[var(--text-muted)] uppercase tracking-widest">No hay solicitudes registradas.</div>
              ) : (
                solicitudes.map((s) => (
                  <B2BTableRow key={s.id} className="@5xl:flex @6xl:grid @6xl:grid-cols-12 items-stretch @5xl:items-stretch @6xl:items-center">
                    <div className="col-span-12 @6xl:col-span-2 min-w-0">
                      <p className="text-caption font-mono font-bold text-[var(--text-primary)] uppercase truncate">{s.trabajadorNombre}</p>
                      <p className="text-caption font-mono text-[var(--text-muted)] uppercase">{s.trabajadorRut}</p>
                    </div>
                    <div className="col-span-12 @6xl:col-span-2">
                      <span className="text-caption font-mono font-bold text-[var(--text-primary)] uppercase">{getTipoLabel(s.tipo)}</span>
                    </div>
                    <div className="col-span-12 @6xl:col-span-1 @6xl:text-center text-caption font-mono font-bold text-[var(--text-primary)]">
                      {s.diasHabiles || s.dias}
                    </div>
                    <div className="col-span-12 @6xl:col-span-2 @6xl:text-center">
                      <p className="text-caption font-mono text-[var(--text-primary)] uppercase">
                        {formatFechaCL(s.fechaInicio, "-")}
                      </p>
                      <p className="text-caption font-mono text-[var(--text-muted)] uppercase">
                        AL {formatFechaCL(s.fechaFin, "-")}
                      </p>
                    </div>
                    <div className="col-span-12 @6xl:col-span-2 min-w-0">
                      <p className="text-caption font-mono text-[var(--text-muted)] uppercase line-clamp-2 break-words" title={s.observaciones}>
                        {s.observaciones || "-"}
                      </p>
                    </div>
                    <div className="col-span-12 @6xl:col-span-2 @6xl:text-center">
                      {s.estado === "Pendiente" && <span className="px-2 py-1 bg-[var(--bg-surface)] border border-[var(--text-primary)] text-[var(--text-primary)] text-caption font-mono font-bold uppercase tracking-widest">Pendiente</span>}
                      {s.estado === "Aprobado" && <span className="px-2 py-1 bg-[var(--text-primary)] text-[var(--bg-surface)] text-caption font-mono font-bold uppercase tracking-widest border border-[var(--text-primary)]">Aprobado</span>}
                      {s.estado === "Rechazado" && <span className="px-2 py-1 bg-[var(--bg-base)] text-[var(--text-muted)] text-caption font-mono font-bold uppercase tracking-widest border border-[var(--border-default)]">Rechazado</span>}
                    </div>
                    <div className="col-span-12 @6xl:col-span-1 @6xl:text-right flex items-center justify-end gap-2">
                      {s.estado === "Pendiente" ? (
                        <>
                          <button onClick={() => handleRechazar(s.id)} className="p-2 border border-[var(--text-primary)] text-[var(--text-primary)] hover:bg-[var(--bg-base)] transition-colors" title="Rechazar">
                            <XCircle size={16} />
                          </button>
                          <button onClick={() => handleAprobar(s.id)} className="p-2 border border-[var(--text-primary)] bg-[var(--text-primary)] text-[var(--bg-surface)] hover:bg-[var(--text-primary)] transition-colors" title="Aprobar permiso">
                            <CheckCircle2 size={16} />
                          </button>
                        </>
                      ) : (
                        <span className="text-caption font-mono font-bold text-[var(--text-muted)] uppercase tracking-widest">Procesado</span>
                      )}
                    </div>
                  </B2BTableRow>
                ))
              )}
            </B2BTableBody>
          </B2BTable>
        </div>

        {/* Modal Nueva Solicitud */}
        <B2BModal
          abierto={modalOpen}
          onCerrar={() => setModalOpen(false)}
          titulo="Nueva solicitud"
          icono={CalendarIcon}
          tamano="sm"
          pie={
            <B2BButton onClick={() => setModalOpen(false)} className="w-full">
              Entendido
            </B2BButton>
          }
        >
          <div className="text-center">
            <div className="w-16 h-16 border border-[var(--text-primary)] bg-[var(--bg-elevated)] text-[var(--text-primary)] flex items-center justify-center mx-auto mb-6">
              <AlertTriangle size={24} />
            </div>
            <h4 className="text-caption font-mono font-bold mb-4 text-[var(--text-primary)] uppercase tracking-widest">Ingreso por portal</h4>
            <p className="text-caption font-mono text-[var(--text-muted)] uppercase leading-relaxed">
              Las solicitudes ahora deben ser ingresadas por el propio trabajador desde su <strong>Portal del trabajador</strong>. Esto asegura que la firma y el registro queden documentados en la plataforma.
            </p>
          </div>
        </B2BModal>

        {/* Modal de Confirmación */}
        <B2BModal
          abierto={confirmDialog.isOpen}
          onCerrar={() => setConfirmDialog(prev => ({ ...prev, isOpen: false }))}
          titulo={confirmDialog.title}
          icono={AlertTriangle}
          tamano="sm"
          pie={
            <>
              <B2BButton variant="outline" onClick={() => setConfirmDialog(prev => ({ ...prev, isOpen: false }))} className="flex-1">
                Cancelar
              </B2BButton>
              <B2BButton
                variant={confirmDialog.type === 'approve' ? 'primary' : 'peligro'}
                onClick={async () => {
                  await confirmDialog.action();
                  setConfirmDialog(prev => ({ ...prev, isOpen: false }));
                }}
                className="flex-1"
              >
                Confirmar
              </B2BButton>
            </>
          }
        >
          <p className="text-caption font-mono text-[var(--text-muted)] uppercase leading-relaxed">{confirmDialog.message}</p>
        </B2BModal>

      </motion.div>
    </div>
  );
}
