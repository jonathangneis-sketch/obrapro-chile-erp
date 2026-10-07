"use client";

import React, { useCallback, useEffect, useState } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { aFechaLocal, formatFechaCL } from "@/lib/utils/fechaChile";
import { useRouter, useParams } from "next/navigation";
import { rrhhDocumentosApplicationService } from "@/lib/services/rrhhDocumentosApplicationService";
import type { Trabajador } from "@/types/rrhh";
import { 
  ChevronLeft, User, Briefcase, CalendarDays, Loader2, FileText, 
  CheckCircle2, XCircle, Mail, Phone, MapPin, Building, CreditCard, HeartPulse
} from "lucide-react";
import Link from "next/link";
import { toast } from "sonner";
import { formatearRut } from "@/lib/utils";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import TabContratos from "@/components/rrhh/TabContratos";
import TabDocumentos from "@/components/rrhh/TabDocumentos";
import TabRemuneraciones from "@/components/rrhh/TabRemuneraciones";
import TabEPP from "@/components/rrhh/TabEPP";
import PortalAccesoCard from "@/components/rrhh/PortalAccesoCard";
import TrabajadorFormDrawer from "@/components/rrhh/TrabajadorFormDrawer";
import { BackLink } from "@/components/kernel/BackLink";

const ESTADO_CFG = {
  activo:      { label: "Activo",       icon: CheckCircle2, classes: "bg-[color-mix(in_srgb,var(--status-success)_10%,transparent)] text-[var(--status-success)] border-[color-mix(in_srgb,var(--status-success)_20%,transparent)]" },
  inactivo:    { label: "Inactivo",     icon: XCircle,      classes: "bg-[color-mix(in_srgb,var(--border-strong)_10%,transparent)] text-[var(--text-muted)] border-[color-mix(in_srgb,var(--border-strong)_20%,transparent)]" },
  finiquitado: { label: "Finiquitado",  icon: XCircle,      classes: "bg-[color-mix(in_srgb,var(--status-error)_10%,transparent)] text-[var(--status-error)] border-[color-mix(in_srgb,var(--status-error)_20%,transparent)]" },
  licencia:    { label: "Con Licencia", icon: CheckCircle2, classes: "bg-[color-mix(in_srgb,var(--status-warning)_10%,transparent)] text-[var(--status-warning)] border-[color-mix(in_srgb,var(--status-warning)_20%,transparent)]" },
} as const;

export default function TrabajadorDetailPage() {
  const { id } = useParams<{ id: string }>();
  const { sesion } = useAuth();
  const router = useRouter();
  const [trabajador, setTrabajador] = useState<Trabajador | null>(null);
  const [loading, setLoading] = useState(true);
  const [editando, setEditando] = useState(false);

  /**
   * Se extrae de `useEffect` para poder volver a pedir la ficha tras una acción
   * que la modifica (por ejemplo habilitar el portal). Sin esto, la tarjeta de
   * acceso seguiría mostrando el estado anterior hasta recargar la página, y el
   * usuario no sabría si su acción tuvo efecto.
   */
  const recargar = useCallback(async () => {
    if (!sesion?.organizationId || !id) return;
    try {
      const lista = await rrhhDocumentosApplicationService.listTrabajadores(sesion.organizationId);
      const t = lista.find((x) => x.id === id);
      if (t) setTrabajador(t);
      else toast.error("Trabajador no encontrado");
    } catch {
      toast.error("Error al cargar perfil");
    } finally {
      setLoading(false);
    }
  }, [sesion, id]);

  useEffect(() => {
    void recargar();
  }, [recargar]);

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[60vh]">
        <Loader2 size={32} className="animate-spin text-[var(--status-info)] mb-4" />
        <p className="text-[var(--text-secondary)]">Cargando expediente...</p>
      </div>
    );
  }

  if (!trabajador) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[60vh]">
        <User size={48} className="text-[var(--text-muted)] mb-4" />
        <h1 className="text-xl font-bold text-[var(--text-primary)]">Trabajador no encontrado</h1>
        <div className="mt-4">
          <BackLink href="/dashboard/rrhh/trabajadores" label="Volver al Directorio" />
        </div>
      </div>
    );
  }

  const estado = (trabajador.estado ?? "inactivo") as keyof typeof ESTADO_CFG;
  const cfg = ESTADO_CFG[estado] ?? ESTADO_CFG.inactivo;
  const EstIcon = cfg.icon;

  // formatFechaCL/aFechaLocal anclan los "YYYY-MM-DD" al día local: con
  // new Date("YYYY-MM-DD") (UTC) Chile mostraba el día anterior.
  const getFecha = (t: any) => formatFechaCL(t);

  const getMesDia = (t: any) => {
    const date = aFechaLocal(t);
    if (!date) return "—";
    return date.toLocaleDateString("es-CL", { day: 'numeric', month: 'long' });
  };

  return (
    <div className="bg-[var(--bg-base)] text-[var(--text-primary)] pb-24 font-sans">
      <div className="border-b border-[var(--border-default)] bg-[var(--bg-surface)]/80 backdrop-blur-md sticky top-0 z-40">
        <div className="max-w-6xl mx-auto px-4 @md:px-6 min-h-14 py-2 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <BackLink href="/dashboard/rrhh/trabajadores" label="Volver al Directorio" />
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={() => setEditando(true)}
              className="px-3 py-1.5 rounded-lg text-xs font-bold border border-[var(--border-default)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-base)] transition-colors"
            >
              Editar datos
            </button>
            <div className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold border ${cfg.classes}`}>
              <EstIcon size={14} />
              {cfg.label}
            </div>
          </div>
        </div>
      </div>

      <TrabajadorFormDrawer
        isOpen={editando}
        organizationId={sesion?.organizationId}
        trabajador={trabajador}
        onClose={() => setEditando(false)}
        onSaved={() => {
          setEditando(false);
          void recargar();
        }}
      />

      <div className="max-w-6xl mx-auto px-4 @md:px-6 pt-8 space-y-6">
        
        {/* Banner Superior - Perfil Corto */}
        <div className="bg-[var(--bg-surface)] border border-[var(--border-default)] rounded-2xl p-4 @md:p-6 flex flex-col @2xl:flex-row gap-6 items-start">
          <div className="w-24 h-24 rounded-full bg-[color-mix(in_srgb,var(--status-info)_10%,transparent)] text-[var(--status-info)] flex items-center justify-center text-4xl font-black shrink-0">
            {trabajador.nombres?.[0]?.toUpperCase() ?? "?"}
          </div>
          <div className="flex-1 min-w-0">
            <h1 className="text-3xl font-bold text-[var(--text-primary)] truncate capitalize">
              {trabajador.nombres} {trabajador.apellidos}
            </h1>
            <p className="text-lg font-medium text-[var(--text-secondary)] mt-1 capitalize break-words">{trabajador.cargoId}</p>
            <p className="text-sm text-[var(--text-muted)] mt-0.5 capitalize">{trabajador.profesion || "Sin profesión"}</p>
            <div className="flex flex-wrap items-center gap-4 mt-3 text-sm text-[var(--text-secondary)]">
              <span className="flex items-center gap-1.5 bg-[var(--bg-base)] px-2.5 py-1 rounded-md border border-[var(--border-default)]">
                <CalendarDays size={14} className="text-[var(--status-info)]" /> Ingreso: {getFecha(trabajador.fechaIngreso)}
              </span>
            </div>
          </div>

          <div className="flex flex-col gap-2 w-full @2xl:w-auto @2xl:min-w-[220px] min-w-0">
            <div className="grid grid-cols-2 gap-2">
              {/* Teléfono Empresa */}
              <div className="bg-[var(--bg-base)] p-3 rounded-xl border border-[var(--border-default)]">
                <p className="text-[10px] font-bold uppercase tracking-wider text-[var(--text-muted)] flex items-center gap-1.5 mb-1">
                  <Phone size={11}/> Tel. Empresa
                </p>
                <p className="text-sm font-semibold text-[var(--text-primary)] truncate">
                  {trabajador.telefonoEmpresa || "—"}
                </p>
              </div>
              {/* Teléfono Personal */}
              <div className="bg-[var(--bg-base)] p-3 rounded-xl border border-[var(--border-default)]">
                <p className="text-[10px] font-bold uppercase tracking-wider text-[var(--text-muted)] flex items-center gap-1.5 mb-1">
                  <Phone size={11}/> Tel. Personal
                </p>
                <p className="text-sm font-semibold text-[var(--text-primary)] truncate">
                  {trabajador.telefonoPersonal || "—"}
                </p>
              </div>
            </div>

            {/* Email — fila completa para no truncar */}
            <div className="bg-[var(--bg-base)] p-3 rounded-xl border border-[var(--border-default)]">
              <p className="text-[10px] font-bold uppercase tracking-wider text-[var(--text-muted)] flex items-center gap-1.5 mb-1">
                <Mail size={11}/> Email
              </p>
              <a
                href={`mailto:${trabajador.emailEmpresa || trabajador.emailPersonal}`}
                className="text-sm font-semibold text-[var(--status-info)] hover:underline break-all"
              >
                {trabajador.emailEmpresa || trabajador.emailPersonal || "—"}
              </a>
            </div>

            <div className="grid grid-cols-2 gap-2">
              {/* Anexo */}
              <div className="bg-[var(--bg-base)] p-3 rounded-xl border border-[var(--border-default)]">
                <p className="text-[10px] font-bold uppercase tracking-wider text-[var(--text-muted)] flex items-center gap-1.5 mb-1">
                  <Building size={11}/> Anexo
                </p>
                <p className="text-sm font-semibold text-[var(--text-primary)]">
                  {trabajador.anexo || "—"}
                </p>
              </div>
              {/* Cumpleaños */}
              <div className="bg-[var(--bg-base)] p-3 rounded-xl border border-[var(--border-default)]">
                <p className="text-[10px] font-bold uppercase tracking-wider text-[var(--text-muted)] flex items-center gap-1.5 mb-1">
                  <CalendarDays size={11}/> Cumpleaños
                </p>
                <p className="text-sm font-semibold text-[var(--text-primary)]">
                  {getMesDia(trabajador.fechaNacimiento)}
                </p>
              </div>
            </div>
          </div>
        </div>

        {/* Banner Explicativo (Onboarding ERP) */}
        <div className="bg-[color-mix(in_srgb,var(--status-info)_50%,transparent)] border border-[color-mix(in_srgb,var(--status-info)_30%,transparent)] rounded-2xl p-4 @md:p-5 flex gap-4 items-start shadow-sm">
          <div className="bg-[color-mix(in_srgb,var(--status-info)_12%,transparent)] p-2.5 rounded-xl text-[var(--status-info)] shrink-0 border border-[color-mix(in_srgb,var(--status-info)_30%,transparent)]">
            <FileText size={22} />
          </div>
          <div className="min-w-0">
            <h4 className="text-sm font-bold text-[var(--status-info)]">Expediente Digital Centralizado</h4>
            <p className="text-[13px] text-[color-mix(in_srgb,var(--status-info)_80%,transparent)] mt-1.5 leading-relaxed max-w-4xl">
              Esta pantalla es la carpeta legal del trabajador frente a la DT y Mutual. <strong>No necesitas llenarla a mano:</strong> los contratos y liquidaciones que emitas en sus respectivos módulos aparecerán mágicamente aquí. Solo usa la pestaña <span className="font-bold underline decoration-[var(--status-info)]">Carpeta Digital</span> para subir fotos o PDFs manuales (Licencias, Firmas EPP, Charla ODI).
            </p>
          </div>
        </div>

        {/* Pestañas de la Ficha */}
        <Tabs defaultValue="datos" className="w-full pb-10">
          <TabsList className="mb-6 flex w-full max-w-full justify-start overflow-x-auto @5xl:inline-flex @5xl:w-auto bg-[var(--bg-surface)] border border-[var(--border-default)] p-1 rounded-xl shadow-sm">
            <TabsTrigger value="datos" className="shrink-0 rounded-lg px-4 @md:px-6 py-2 text-sm font-semibold">Datos Personales</TabsTrigger>
            <TabsTrigger value="documentos" className="shrink-0 rounded-lg px-4 @md:px-6 py-2 text-sm font-semibold">Carpeta Digital</TabsTrigger>
            <TabsTrigger value="epp" className="shrink-0 rounded-lg px-4 @md:px-6 py-2 text-sm font-semibold">Registro EPP</TabsTrigger>
            <TabsTrigger value="contratos" className="shrink-0 rounded-lg px-4 @md:px-6 py-2 text-sm font-semibold">Contratos y Anexos</TabsTrigger>
            <TabsTrigger value="remuneraciones" className="shrink-0 rounded-lg px-4 @md:px-6 py-2 text-sm font-semibold">Remuneraciones</TabsTrigger>
          </TabsList>

          <TabsContent value="datos" className="mt-0">
            {/* Layout de 2 columnas para toda la info */}
            <div className="grid grid-cols-1 @4xl:grid-cols-2 gap-6">
              
              {/* COLUMNA IZQUIERDA */}
              <div className="space-y-6">
                
                <div className="bg-[var(--bg-surface)] border border-[var(--border-default)] rounded-2xl overflow-hidden">
                  <div className="px-6 py-4 border-b border-[var(--border-subtle)] bg-[var(--bg-base)]/50">
                    <h3 className="text-sm font-bold text-[var(--text-primary)] uppercase tracking-wider">Información Básica</h3>
                  </div>
                  <div className="p-4 @md:p-6 grid grid-cols-2 gap-x-4 gap-y-5 wrap-anywhere">
                    <div><p className="text-xs text-[var(--text-muted)] mb-1">RUT</p><p className="font-semibold text-sm">{trabajador.rut ? formatearRut(trabajador.rut) : "—"}</p></div>
                    <div><p className="text-xs text-[var(--text-muted)] mb-1">Profesión</p><p className="font-semibold text-sm capitalize">{trabajador.profesion || "Sin profesión"}</p></div>
                    <div><p className="text-xs text-[var(--text-muted)] mb-1">Cargo</p><p className="font-semibold text-sm capitalize">{trabajador.cargoId}</p></div>
                    <div><p className="text-xs text-[var(--text-muted)] mb-1">Fecha de Nacimiento</p><p className="font-semibold text-sm">{getFecha(trabajador.fechaNacimiento)}</p></div>
                    <div><p className="text-xs text-[var(--text-muted)] mb-1">Nacionalidad</p><p className="font-semibold text-sm">{trabajador.nacionalidad || "Chilena"}</p></div>
                    <div><p className="text-xs text-[var(--text-muted)] mb-1">Estado Civil</p><p className="font-semibold text-sm capitalize">{trabajador.estadoCivil || "—"}</p></div>
                    <div><p className="text-xs text-[var(--text-muted)] mb-1">Sexo</p><p className="font-semibold text-sm capitalize">{trabajador.sexo || "—"}</p></div>
                    <div><p className="text-xs text-[var(--text-muted)] mb-1">Género</p><p className="font-semibold text-sm capitalize">{trabajador.genero || "—"}</p></div>
                  </div>
                </div>

                <div className="bg-[var(--bg-surface)] border border-[var(--border-default)] rounded-2xl overflow-hidden">
                  <div className="px-6 py-4 border-b border-[var(--border-subtle)] bg-[var(--bg-base)]/50">
                    <h3 className="text-sm font-bold text-[var(--text-primary)] uppercase tracking-wider">Información de Contacto</h3>
                  </div>
                  <div className="p-4 @md:p-6 grid grid-cols-2 gap-x-4 gap-y-5 wrap-anywhere">
                    <div className="col-span-2"><p className="text-xs text-[var(--text-muted)] mb-1">Email</p><p className="font-semibold text-sm">{trabajador.emailPersonal || trabajador.emailEmpresa || "—"}</p></div>
                    <div><p className="text-xs text-[var(--text-muted)] mb-1">Teléfono</p><p className="font-semibold text-sm">{trabajador.telefonoPersonal || "—"}</p></div>
                    <div className="col-span-2"><p className="text-xs text-[var(--text-muted)] mb-1">Dirección</p><p className="font-semibold text-sm">{trabajador.direccion || "—"}</p></div>
                    <div><p className="text-xs text-[var(--text-muted)] mb-1">Comuna</p><p className="font-semibold text-sm">{trabajador.comuna || "—"}</p></div>
                    <div><p className="text-xs text-[var(--text-muted)] mb-1">Ciudad</p><p className="font-semibold text-sm">{trabajador.ciudad || "—"}</p></div>
                    <div><p className="text-xs text-[var(--text-muted)] mb-1">Teléfono Emergencia</p><p className="font-semibold text-sm text-[var(--status-error)]">{trabajador.contactoEmergencia?.telefono || "—"}</p></div>
                    <div><p className="text-xs text-[var(--text-muted)] mb-1">Contacto Emergencia</p><p className="font-semibold text-sm">{trabajador.contactoEmergencia?.nombre || "—"}</p></div>
                  </div>
                </div>

              </div>

              {/* COLUMNA DERECHA */}
              <div className="space-y-6">

                {/* Acceso self-service del trabajador a sus propios documentos. */}
                <PortalAccesoCard trabajador={trabajador} onCambio={() => void recargar()} />

                <div className="bg-[var(--bg-surface)] border border-[var(--border-default)] rounded-2xl overflow-hidden">
                  <div className="px-6 py-4 border-b border-[var(--border-subtle)] bg-[var(--bg-base)]/50">
                    <h3 className="text-sm font-bold text-[var(--text-primary)] uppercase tracking-wider">Información Bancaria</h3>
                  </div>
                  <div className="p-4 @md:p-6 grid grid-cols-2 gap-x-4 gap-y-5 wrap-anywhere">
                    <div><p className="text-xs text-[var(--text-muted)] mb-1">Banco</p><p className="font-semibold text-sm">{trabajador.datosBancarios?.banco || "—"}</p></div>
                    <div><p className="text-xs text-[var(--text-muted)] mb-1">Tipo de Cuenta</p><p className="font-semibold text-sm capitalize">{trabajador.datosBancarios?.tipoCuenta?.replace('_', ' ') || "—"}</p></div>
                    <div className="col-span-2"><p className="text-xs text-[var(--text-muted)] mb-1">Número Cuenta</p><p className="font-semibold text-sm tracking-widest">{trabajador.datosBancarios?.numeroCuenta || "—"}</p></div>
                  </div>
                </div>

                <div className="bg-[var(--bg-surface)] border border-[var(--border-default)] rounded-2xl overflow-hidden">
                  <div className="px-6 py-4 border-b border-[var(--border-subtle)] bg-[var(--bg-base)]/50">
                    <h3 className="text-sm font-bold text-[var(--text-primary)] uppercase tracking-wider">Información Previsional y Salud</h3>
                  </div>
                  <div className="p-4 @md:p-6 grid grid-cols-2 gap-x-4 gap-y-5 wrap-anywhere">
                    <div><p className="text-xs text-[var(--text-muted)] mb-1">Régimen Previsional</p><p className="font-semibold text-sm uppercase">AFP</p></div>
                    <div><p className="text-xs text-[var(--text-muted)] mb-1">Previsión</p><p className="font-semibold text-sm capitalize">{trabajador.afp || "—"}</p></div>
                    <div><p className="text-xs text-[var(--text-muted)] mb-1">Salud</p><p className="font-semibold text-sm capitalize">{trabajador.prevision || "—"}</p></div>
                    <div className="col-span-2"><p className="text-xs text-[var(--text-muted)] mb-1">Plan de Salud</p><p className="font-semibold text-sm">{trabajador.planSalud || "No tiene plan de salud"}</p></div>
                    <div><p className="text-xs text-[var(--text-muted)] mb-1">Valor plan</p><p className="font-semibold text-sm">{trabajador.valorPlanSalud ? trabajador.valorPlanSalud.toFixed(8) : "0.00000000"}</p></div>
                    <div><p className="text-xs text-[var(--text-muted)] mb-1">Cargas Familiares</p><p className="font-semibold text-sm">{trabajador.asignacionFamiliar?.numeroCargas || 0}</p></div>
                  </div>
                </div>

                <div className="bg-[var(--bg-surface)] border border-[var(--border-default)] rounded-2xl overflow-hidden">
                  <div className="px-6 py-4 border-b border-[var(--border-subtle)] bg-[var(--bg-base)]/50">
                    <h3 className="text-sm font-bold text-[var(--text-primary)] uppercase tracking-wider">Información Adicional</h3>
                  </div>
                  <div className="p-4 @md:p-6 space-y-5 break-words">
                    <div><p className="text-xs text-[var(--text-muted)] mb-1">Acerca del Empleado</p><p className="text-sm text-[var(--text-secondary)]">{trabajador.acercaDe || "Sin información adicional."}</p></div>
                    <div><p className="text-xs text-[var(--text-muted)] mb-1">Enfermedad o Alergias</p><p className="text-sm text-[var(--text-secondary)]">{trabajador.alergiasEnfermedades || "Ninguna registrada."}</p></div>
                  </div>
                </div>

              </div>
            </div>
          </TabsContent>

          <TabsContent value="documentos">
            <TabDocumentos trabajadorId={id} />
          </TabsContent>

          <TabsContent value="epp">
            <TabEPP trabajador={trabajador} onUpdate={recargar} />
          </TabsContent>

          <TabsContent value="contratos">
            <TabContratos trabajadorId={id} />
          </TabsContent>

          <TabsContent value="remuneraciones">
            <TabRemuneraciones trabajadorId={id} />
          </TabsContent>
        </Tabs>

      </div>
    </div>
  );
}
