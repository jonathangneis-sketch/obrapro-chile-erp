"use client";
import { formatFechaConOpciones } from "@/lib/formato";

import React, { useState, useEffect, useCallback } from "react";
import { BackLink } from "@/components/kernel/BackLink";
import { EncabezadoPagina } from "@/components/ui/EncabezadoPagina";
import {
  AlertCircle,
  Clock,
  FileSignature,
  FileWarning,
  PenTool,
  RefreshCw,
  ShieldAlert,
} from "lucide-react";
import { toast } from "sonner";
import { useAuth } from "@/contexts/AuthContext";
import { formatFechaCL } from "@/lib/utils/fechaChile";
import { useRouter } from "next/navigation";
import { conDatosDelContrato, contratoFirmado } from "@/lib/domain/hr/fichaDesdeContrato";
import { rrhhDocumentosApplicationService } from "@/lib/services/rrhhDocumentosApplicationService";
import type { Trabajador, ContratoTrabajo } from "@/types/rrhh";
import {
  evaluarPlazoFijo,
  plazoEscrituracionDias,
} from "@/lib/domain/hr/contratoReglas";
import { fechaISOChile } from "@/lib/utils/fechaChile";
import ContratoFormModal from "@/components/rrhh/ContratoFormModal";
import { B2BPanel } from "@/components/b2b/B2BPanel";
import { B2BButton } from "@/components/b2b/B2BButton";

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
  const [modalOpen, setModalOpen] = useState(false);
  const [selectedTrabajadorId, setSelectedTrabajadorId] = useState<
    string | undefined
  >(undefined);

  const [trabajadores, setTrabajadores] = useState<Trabajador[]>([]);
  const [contratos, setContratos] = useState<ContratoTrabajo[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  const cargarTrabajadores = useCallback(() => {
    if (!organizationId) return;
    setIsLoading(true);
    Promise.all([
      rrhhDocumentosApplicationService.listTrabajadoresActivos(organizationId),
      // El historial de contratos solo afina la alerta de renovaciones: si
      // falla, la pantalla sigue con la ficha del trabajador.
      rrhhDocumentosApplicationService.listContratos<ContratoTrabajo>(
        organizationId,
      ).catch(() => [] as ContratoTrabajo[]),
    ])
      .then(([res, cs]) => {
        setTrabajadores(conDatosDelContrato(res, cs));
        setContratos(cs);
      })
      .catch((err) => {
        console.error(err);
        toast.error("Error al cargar trabajadores");
      })
      .finally(() => setIsLoading(false));
  }, [organizationId]);

  useEffect(() => {
    cargarTrabajadores();
  }, [cargarTrabajadores]);

  // Funciones helpers de fecha
  const getMillis = (t: unknown) => {
    if (!t) return 0;
    if (typeof t === "object" && t !== null) {
      const ts = t as { toMillis?: () => number; seconds?: number };
      if (typeof ts.toMillis === "function") return ts.toMillis();
      if (typeof ts.seconds === "number") return ts.seconds * 1000;
    }
    return new Date(t as string | number | Date).getTime();
  };

  const getFormatDate = (t: unknown) => {
    if (typeof t === "string") return formatFechaCL(t, "Sin registro");
    const ms = getMillis(t);
    if (!ms) return "Sin registro";
    return formatFechaConOpciones(new Date(ms));
  };

  const isoDe = (t: unknown): string | undefined => {
    const ms = getMillis(t);
    return ms ? fechaISOChile(new Date(ms)) : undefined;
  };

  const formatTipoContrato = (tipo: string) => {
    switch (tipo) {
      case "plazo_fijo":
        return "Plazo Fijo";
      case "por_faena":
        return "Obra/Faena";
      case "indefinido":
        return "Indefinido";
      case "subcontrato":
        return "Subcontrato";
      default:
        return tipo;
    }
  };

  // 1. Escrituración pendiente (Art. 9 CT). Cuenta como escriturado: un PDF
  // adjunto en la ficha, la atestación de firma en papel del alta, o un
  // contrato del módulo firmado (aprobarlo para firma no basta). Antes solo se miraba el PDF
  // adjunto: un contrato firmado en el portal seguía marcado como infracción.
  const contratosPorTrabajador = new Map<string, ContratoTrabajo[]>();
  for (const c of contratos) {
    const lista = contratosPorTrabajador.get(c.trabajadorId) ?? [];
    lista.push(c);
    contratosPorTrabajador.set(c.trabajadorId, lista);
  }
  const onboardingPendientes = trabajadores
    .filter((t) => {
      const docUrl =
        (t as Trabajador & { documentos?: { contratoUrl?: string } }).documentos
          ?.contratoUrl || t.urlContratoAdjunto;
      if (docUrl || t.contratoFirmado) return false;
      return !(contratosPorTrabajador.get(t.id) ?? []).some(contratoFirmado);
    })
    .map((t) => {
      // Art. 9 CT: 15 días; 5 si es por obra/faena o dura menos de 30 días.
      const diasLegales = plazoEscrituracionDias(
        t.tipoContrato,
        isoDe(t.fechaIngreso),
        isoDe(t.fechaTermino),
      );

      const msIngreso = getMillis(t.fechaIngreso);
      const diasPasados = msIngreso
        ? Math.floor((Date.now() - msIngreso) / (1000 * 60 * 60 * 24))
        : 0;
      const diasRestantes = diasLegales - diasPasados;

      return {
        id: t.id,
        rut: t.rut,
        name: `${t.nombres} ${t.apellidos}`,
        cargo: t.cargoId || "Sin Cargo",
        tipo: formatTipoContrato(t.tipoContrato),
        fechaIngreso: getFormatDate(t.fechaIngreso),
        diasLegales,
        diasRestantes,
        tieneBorrador: (contratosPorTrabajador.get(t.id) ?? []).some((c) => c.estadoContrato === "borrador"),
      };
    });

  // 2. Vencimientos a Plazo Fijo/Faena (Próximos 30 días o vencidos)
  const contratosVencimiento = trabajadores
    .filter((t) => {
      if (t.tipoContrato !== "plazo_fijo" && t.tipoContrato !== "por_faena")
        return false;
      if (!t.fechaTermino) return false;
      const msTermino = getMillis(t.fechaTermino);
      const diasRestantes = Math.floor(
        (msTermino - Date.now()) / (1000 * 60 * 60 * 24),
      );
      return diasRestantes <= 30;
    })
    .map((t) => {
      const msTermino = getMillis(t.fechaTermino);
      const diasRestantes = Math.floor(
        (msTermino - Date.now()) / (1000 * 60 * 60 * 24),
      );
      return {
        id: t.id,
        rut: t.rut,
        name: `${t.nombres} ${t.apellidos}`,
        cargo: t.cargoId || "Sin Cargo",
        tipo: formatTipoContrato(t.tipoContrato),
        venceEn: getFormatDate(t.fechaTermino),
        diasRestantes,
      };
    })
    .sort((a, b) => a.diasRestantes - b.diasRestantes);

  /**
   * 3. Alerta Legal: plazo fijo que pasa (o pasará) a indefinido — Art. 159 N°4 CT.
   *
   * ⚠ CORREGIDO 2026-10-08 — antes alertaba a los 75 días y daba por
   * "convertido" todo plazo fijo con 90 días de antigüedad. Esa regla no
   * existe en la ley. Lo que convierte un plazo fijo en indefinido es: seguir
   * trabajando después del vencimiento, la segunda renovación, o más de dos
   * contratos a plazo con 12 meses de servicios en 15 meses (presunción).
   * Se avisa además lo que vence en los próximos 15 días.
   */
  const hoyISO = fechaISOChile();
  const contratosPlazoPorTrabajador = new Map<
    string,
    { fechaInicioISO: string; fechaTerminoISO?: string }[]
  >();
  for (const c of contratos) {
    if (c.tipoContrato !== "plazo_fijo") continue;
    const inicio = isoDe(c.fechaInicio);
    if (!inicio) continue;
    const lista = contratosPlazoPorTrabajador.get(c.trabajadorId) ?? [];
    lista.push({
      fechaInicioISO: inicio,
      fechaTerminoISO: isoDe(c.fechaTermino),
    });
    contratosPlazoPorTrabajador.set(c.trabajadorId, lista);
  }

  const alertasConversionIndefinido = trabajadores
    .filter((t) => t.tipoContrato === "plazo_fijo")
    .map((t) => {
      const evaluacion = evaluarPlazoFijo({
        hoyISO,
        fechaTerminoISO: isoDe(t.fechaTermino),
        sigueActivo: true,
        contratosPlazo: contratosPlazoPorTrabajador.get(t.id),
      });
      return {
        id: t.id,
        rut: t.rut,
        name: `${t.nombres} ${t.apellidos}`,
        cargo: t.cargoId || "Sin Cargo",
        evaluacion,
        yaConvertido:
          evaluacion.estado !== "vigente" && evaluacion.estado !== "por_vencer",
      };
    })
    .filter((a) => a.evaluacion.estado !== "vigente")
    .sort(
      (a, b) =>
        Number(b.yaConvertido) - Number(a.yaConvertido) ||
        (a.evaluacion.diasParaTermino ?? 0) -
          (b.evaluacion.diasParaTermino ?? 0),
    );

  /** FIX: Renovar navega a la ficha del trabajador para crear el anexo desde ahí */
  const handleRenovar = (contrato: { id: string; name: string }) => {
    router.push(`/dashboard/rrhh/trabajadores/${contrato.id}?tab=contratos`);
    toast.info(
      `Abriendo ficha de ${contrato.name} para generar el Anexo de Renovación`,
    );
  };

  return (
    <div className="flex flex-col gap-6 bg-[var(--bg-base)]">
      <div className="mx-auto w-full max-w-7xl flex flex-col gap-6 p-4 @md:p-6 @3xl:p-8">
        <BackLink href="/dashboard/rrhh" label="Centro de Operaciones RRHH" />

        <EncabezadoPagina
          seccion="Recursos humanos"
          icono={FileSignature}
          titulo="Contratos y anexos"
          descripcion="Gestión documental, contratos laborales y anexos legales."
          className="!mb-0"
          acciones={
            <B2BButton
              onClick={() => {
                setSelectedTrabajadorId(undefined);
                setModalOpen(true);
              }}
              className="shrink-0"
            >
              <FileSignature size={18} aria-hidden />
              Crear Contrato
            </B2BButton>
          }
        />

        {isLoading ? (
          <div className="py-20 text-center text-[var(--text-muted)] font-medium">
            Cargando nómina de trabajadores...
          </div>
        ) : (
          <div className="grid grid-cols-1 @3xl:grid-cols-2 @6xl:grid-cols-3 gap-4">
            {/* PANEL 1: ONBOARDING Y FIRMAS PENDIENTES */}
            <B2BPanel className="overflow-hidden flex flex-col h-[600px]">
              <div className="p-4 border-b border-[var(--border-subtle)] flex flex-wrap justify-between items-center gap-2 bg-[color-mix(in_srgb,var(--bg-elevated)_50%,transparent)] shrink-0">
                <h3 className="font-bold text-[var(--text-primary)] flex items-center gap-2">
                  <PenTool size={18} className="text-[var(--status-warning)]" />{" "}
                  Escrituración Pendiente
                </h3>
                <span className="text-caption font-bold px-2 py-1 bg-[color-mix(in_srgb,var(--status-warning)_12%,transparent)] text-[var(--status-warning)] rounded-lg">
                  {onboardingPendientes.length} Alertas
                </span>
              </div>

              <div className="p-4 flex-1 overflow-y-auto space-y-4">
                {onboardingPendientes.length === 0 && (
                  <div className="text-center p-6 text-[var(--text-muted)]">
                    Todos los trabajadores tienen contrato digitalizado.
                  </div>
                )}
                {onboardingPendientes.map((req) => (
                  <div
                    key={req.id}
                    className={`p-4 border rounded-xl flex flex-col justify-between gap-4 transition-colors ${req.diasRestantes < 0 ? "bg-[color-mix(in_srgb,var(--status-error)_8%,transparent)] border-[color-mix(in_srgb,var(--status-error)_30%,transparent)] " : "bg-[var(--bg-surface)] border-[var(--border-subtle)] hover:border-[color-mix(in_srgb,var(--status-warning)_50%,transparent)]"}`}
                  >
                    <div className="min-w-0 break-words">
                      <h4 className="font-bold text-[var(--text-primary)]">
                        {req.name}
                      </h4>
                      <p className="text-caption text-[var(--text-muted)] mt-2">
                        {req.rut} • {req.tipo}
                      </p>
                      <p className="text-caption font-mono mt-2 flex items-center gap-2 opacity-80">
                        <Clock size={12} /> Ingreso: {req.fechaIngreso} (Plazo
                        legal: {req.diasLegales} días)
                      </p>
                    </div>
                    <div className="text-right">
                      {req.diasRestantes < 0 ? (
                        <div className="inline-flex items-center gap-2 px-4 py-2 bg-[color-mix(in_srgb,var(--status-error)_12%,transparent)] text-[var(--status-error)] font-bold text-caption rounded-lg">
                          <AlertCircle size={14} /> ¡Infracción DT! (
                          {Math.abs(req.diasRestantes)} días tarde)
                        </div>
                      ) : (
                        <div className="inline-flex items-center gap-2 px-4 py-2 bg-[color-mix(in_srgb,var(--status-warning)_12%,transparent)] text-[var(--status-warning)] font-bold text-caption rounded-lg">
                          <Clock size={14} /> Quedan {req.diasRestantes} días
                        </div>
                      )}
                      {req.tieneBorrador ? (
                        // Ya existe un borrador: se continúa ese (PDF, aviso
                        // al trabajador y firma), no se crea un segundo contrato.
                        <B2BButton
                          onClick={() => router.push(`/dashboard/rrhh/trabajadores/${req.id}?tab=contratos`)}
                          tamano="sm" className="block w-full mt-2"
                        >
                          Continuar contrato
                        </B2BButton>
                      ) : (
                        <B2BButton
                          onClick={() => {
                            setSelectedTrabajadorId(req.id);
                            setModalOpen(true);
                          }}
                          tamano="sm" className="block w-full mt-2"
                        >
                          Crear contrato
                        </B2BButton>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </B2BPanel>

            {/* PANEL 2: VENCIMIENTOS PLAZO FIJO */}
            <B2BPanel className="overflow-hidden flex flex-col h-[600px]">
              <div className="p-4 border-b border-[var(--border-subtle)] flex flex-wrap justify-between items-center gap-2 bg-[color-mix(in_srgb,var(--bg-elevated)_50%,transparent)] shrink-0">
                <h3 className="font-bold text-[var(--text-primary)] flex items-center gap-2">
                  <FileWarning
                    size={18}
                    className="text-[var(--status-error)]"
                  />{" "}
                  Próximos Vencimientos
                </h3>
                <span className="text-caption font-bold px-2 py-1 bg-[color-mix(in_srgb,var(--status-error)_12%,transparent)] text-[var(--status-error)] rounded-lg">
                  {contratosVencimiento.length} Críticos
                </span>
              </div>

              <div className="p-4 flex-1 overflow-y-auto space-y-4">
                {contratosVencimiento.length === 0 && (
                  <div className="text-center p-6 text-[var(--text-muted)]">
                    No hay contratos por vencer en los próximos 30 días.
                  </div>
                )}
                {contratosVencimiento.map((contrato) => (
                  <div
                    key={contrato.id}
                    className="p-4 bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-xl hover:border-[color-mix(in_srgb,var(--status-error)_50%,transparent)] transition-colors"
                  >
                    <div className="flex flex-wrap justify-between items-start gap-2 mb-4">
                      <div className="min-w-0 break-words">
                        <h4 className="font-bold text-[var(--text-primary)]">
                          {contrato.name}
                        </h4>
                        <p className="text-caption text-[var(--text-muted)] mt-2">
                          {contrato.cargo}
                        </p>
                      </div>
                      <div
                        className={`px-2 py-1 rounded-md text-caption font-bold border ${contrato.diasRestantes < 0 ? "bg-[color-mix(in_srgb,var(--status-error)_8%,transparent)] text-[var(--status-error)] border-[color-mix(in_srgb,var(--status-error)_50%,transparent)] " : "bg-[color-mix(in_srgb,var(--status-error)_8%,transparent)] text-[var(--status-error)] border-[color-mix(in_srgb,var(--status-error)_30%,transparent)] "}`}
                      >
                        {contrato.diasRestantes < 0
                          ? `Vencido hace ${Math.abs(contrato.diasRestantes)} días`
                          : `Vence en ${contrato.diasRestantes} días`}
                      </div>
                    </div>

                    <div className="flex items-center gap-2 bg-[var(--bg-elevated)] p-2 rounded-lg text-caption font-mono text-[var(--text-secondary)] mb-4">
                      <FileSignature size={14} className="opacity-50" />
                      <span>
                        Requiere verificar cantidad de anexos previos.
                      </span>
                    </div>

                    <div className="flex gap-2">
                      <button
                        onClick={() => handleRenovar(contrato)}
                        className="flex-1 bg-[var(--bg-base)] hover:bg-[var(--border-subtle)] text-[var(--text-primary)] text-caption font-bold py-2 rounded-lg transition-colors"
                      >
                        Renovar Contrato
                      </button>
                      <button
                        onClick={() =>
                          router.push("/dashboard/rrhh/finiquitos")
                        }
                        className="flex-1 bg-[color-mix(in_srgb,var(--status-error)_8%,transparent)] hover:bg-[color-mix(in_srgb,var(--status-error)_12%,transparent)] text-[var(--status-error)] text-caption font-bold py-2 rounded-lg transition-colors border border-[color-mix(in_srgb,var(--status-error)_50%,transparent)]"
                      >
                        Liquidar / Finiquitar
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </B2BPanel>

            {/* PANEL 3: ALERTA LEGAL — CONVERSIÓN A INDEFINIDO (Art. 159 N°4) */}
            <div className="bg-[var(--bg-surface)] border border-[color-mix(in_srgb,var(--status-warning)_50%,transparent)] rounded-xl overflow-hidden shadow-sm flex flex-col h-[600px]">
              <div className="p-4 border-b border-[color-mix(in_srgb,var(--status-warning)_30%,transparent)] flex flex-wrap justify-between items-center gap-2 bg-[color-mix(in_srgb,var(--status-warning)_8%,transparent)] shrink-0">
                <h3 className="font-bold text-[var(--text-primary)] flex items-center gap-2">
                  <ShieldAlert
                    size={18}
                    className="text-[var(--status-warning)]"
                  />{" "}
                  Riesgo Legal: Indefinido
                </h3>
                <span className="text-caption font-bold px-2 py-1 bg-[color-mix(in_srgb,var(--status-warning)_12%,transparent)] text-[var(--status-warning)] rounded-lg">
                  {alertasConversionIndefinido.length} Alertas
                </span>
              </div>
              <div className="p-4 bg-[color-mix(in_srgb,var(--status-warning)_70%,transparent)] border-b border-[color-mix(in_srgb,var(--status-warning)_30%,transparent)] shrink-0">
                <p className="text-caption text-[var(--status-warning)] font-medium leading-relaxed">
                  Art. 159 N°4 CT: el plazo fijo pasa a{" "}
                  <strong>indefinido</strong> si el trabajador sigue trabajando
                  después del vencimiento, con la segunda renovación, o se
                  presume así con más de dos contratos a plazo y 12 meses de
                  servicios en 15 meses. Se avisa 15 días antes del vencimiento.
                </p>
              </div>
              <div className="p-4 flex-1 overflow-y-auto space-y-4">
                {alertasConversionIndefinido.length === 0 && (
                  <div className="text-center p-6 text-[var(--text-muted)] text-cuerpo">
                    No hay contratos a plazo fijo por vencer ni convertidos en
                    indefinidos.
                  </div>
                )}
                {alertasConversionIndefinido.map((item) => (
                  <div
                    key={item.id}
                    className={`p-4 border rounded-xl flex flex-col gap-2 ${
                      item.yaConvertido
                        ? "bg-[color-mix(in_srgb,var(--status-error)_8%,transparent)] border-[color-mix(in_srgb,var(--status-error)_50%,transparent)] "
                        : "bg-[color-mix(in_srgb,var(--status-warning)_8%,transparent)] border-[color-mix(in_srgb,var(--status-warning)_30%,transparent)] "
                    }`}
                  >
                    <div className="flex flex-wrap justify-between items-start gap-2">
                      <div className="min-w-0 break-words">
                        <h4 className="font-bold text-[var(--text-primary)] text-cuerpo">
                          {item.name}
                        </h4>
                        <p className="text-caption text-[var(--text-muted)]">
                          {item.rut} • {item.cargo}
                        </p>
                      </div>
                      <div
                        className={`px-2 py-1 rounded-md text-caption font-bold ${
                          item.yaConvertido
                            ? "bg-[color-mix(in_srgb,var(--status-error)_12%,transparent)] text-[var(--status-error)] "
                            : "bg-[color-mix(in_srgb,var(--status-warning)_12%,transparent)] text-[var(--status-warning)] "
                        }`}
                      >
                        {item.yaConvertido
                          ? "Ya es indefinido"
                          : `Vence en ${Math.max(0, item.evaluacion.diasParaTermino ?? 0)} días`}
                      </div>
                    </div>
                    <p className="text-caption text-[var(--text-secondary)]">
                      {item.evaluacion.mensaje}
                    </p>
                    <B2BButton
                      onClick={() =>
                        router.push(`/dashboard/rrhh/trabajadores/${item.id}`)
                      }
                      tamano="sm" className="w-full flex"
                    >
                      <RefreshCw size={12} />
                      {item.yaConvertido
                        ? "Formalizar como Indefinido"
                        : "Renovar antes del límite"}
                    </B2BButton>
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
