"use client";
import { formatFechaConOpciones } from "@/lib/formato";

import React, { useCallback, useEffect, useState } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { aFechaLocal, formatFechaCL } from "@/lib/utils/fechaChile";
import { useParams } from "next/navigation";
import { rrhhDocumentosApplicationService } from "@/lib/services/rrhhDocumentosApplicationService";
import type { Trabajador } from "@/types/rrhh";
import {
  User,
  CalendarDays,
  Loader2,
  FileText,
  CheckCircle2,
  XCircle,
  Mail,
  Phone,
  Building,
} from "lucide-react";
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
import { EncabezadoPagina } from "@/components/ui/EncabezadoPagina";
import { B2BPanel } from "@/components/b2b/B2BPanel";

const ESTADO_CFG = {
  activo: {
    label: "Activo",
    icon: CheckCircle2,
    classes:
      "bg-[color-mix(in_srgb,var(--status-success)_10%,transparent)] text-[var(--status-success)] border-[color-mix(in_srgb,var(--status-success)_20%,transparent)]",
  },
  inactivo: {
    label: "Inactivo",
    icon: XCircle,
    classes:
      "bg-[color-mix(in_srgb,var(--border-strong)_10%,transparent)] text-[var(--text-muted)] border-[color-mix(in_srgb,var(--border-strong)_20%,transparent)]",
  },
  finiquitado: {
    label: "Finiquitado",
    icon: XCircle,
    classes:
      "bg-[color-mix(in_srgb,var(--status-error)_10%,transparent)] text-[var(--status-error)] border-[color-mix(in_srgb,var(--status-error)_20%,transparent)]",
  },
  licencia: {
    label: "Con Licencia",
    icon: CheckCircle2,
    classes:
      "bg-[color-mix(in_srgb,var(--status-warning)_10%,transparent)] text-[var(--status-warning)] border-[color-mix(in_srgb,var(--status-warning)_20%,transparent)]",
  },
} as const;

export default function TrabajadorDetailPage() {
  const { id } = useParams<{ id: string }>();
  const { sesion } = useAuth();
  const [trabajador, setTrabajador] = useState<Trabajador | null>(null);
  // Pestaña inicial desde `?tab=` (p. ej. desde Contratos → "Continuar
  // contrato"). Se lee al montar para no desalinear el render del servidor.
  const [pestana, setPestana] = useState("datos");
  useEffect(() => {
    const tab = new URLSearchParams(window.location.search).get("tab");
    if (tab && ["datos", "documentos", "epp", "contratos", "remuneraciones"].includes(tab)) setPestana(tab);
  }, []);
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
      const lista = await rrhhDocumentosApplicationService.listTrabajadores(
        sesion.organizationId,
      );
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
        <Loader2
          size={32}
          aria-hidden
          className="animate-spin text-[var(--status-info)] mb-4"
        />
        <p className="text-[var(--text-secondary)]">Cargando expediente...</p>
      </div>
    );
  }

  if (!trabajador) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[60vh]">
        <User size={48} aria-hidden className="text-[var(--text-muted)] mb-4" />
        <h1 className="text-titulo font-bold text-[var(--text-primary)]">
          Trabajador no encontrado
        </h1>
        <div className="mt-4">
          <BackLink
            href="/dashboard/rrhh/trabajadores"
            label="Volver al Directorio"
          />
        </div>
      </div>
    );
  }

  const estado = (trabajador.estado ?? "inactivo") as keyof typeof ESTADO_CFG;
  const cfg = ESTADO_CFG[estado] ?? ESTADO_CFG.inactivo;
  const EstIcon = cfg.icon;

  // formatFechaCL/aFechaLocal anclan los "YYYY-MM-DD" al día local: con
  // new Date("YYYY-MM-DD") (UTC) Chile mostraba el día anterior.
  const getFecha = (t: Parameters<typeof formatFechaCL>[0]) => formatFechaCL(t);

  const getMesDia = (t: Parameters<typeof aFechaLocal>[0]) => {
    const date = aFechaLocal(t);
    if (!date) return "—";
    return formatFechaConOpciones(date, { day: "numeric", month: "long" });
  };

  return (
    <div className="bg-[var(--bg-base)] text-[var(--text-primary)] pb-24 font-sans">
      <div className="border-b border-[var(--border-default)] bg-[var(--bg-surface)]/80 backdrop-blur-md sticky top-0 z-40">
        <div className="max-w-6xl mx-auto px-4 @md:px-6 min-h-14 py-2 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <BackLink
              href="/dashboard/rrhh/trabajadores"
              label="Volver al Directorio"
            />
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
        <EncabezadoPagina
          seccion="Recursos humanos"
          icono={User}
          titulo={
            <span className="capitalize">
              {trabajador.nombres} {trabajador.apellidos}
            </span>
          }
          descripcion={
            <span className="capitalize">
              {trabajador.cargoId} · {trabajador.profesion || "Sin profesión"}
            </span>
          }
          acciones={
            <>
              <button
                type="button"
                onClick={() => setEditando(true)}
                className="px-4 py-2 text-caption font-bold border border-[var(--border-default)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-base)] transition-colors"
              >
                Editar datos
              </button>
              <div
                className={`flex items-center justify-center gap-2 px-4 py-2 text-caption font-bold border ${cfg.classes}`}
              >
                <EstIcon size={14} aria-hidden />
                {cfg.label}
              </div>
            </>
          }
        >
          <p className="mt-4 inline-flex items-center gap-2 bg-[var(--bg-surface)] px-2 py-1 border border-[var(--border-default)] text-cuerpo text-[var(--text-secondary)]">
            <CalendarDays
              size={14}
              aria-hidden
              className="text-[var(--status-info)]"
            />{" "}
            Ingreso:{" "}
            <span className="font-mono">
              {getFecha(trabajador.fechaIngreso)}
            </span>
          </p>
        </EncabezadoPagina>

        {/* Contacto rápido */}
        <div className="grid grid-cols-2 @3xl:grid-cols-5 gap-2">
          {/* Teléfono Empresa */}
          <B2BPanel relleno="compacto" className="min-w-0">
            <p className="text-caption font-bold uppercase tracking-wider text-[var(--text-muted)] flex items-center gap-2 mb-2">
              <Phone size={11} aria-hidden /> Tel. Empresa
            </p>
            <p className="text-cuerpo font-semibold text-[var(--text-primary)] truncate">
              {trabajador.telefonoEmpresa || "—"}
            </p>
          </B2BPanel>
          {/* Teléfono Personal */}
          <B2BPanel relleno="compacto" className="min-w-0">
            <p className="text-caption font-bold uppercase tracking-wider text-[var(--text-muted)] flex items-center gap-2 mb-2">
              <Phone size={11} aria-hidden /> Tel. Personal
            </p>
            <p className="text-cuerpo font-semibold text-[var(--text-primary)] truncate">
              {trabajador.telefonoPersonal || "—"}
            </p>
          </B2BPanel>
          {/* Email — fila completa para no truncar */}
          <B2BPanel relleno="compacto" className="col-span-2 @3xl:col-span-1 min-w-0">
            <p className="text-caption font-bold uppercase tracking-wider text-[var(--text-muted)] flex items-center gap-2 mb-2">
              <Mail size={11} aria-hidden /> Email
            </p>
            <a
              href={`mailto:${trabajador.emailEmpresa || trabajador.emailPersonal}`}
              className="text-cuerpo font-semibold text-[var(--status-info)] hover:underline break-all"
            >
              {trabajador.emailEmpresa || trabajador.emailPersonal || "—"}
            </a>
          </B2BPanel>
          {/* Anexo */}
          <B2BPanel relleno="compacto" className="min-w-0">
            <p className="text-caption font-bold uppercase tracking-wider text-[var(--text-muted)] flex items-center gap-2 mb-2">
              <Building size={11} aria-hidden /> Anexo
            </p>
            <p className="text-cuerpo font-semibold text-[var(--text-primary)]">
              {trabajador.anexo || "—"}
            </p>
          </B2BPanel>
          {/* Cumpleaños */}
          <B2BPanel relleno="compacto" className="min-w-0">
            <p className="text-caption font-bold uppercase tracking-wider text-[var(--text-muted)] flex items-center gap-2 mb-2">
              <CalendarDays size={11} aria-hidden /> Cumpleaños
            </p>
            <p className="text-cuerpo font-semibold text-[var(--text-primary)]">
              {getMesDia(trabajador.fechaNacimiento)}
            </p>
          </B2BPanel>
        </div>

        {/* Banner Explicativo (Onboarding ERP) */}
        <div className="bg-[color-mix(in_srgb,var(--status-info)_8%,transparent)] border border-[color-mix(in_srgb,var(--status-info)_30%,transparent)] rounded-2xl p-4 @md:p-6 flex gap-4 items-start shadow-sm">
          <div className="bg-[color-mix(in_srgb,var(--status-info)_12%,transparent)] p-2 rounded-xl text-[var(--status-info)] shrink-0 border border-[color-mix(in_srgb,var(--status-info)_30%,transparent)]">
            <FileText size={22} aria-hidden />
          </div>
          <div className="min-w-0">
            <h4 className="text-cuerpo font-bold text-[var(--status-info)]">
              Expediente Digital Centralizado
            </h4>
            <p className="text-caption text-[var(--text-secondary)] mt-2 leading-relaxed max-w-4xl">
              Esta pantalla es la carpeta legal del trabajador frente a la DT y
              Mutual. <strong>No necesitas llenarla a mano:</strong> los
              contratos y liquidaciones que emitas en sus respectivos módulos
              aparecerán mágicamente aquí. Solo usa la pestaña{" "}
              <span className="font-bold underline decoration-[var(--status-info)]">
                Carpeta Digital
              </span>{" "}
              para subir fotos o PDFs manuales (Licencias, Firmas EPP, Charla
              ODI).
            </p>
          </div>
        </div>

        {/* Pestañas de la Ficha */}
        <Tabs value={pestana} onValueChange={setPestana} className="w-full pb-10">
          <TabsList className="mb-6 flex w-full max-w-full justify-start overflow-x-auto @5xl:inline-flex @5xl:w-auto bg-[var(--bg-surface)] border border-[var(--border-default)] p-1 rounded-xl shadow-sm">
            <TabsTrigger
              value="datos"
              className="shrink-0 rounded-lg px-4 @md:px-6 py-2 text-cuerpo font-semibold"
            >
              Datos Personales
            </TabsTrigger>
            <TabsTrigger
              value="documentos"
              className="shrink-0 rounded-lg px-4 @md:px-6 py-2 text-cuerpo font-semibold"
            >
              Carpeta Digital
            </TabsTrigger>
            <TabsTrigger
              value="epp"
              className="shrink-0 rounded-lg px-4 @md:px-6 py-2 text-cuerpo font-semibold"
            >
              Registro EPP
            </TabsTrigger>
            <TabsTrigger
              value="contratos"
              className="shrink-0 rounded-lg px-4 @md:px-6 py-2 text-cuerpo font-semibold"
            >
              Contratos y Anexos
            </TabsTrigger>
            <TabsTrigger
              value="remuneraciones"
              className="shrink-0 rounded-lg px-4 @md:px-6 py-2 text-cuerpo font-semibold"
            >
              Remuneraciones
            </TabsTrigger>
          </TabsList>

          <TabsContent value="datos" className="mt-0">
            {/* Layout de 2 columnas para toda la info */}
            <div className="grid grid-cols-1 @4xl:grid-cols-2 gap-6">
              {/* COLUMNA IZQUIERDA */}
              <div className="space-y-6">
                <B2BPanel className="overflow-hidden">
                  <div className="px-6 py-4 border-b border-[var(--border-subtle)] bg-[var(--bg-base)]/50">
                    <h3 className="text-cuerpo font-bold text-[var(--text-primary)] uppercase tracking-wider">
                      Información Básica
                    </h3>
                  </div>
                  <div className="p-4 @md:p-6 grid grid-cols-2 gap-x-4 gap-y-6 wrap-anywhere">
                    <div>
                      <p className="text-caption text-[var(--text-muted)] mb-2">
                        RUT
                      </p>
                      <p className="font-semibold text-cuerpo font-mono">
                        {trabajador.rut ? formatearRut(trabajador.rut) : "—"}
                      </p>
                    </div>
                    <div>
                      <p className="text-caption text-[var(--text-muted)] mb-2">
                        Profesión
                      </p>
                      <p className="font-semibold text-cuerpo capitalize">
                        {trabajador.profesion || "Sin profesión"}
                      </p>
                    </div>
                    <div>
                      <p className="text-caption text-[var(--text-muted)] mb-2">
                        Cargo
                      </p>
                      <p className="font-semibold text-cuerpo capitalize">
                        {trabajador.cargoId}
                      </p>
                    </div>
                    <div>
                      <p className="text-caption text-[var(--text-muted)] mb-2">
                        Fecha de Nacimiento
                      </p>
                      <p className="font-semibold text-cuerpo">
                        {getFecha(trabajador.fechaNacimiento)}
                      </p>
                    </div>
                    <div>
                      <p className="text-caption text-[var(--text-muted)] mb-2">
                        Nacionalidad
                      </p>
                      <p className="font-semibold text-cuerpo">
                        {trabajador.nacionalidad || "Chilena"}
                      </p>
                    </div>
                    <div>
                      <p className="text-caption text-[var(--text-muted)] mb-2">
                        Estado Civil
                      </p>
                      <p className="font-semibold text-cuerpo capitalize">
                        {trabajador.estadoCivil || "—"}
                      </p>
                    </div>
                    <div>
                      <p className="text-caption text-[var(--text-muted)] mb-2">
                        Sexo
                      </p>
                      <p className="font-semibold text-cuerpo capitalize">
                        {trabajador.sexo || "—"}
                      </p>
                    </div>
                    <div>
                      <p className="text-caption text-[var(--text-muted)] mb-2">
                        Género
                      </p>
                      <p className="font-semibold text-cuerpo capitalize">
                        {trabajador.genero || "—"}
                      </p>
                    </div>
                  </div>
                </B2BPanel>

                <B2BPanel className="overflow-hidden">
                  <div className="px-6 py-4 border-b border-[var(--border-subtle)] bg-[var(--bg-base)]/50">
                    <h3 className="text-cuerpo font-bold text-[var(--text-primary)] uppercase tracking-wider">
                      Información de Contacto
                    </h3>
                  </div>
                  <div className="p-4 @md:p-6 grid grid-cols-2 gap-x-4 gap-y-6 wrap-anywhere">
                    <div className="col-span-2">
                      <p className="text-caption text-[var(--text-muted)] mb-2">
                        Email
                      </p>
                      <p className="font-semibold text-cuerpo">
                        {trabajador.emailPersonal ||
                          trabajador.emailEmpresa ||
                          "—"}
                      </p>
                    </div>
                    <div>
                      <p className="text-caption text-[var(--text-muted)] mb-2">
                        Teléfono
                      </p>
                      <p className="font-semibold text-cuerpo">
                        {trabajador.telefonoPersonal || "—"}
                      </p>
                    </div>
                    <div className="col-span-2">
                      <p className="text-caption text-[var(--text-muted)] mb-2">
                        Dirección
                      </p>
                      <p className="font-semibold text-cuerpo">
                        {trabajador.direccion || "—"}
                      </p>
                    </div>
                    <div>
                      <p className="text-caption text-[var(--text-muted)] mb-2">
                        Comuna
                      </p>
                      <p className="font-semibold text-cuerpo">
                        {trabajador.comuna || "—"}
                      </p>
                    </div>
                    <div>
                      <p className="text-caption text-[var(--text-muted)] mb-2">
                        Ciudad
                      </p>
                      <p className="font-semibold text-cuerpo">
                        {trabajador.ciudad || "—"}
                      </p>
                    </div>
                    <div>
                      <p className="text-caption text-[var(--text-muted)] mb-2">
                        Teléfono Emergencia
                      </p>
                      <p className="font-semibold text-cuerpo text-[var(--status-error)]">
                        {trabajador.contactoEmergencia?.telefono || "—"}
                      </p>
                    </div>
                    <div>
                      <p className="text-caption text-[var(--text-muted)] mb-2">
                        Contacto Emergencia
                      </p>
                      <p className="font-semibold text-cuerpo">
                        {trabajador.contactoEmergencia?.nombre || "—"}
                      </p>
                    </div>
                  </div>
                </B2BPanel>
              </div>

              {/* COLUMNA DERECHA */}
              <div className="space-y-6">
                {/* Acceso self-service del trabajador a sus propios documentos. */}
                <PortalAccesoCard
                  trabajador={trabajador}
                  onCambio={() => void recargar()}
                />

                <B2BPanel className="overflow-hidden">
                  <div className="px-6 py-4 border-b border-[var(--border-subtle)] bg-[var(--bg-base)]/50">
                    <h3 className="text-cuerpo font-bold text-[var(--text-primary)] uppercase tracking-wider">
                      Información Bancaria
                    </h3>
                  </div>
                  <div className="p-4 @md:p-6 grid grid-cols-2 gap-x-4 gap-y-6 wrap-anywhere">
                    <div>
                      <p className="text-caption text-[var(--text-muted)] mb-2">
                        Banco
                      </p>
                      <p className="font-semibold text-cuerpo">
                        {trabajador.datosBancarios?.banco || "—"}
                      </p>
                    </div>
                    <div>
                      <p className="text-caption text-[var(--text-muted)] mb-2">
                        Tipo de Cuenta
                      </p>
                      <p className="font-semibold text-cuerpo capitalize">
                        {trabajador.datosBancarios?.tipoCuenta?.replace(
                          "_",
                          " ",
                        ) || "—"}
                      </p>
                    </div>
                    <div className="col-span-2">
                      <p className="text-caption text-[var(--text-muted)] mb-2">
                        Número Cuenta
                      </p>
                      <p className="font-semibold text-cuerpo font-mono tracking-widest">
                        {trabajador.datosBancarios?.numeroCuenta || "—"}
                      </p>
                    </div>
                  </div>
                </B2BPanel>

                <B2BPanel className="overflow-hidden">
                  <div className="px-6 py-4 border-b border-[var(--border-subtle)] bg-[var(--bg-base)]/50">
                    <h3 className="text-cuerpo font-bold text-[var(--text-primary)] uppercase tracking-wider">
                      Información Previsional y Salud
                    </h3>
                  </div>
                  <div className="p-4 @md:p-6 grid grid-cols-2 gap-x-4 gap-y-6 wrap-anywhere">
                    <div>
                      <p className="text-caption text-[var(--text-muted)] mb-2">
                        Régimen Previsional
                      </p>
                      <p className="font-semibold text-cuerpo uppercase">AFP</p>
                    </div>
                    <div>
                      <p className="text-caption text-[var(--text-muted)] mb-2">
                        Previsión
                      </p>
                      <p className="font-semibold text-cuerpo capitalize">
                        {trabajador.afp || "—"}
                      </p>
                    </div>
                    <div>
                      <p className="text-caption text-[var(--text-muted)] mb-2">
                        Salud
                      </p>
                      <p className="font-semibold text-cuerpo capitalize">
                        {trabajador.prevision || "—"}
                      </p>
                    </div>
                    <div className="col-span-2">
                      <p className="text-caption text-[var(--text-muted)] mb-2">
                        Plan de Salud
                      </p>
                      <p className="font-semibold text-cuerpo">
                        {trabajador.planSalud || "No tiene plan de salud"}
                      </p>
                    </div>
                    <div>
                      <p className="text-caption text-[var(--text-muted)] mb-2">
                        Valor plan
                      </p>
                      <p className="font-semibold text-cuerpo">
                        {trabajador.valorPlanSalud
                          ? `${trabajador.valorPlanSalud.toLocaleString("es-CL", { maximumFractionDigits: 4 })} UF`
                          : "—"}
                      </p>
                    </div>
                    <div>
                      <p className="text-caption text-[var(--text-muted)] mb-2">
                        Cargas Familiares
                      </p>
                      <p className="font-semibold text-cuerpo">
                        {trabajador.asignacionFamiliar?.numeroCargas || 0}
                      </p>
                    </div>
                  </div>
                </B2BPanel>

                <B2BPanel className="overflow-hidden">
                  <div className="px-6 py-4 border-b border-[var(--border-subtle)] bg-[var(--bg-base)]/50">
                    <h3 className="text-cuerpo font-bold text-[var(--text-primary)] uppercase tracking-wider">
                      Información Adicional
                    </h3>
                  </div>
                  <div className="p-4 @md:p-6 space-y-6 break-words">
                    <div>
                      <p className="text-caption text-[var(--text-muted)] mb-2">
                        Acerca del Empleado
                      </p>
                      <p className="text-cuerpo text-[var(--text-secondary)]">
                        {trabajador.acercaDe || "Sin información adicional."}
                      </p>
                    </div>
                    <div>
                      <p className="text-caption text-[var(--text-muted)] mb-2">
                        Enfermedad o Alergias
                      </p>
                      <p className="text-cuerpo text-[var(--text-secondary)]">
                        {trabajador.alergiasEnfermedades ||
                          "Ninguna registrada."}
                      </p>
                    </div>
                  </div>
                </B2BPanel>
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
