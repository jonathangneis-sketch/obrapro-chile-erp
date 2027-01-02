"use client";

import { mensajeErrorUsuario } from "@/lib/utils/mensajeError";
import { contieneTexto } from "@/lib/utils/contieneTexto";
import React, {
  useEffect,
  useRef,
  useState,
  useCallback,
  Suspense,
} from "react";
import { toast } from "sonner";
import { useSearchParams, useRouter } from "next/navigation";
import { motion } from "framer-motion";
import { useAuth } from "@/contexts/AuthContext";
import { B2BModal, B2BButton } from "@/components/b2b";
import LiquidacionFormModal, {
  type TrabajadorOption,
  type LiquidacionFormState,
  type CalcLiquidacion,
  itemsNoImponiblesPorDefecto,
} from "@/components/rrhh/LiquidacionFormModal";
import { useProGate } from "@/hooks/useProGate";
import ImportarCSVLiquidacionesModal, {
  type DatoVariableCSV,
} from "@/components/rrhh/ImportarCSVLiquidacionesModal";
import { rrhhDocumentosApplicationService } from "@/lib/services/rrhhDocumentosApplicationService";
import { HRRepository } from "@/lib/repositories/HRRepository";
import { RegistroProduccionRepository } from "@/lib/repositories/RegistroProduccionRepository";
import { aRegistroVariable } from "@/lib/domain/hr/registroProduccion";
import { prepararVariablesLiquidacion } from "@/lib/domain/hr/variablesLiquidacion";
import type { ItemLiquidacion } from "@/lib/domain/hr/itemsLiquidacion";
import type {
  LiquidacionSueldo,
  EstadoLiquidacion,
} from "@/lib/domain/hr/remuneracionesTypes";
import {
  getTasaAFP,
  type TipoContratoCesantia,
  type TasaAFP,
} from "@/lib/domain/hr/previredIndicadores";
import {
  calcularLiquidacionCompleta,
  camposLegacyDesdeItems,
  type ResultadoLiquidacionCompleta,
} from "@/lib/domain/hr/liquidacionEngine";
import {
  indicadoresEconomicosService,
  esIndicadorDeRespaldo,
} from "@/lib/services/indicadoresEconomicosService";
import { parametrosLegalesService } from "@/lib/services/parametrosLegalesService";
import { conTasaVigente, type ParametrosLiquidacionVivos } from "@/lib/domain/hr/parametrosPrevired";
import { AvisoIndicadoresRespaldo } from "@/components/rrhh/AvisoIndicadoresRespaldo";
import { AvisosLegales } from "@/components/rrhh/AvisosLegales";
import { AvisoHorasExtraSobrepagadas } from "@/components/rrhh/AvisoHorasExtraSobrepagadas";
import { AvisoTerminadosSinLiquidar } from "@/components/rrhh/AvisoTerminadosSinLiquidar";
import { terminadosSinLiquidar } from "@/lib/domain/hr/terminadosSinLiquidar";
import { AvisoHorasExtraSinCalcular } from "@/components/rrhh/AvisoHorasExtraSinCalcular";
import {
  trabajadoresConHorasExtra,
  horasExtraAprobadasPorTrabajador,
  type HorasExtraCierreTrabajador,
} from "@/lib/services/horasExtraPeriodoService";
import { asignacionFamiliarParaLiquidacion } from "@/lib/domain/hr/asignacionFamiliar";
import { auditarHorasExtraPeriodo } from "@/lib/domain/hr/auditoriaHorasExtra";
import { EncabezadoPagina } from "@/components/ui/EncabezadoPagina";
import { registrarEventoLiquidacion } from "@/lib/services/ComplianceGate";
import { formatCLP } from "@/lib/utils/formatoMoneda";
import { fechaISOLocal, formatFechaCL } from "@/lib/utils/fechaChile";
import { fechaIngresoISODeTimestamp } from "@/lib/domain/hr/antiguedadServicio";
import { correoDeTrabajador } from "@/lib/services/email/destinatarioTrabajador";
import { motivoNoPagable } from "@/lib/domain/hr/liquidacionPago";
import {
  avisosParametrosLegales,
  parametrosEmpleadorDesdePerfil,
  parametrosLiquidacionTrabajador,
  type DatosContratoParaLiquidacion,
  type ParametrosEmpleador,
} from "@/lib/domain/hr/parametrosLiquidacion";
import { resolverContratoVigentePorPeriodo } from "@/lib/domain/hr/contratoVigente";
import { organizacionRepository } from "@/lib/repositories/OrganizacionRepository";
import type { ContratoTrabajo } from "@/types/rrhh";
import {
  resumenAusenciasPeriodo,
  type AusenciaRRHH,
} from "@/lib/domain/hr/ausencias";
import { ausenciasApplicationService } from "@/lib/services/ausenciasApplicationService";
import {
  Plus,
  Search,
  FileText,
  CheckCircle2,
  DollarSign,
  Eye,
  Upload,
  Filter,
  AlertTriangle,
  X,
  CheckCircle,
  Users,
  Send,
  Lock,
  Unlock,
  Loader2,
  BadgeCheck,
} from "lucide-react";
import { esSesionInvitada } from "@/lib/auth/sesionInvitada";
import { abrirDocumento } from "@/lib/documentos/visorDocumento";
import { B2BPanel } from "@/components/b2b/B2BPanel";

const hrRepo = new HRRepository();

const ESTADO_LABELS: Record<EstadoLiquidacion, string> = {
  borrador: "Borrador",
  emitida: "Emitida",
  pagada: "Pagada",
};

const fmt = formatCLP;

/**
 * ⚠ ELIMINADO (ago-2026) — generación de PDF en el navegador con jsPDF.
 *
 * Aquí vivía `exportarPDF()`, ~115 líneas que dibujaban una liquidación con
 * jsPDF y la bajaban al disco de quien apretaba el botón. Tenía tres problemas
 * que ninguna mejora de diseño podía arreglar:
 *
 *   1. El documento no quedaba archivado en ninguna parte: existía solo en la
 *      carpeta de descargas de esa persona.
 *   2. El trabajador nunca lo recibía. No había envío ni portal.
 *   3. Era un documento DISTINTO del que hoy recibe el trabajador. Dos papeles
 *      para una misma liquidación es exactamente lo que no se quiere cuando
 *      alguien reclama por una cifra.
 *
 * Ahora el PDF se genera una sola vez en el servidor
 * (`liquidacionPdfService`), se archiva en Storage con su hash y se sirve
 * firmado tanto a RRHH como al trabajador. Ver
 * `/api/rrhh/liquidaciones/[id]/emitir`.
 */

/**
 * Construye el payload que persiste `HRRepository.saveLiquidacion` a partir
 * del resultado del motor unificado (`calcularLiquidacionCompleta`).
 *
 * Punto único de mapeo — usado tanto por la emisión individual
 * (`handleSaveModal`) como por el cierre masivo (`handleCerrarNomina`), que
 * antes de este cambio tenían DOS cálculos independientes e inconsistentes
 * (el masivo ni siquiera incluía horas extra en la gratificación). Ambos
 * flujos ahora llaman a `calcularLiquidacionCompleta` y pasan el resultado
 * por esta misma función — no puede haber una tercera forma de armar una
 * liquidación.
 */
function construirPayloadLiquidacion(params: {
  trabajadorId: string;
  trabajadorNombre: string;
  trabajadorRut: string;
  tipoContrato: TipoContratoCesantia;
  periodo: string;
  estado: EstadoLiquidacion;
  sueldoBaseInput: number;
  resultado: ResultadoLiquidacionCompleta;
  tasaMutualAdicional: number;
  afiliadaCCAF: boolean;
  /** Días trabajados del periodo (ver `LiquidacionSueldo.diasTrabajados`) — lo que el motor usó para prorratear. */
  diasTrabajados: number;
  /** Obra/proyecto del trabajador al momento de emitir (ver `LiquidacionSueldo.proyectoId`). */
  proyectoId?: string;
  /**
   * Previsión de salud del trabajador ("isapre" | "fonasa") al momento de
   * emitir — el motor de cálculo (`calcularLiquidacionCompleta`) no la
   * incluye en `descuentoSalud` (solo calcula el monto), así que se snapshotea
   * acá explícitamente. Antes solo el cierre masivo la registraba; una
   * liquidación individual quedaba con `descuentoSalud.institucion` vacío
   * — dato que el generador Previred necesita para distinguir Fonasa de
   * Isapre (columna 75 del archivo 105).
   */
  institucionSalud?: string;
  /** Licencias y permisos del período ya descontados de `diasTrabajados` (snapshot). */
  ausencias?: {
    diasLicencia: number;
    diasSinGoce: number;
    diasPermisoPagado: number;
  };
}): Omit<LiquidacionSueldo, "id" | "organizationId" | "generadaEn"> {
  const { resultado } = params;
  const legacy = camposLegacyDesdeItems(resultado);

  return {
    trabajadorId: params.trabajadorId,
    trabajadorNombre: params.trabajadorNombre,
    trabajadorRut: params.trabajadorRut,
    tipoContrato: params.tipoContrato,
    periodo: params.periodo,
    diasTrabajados: params.diasTrabajados,
    proyectoId: params.proyectoId ?? undefined,
    sueldoBase: params.sueldoBaseInput,
    horasExtrasMonto: resultado.horasExtra.monto,
    horasExtrasHoras: resultado.horasExtra.horasExtras,
    valorHoraExtra: resultado.horasExtra.valorHoraExtra,
    gratificacionLegal: resultado.gratificacionLegal,
    itemsHaberesImponibles: resultado.itemsHaberesImponibles,
    totalImponible: resultado.totalImponible,
    asignacionMovilizacion: legacy.asignacionMovilizacion,
    asignacionColacion: legacy.asignacionColacion,
    viaticos: legacy.viaticos,
    itemsHaberesNoImponibles: resultado.itemsHaberesNoImponibles,
    totalNoImponible: resultado.totalNoImponible,
    totalHaberes: resultado.totalHaberes,
    descuentoAFP: resultado.descuentoAFP,
    descuentoSalud: params.institucionSalud
      ? { ...resultado.descuentoSalud, institucion: params.institucionSalud }
      : resultado.descuentoSalud,
    descuentoSeguroCesantia: resultado.descuentoSeguroCesantia,
    otrosDescuentos: legacy.otrosDescuentos,
    itemsDescuentosAdicionales: resultado.itemsDescuentosAdicionales,
    impuestoUnico: resultado.impuestoUnico,
    totalDescuentos: resultado.totalDescuentos,
    alcanceLiquido: resultado.alcanceLiquido,
    costoEmpleador: resultado.costoEmpleador,
    tasaMutualAdicional: params.tasaMutualAdicional,
    afiliadaCCAF: params.afiliadaCCAF,
    estado: params.estado,
    // Snapshot de vacaciones — trazabilidad del día legal (Art. 71 CT)
    diasVacacionesPeriodo:
      resultado.diasVacacionesPeriodo > 0
        ? resultado.diasVacacionesPeriodo
        : undefined,
    montoVacaciones:
      resultado.montoVacaciones > 0 ? resultado.montoVacaciones : undefined,
    diasLicencia: params.ausencias?.diasLicencia || undefined,
    diasPermisoSinGoce: params.ausencias?.diasSinGoce || undefined,
    diasPermisoPagado: params.ausencias?.diasPermisoPagado || undefined,
  };
}

// ─── Componentes Pequeños ──────────────────────────────────────────────────
function KpiCard({
  label,
  value,
  icon: Icon,
  color,
  delay,
}: {
  label: string;
  value: string;
  icon: React.ElementType;
  color: string;
  delay: number;
}) {
  return (
    <motion.div data-kpi
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.3, delay }}
      className="bg-[var(--bg-surface)] p-6 rounded-2xl border border-[var(--border-subtle)] shadow-sm relative overflow-hidden group"
    >
      <div
        className="absolute inset-0 opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none"
        style={{
          backgroundImage: `linear-gradient(to right, color-mix(in srgb, ${color} 6%, transparent), transparent)`,
        }}
      />
      <div className="flex items-center gap-6 relative z-10">
        <div
          className="w-12 h-12 shrink-0 rounded-xl flex items-center justify-center border shadow-inner"
          style={{
            backgroundColor: `color-mix(in srgb, ${color} 9%, transparent)`,
            color: color,
            borderColor: `color-mix(in srgb, ${color} 19%, transparent)`,
          }}
        >
          <Icon size={24} strokeWidth={2} />
        </div>
        <div className="min-w-0">
          <p className="text-caption font-bold uppercase tracking-wider text-[var(--text-secondary)]">
            {label}
          </p>
          <div className="flex items-end gap-2 mt-2 min-w-0">
            <p
              title={value}
              className="text-titulo @7xl:text-titulo font-black font-sora tracking-tight text-[var(--text-primary)] tabular-nums truncate"
            >
              {value}
            </p>
          </div>
        </div>
      </div>
    </motion.div>
  );
}

function EstadoBadge({ estado }: { estado: EstadoLiquidacion }) {
  const map = {
    borrador: {
      bg: "var(--bg-elevated)",
      color: "var(--text-muted)",
      border: "1px solid var(--border-subtle)",
    },
    emitida: {
      bg: "color-mix(in srgb, var(--primary) 10%, transparent)",
      color: "var(--primary)",
      border: "1px solid color-mix(in srgb, var(--primary) 30%, transparent)",
    },
    pagada: {
      bg: "color-mix(in srgb, var(--status-success) 10%, transparent)",
      color: "var(--status-success)",
      border:
        "1px solid color-mix(in srgb, var(--status-success) 30%, transparent)",
    },
  };
  const s = map[estado];
  return (
    <span
      style={{
        padding: "4.0px 8px",
        background: s.bg,
        color: s.color,
        border: s.border,
        borderRadius: 6,
        fontSize: "var(--tipo-caption)",
        fontWeight: 700,
        textTransform: "uppercase",
        letterSpacing: "0.05em",
      }}
    >
      {ESTADO_LABELS[estado]}
    </span>
  );
}

/**
 * Estado real de ENTREGA del documento al trabajador, que es distinto del
 * estado contable de la liquidación.
 *
 * Se separa a propósito: una liquidación puede estar "pagada" en el sistema y
 * aun así no haberse entregado nunca. Mezclar ambas cosas en un solo badge es
 * lo que permite que un mes entero quede sin avisar sin que nadie lo note.
 */
function EntregaBadge({ liq }: { liq: LiquidacionSueldo }) {
  const base =
    "inline-flex items-center gap-2 px-2 py-1 rounded-md text-caption font-bold";

  if (liq.firmadaEn) {
    return (
      <span
        className={`${base} bg-[color-mix(in_srgb,var(--status-success)_10%,transparent)] text-[var(--status-success)] border border-[color-mix(in_srgb,var(--status-success)_20%,transparent)]`}
      >
        <CheckCircle size={12} /> Recibida conforme
      </span>
    );
  }
  if (liq.notificadaEn) {
    return (
      <span
        className={`${base} bg-[color-mix(in_srgb,var(--status-info)_10%,transparent)] text-[var(--status-info)] border border-[color-mix(in_srgb,var(--status-info)_20%,transparent)]`}
      >
        <Send size={12} /> Enviada
      </span>
    );
  }
  // Último intento fallido: se dice POR QUÉ, en vez de «Emitida sin avisar».
  if (liq.envioCorreo?.estado === "sin_correo") {
    return (
      <span
        title={liq.envioCorreo.motivo}
        className={`${base} bg-[color-mix(in_srgb,var(--status-warning)_10%,transparent)] text-[var(--status-warning)] border border-[color-mix(in_srgb,var(--status-warning)_20%,transparent)]`}
      >
        <AlertTriangle size={12} /> Sin correo registrado
      </span>
    );
  }
  if (liq.envioCorreo?.estado === "error") {
    return (
      <span
        title={liq.envioCorreo.motivo}
        className={`${base} bg-[color-mix(in_srgb,var(--status-error)_10%,transparent)] text-[var(--status-error)] border border-[color-mix(in_srgb,var(--status-error)_20%,transparent)]`}
      >
        <AlertTriangle size={12} /> Error al enviar
      </span>
    );
  }
  if (liq.pdfStoragePath) {
    return (
      <span
        className={`${base} bg-[color-mix(in_srgb,var(--status-warning)_10%,transparent)] text-[var(--status-warning)] border border-[color-mix(in_srgb,var(--status-warning)_20%,transparent)]`}
      >
        <AlertTriangle size={12} /> Emitida sin avisar
      </span>
    );
  }
  return (
    <span
      className={`${base} bg-[var(--bg-elevated)] text-[var(--text-muted)] border border-[var(--border-subtle)]`}
    >
      <X size={12} /> Sin emitir
    </span>
  );
}

// ─── Modal de Pre-Cierre ──────────────────────────────────────────────────
interface PreCierreModalProps {
  isOpen: boolean;
  onClose: () => void;
  /** Dotación activa del período. */
  trabajadores: TrabajadorOption[];
  /** Activos sin liquidación todavía en el período (los que generará el cierre). */
  pendientes: TrabajadorOption[];
  /** Activos sin correo real: no recibirán su liquidación por correo. */
  sinCorreo: TrabajadorOption[];
  onCerrarNomina: () => void;
  saving: boolean;
  /** Ver `AvisoHorasExtraSinCalcular`. */
  horasExtra: string[] | null | undefined;
}

function PreCierreModal({
  isOpen,
  onClose,
  trabajadores,
  pendientes,
  sinCorreo,
  onCerrarNomina,
  saving,
  horasExtra,
}: PreCierreModalProps) {
  if (!isOpen) return null;

  const faltantes = pendientes;
  // Solo bloquean los pendientes: un trabajador ya liquidado no se recalcula.
  const sinAfp = pendientes.filter((t) => !getTasaAFP(t.afp));

  return (
    <B2BModal
      abierto
      onCerrar={onClose}
      titulo="Pre-cierre de Nómina Mensual"
      icono={AlertTriangle}
      tamano="sm"
      pie={
        <>
          <B2BButton type="button" variant="outline" onClick={onClose}>
            Cancelar
          </B2BButton>
          <B2BButton
            type="button"
            onClick={onCerrarNomina}
            disabled={sinAfp.length > 0 || faltantes.length === 0}
            cargando={saving}
          >
            {saving
              ? "Generando..."
              : `Generar ${faltantes.length} borrador(es)`}
          </B2BButton>
        </>
      }
    >
      <div className="space-y-6">
      <p className="text-cuerpo text-[var(--text-secondary)]">
        El sistema generará en modo <strong>Borrador</strong> la liquidación
        del mes (días de contrato, licencias, horas extra aprobadas en
        Asistencia, asignación familiar de la ficha y tratos validados; sin
        bonos) de los trabajadores activos que aún no tienen una en el
        período. Las liquidaciones ya existentes no se tocan. Para ajustar un
        borrador (bonos, descuentos), vuelve a guardarlo con «Nueva
        Liquidación» antes de emitirlo.
      </p>

      {faltantes.length > 0 && <AvisoHorasExtraSinCalcular nombres={horasExtra} />}

      <div className="space-y-4">
        <div className="flex items-center justify-between p-4 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-elevated)]">
          <span className="text-cuerpo font-medium text-[var(--text-primary)]">
            Total trabajadores activos
          </span>
          <span className="font-mono font-bold text-titulo">
            {trabajadores.length}
          </span>
        </div>

        <div
          className={`flex items-center justify-between p-4 rounded-lg border ${faltantes.length > 0 ? "border-[color-mix(in_srgb,var(--status-warning)_30%,transparent)] bg-[color-mix(in_srgb,var(--status-warning)_10%,transparent)]" : "border-[color-mix(in_srgb,var(--status-success)_30%,transparent)] bg-[color-mix(in_srgb,var(--status-success)_10%,transparent)]"}`}
        >
          <div className="flex items-center gap-2">
            {faltantes.length > 0 ? (
              <AlertTriangle
                size={16}
                className="text-[var(--status-warning)]"
              />
            ) : (
              <CheckCircle
                size={16}
                className="text-[var(--status-success)]"
              />
            )}
            <span
              className={`text-cuerpo font-medium ${faltantes.length > 0 ? "text-[var(--status-warning)]" : "text-[var(--status-success)]"}`}
            >
              Trabajadores sin liquidar este mes
            </span>
          </div>
          <span className="font-mono font-bold">{faltantes.length}</span>
        </div>

        {sinCorreo.length > 0 && (
          <div className="p-4 rounded-lg border border-[color-mix(in_srgb,var(--status-warning)_30%,transparent)] bg-[color-mix(in_srgb,var(--status-warning)_10%,transparent)] flex flex-col gap-2">
            <div className="flex items-center gap-2">
              <AlertTriangle
                size={16}
                className="text-[var(--status-warning)]"
              />
              <span className="text-cuerpo font-medium text-[var(--status-warning)]">
                {sinCorreo.length} trabajador(es) sin correo registrado
              </span>
            </div>
            <p className="text-caption text-[var(--text-secondary)] pl-6">
              No recibirán su liquidación por correo (entrarán a verla en el
              portal con su RUT):{" "}
              {sinCorreo
                .slice(0, 5)
                .map((t) => t.nombre)
                .join(", ")}
              {sinCorreo.length > 5 ? "…" : ""}. Agrega su correo en la
              ficha si quieres que les llegue.
            </p>
          </div>
        )}

        {sinAfp.length > 0 && (
          <div className="p-4 rounded-lg border border-[color-mix(in_srgb,var(--status-error)_30%,transparent)] bg-[color-mix(in_srgb,var(--status-error)_10%,transparent)] flex flex-col gap-2">
            <div className="flex items-center gap-2">
              <X size={16} className="text-[var(--status-error)]" />
              <span className="text-cuerpo font-medium text-[var(--status-error)]">
                Errores Críticos
              </span>
            </div>
            <p className="text-caption text-[var(--status-error)] pl-6">
              Hay {sinAfp.length} trabajador(es) con AFP sin definir o no
              reconocida:{" "}
              {sinAfp
                .slice(0, 5)
                .map((t) => t.nombre)
                .join(", ")}
              {sinAfp.length > 5 ? "…" : ""}. Corrige sus fichas antes de
              continuar.
            </p>
          </div>
        )}
      </div>
      </div>
    </B2BModal>
  );
}

// ─── Inner (usa useSearchParams) ──────────────────────────────────────────────
function LiquidacionesInner() {
  const { user, sesion } = useAuth();
  const searchParams = useSearchParams();
  const router = useRouter();
  const { requirePro } = useProGate();

  const [items, setItems] = useState<LiquidacionSueldo[]>([]);
  const [trabajadores, setTrabajadores] = useState<TrabajadorOption[]>([]);
  /** Mutualidad (DS 67) y CCAF de la empresa, leídas del perfil de empresa. */
  const [empleador, setEmpleador] = useState<ParametrosEmpleador>(() =>
    parametrosEmpleadorDesdePerfil(null),
  );
  const [loading, setLoading] = useState(true);
  /** true si la UF/UTM del período vinieron del respaldo local y no del cron. */
  const [indicadoresEnRespaldo, setIndicadoresEnRespaldo] = useState(false);
  const [indicadorDesactualizadoDesde, setIndicadorDesactualizadoDesde] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [showModal, setShowModal] = useState(false);
  const [showPreCierre, setShowPreCierre] = useState(false);
  const [showImportCSV, setShowImportCSV] = useState(false);
  // YYYY-MM en hora local: `toISOString()` da el mes SIGUIENTE desde las ~20:00
  // del último día del mes en Chile — justo cuando se cierra la nómina.
  const [filtroPeriodo, setFiltroPeriodo] = useState(() =>
    fechaISOLocal().slice(0, 7),
  );
  const [cargandoPeriodo, setCargandoPeriodo] = useState(false);
  const [filtroEstado, setFiltroEstado] = useState<EstadoLiquidacion | "todas">(
    "todas",
  );
  const [search, setSearch] = useState("");
  const [exporting, setExporting] = useState<string | null>(null);
  const [periodoCerrado, setPeriodoCerrado] = useState(false);

  useEffect(() => {
    let cancel = false;
    if (sesion?.organizationId && filtroPeriodo) {
      hrRepo
        .isPeriodoCerrado(sesion.organizationId, filtroPeriodo)
        .then((isClosed) => {
          if (!cancel) setPeriodoCerrado(isClosed);
        })
        .catch((err) => {
          console.error(
            "[Liquidaciones] No se pudo leer el cierre del período:",
            err,
          );
          if (!cancel) {
            // Sin saberlo, es más seguro bloquear que dejar editar un mes cerrado.
            setPeriodoCerrado(true);
            toast.error(
              "No se pudo verificar si el período está cerrado; se bloquearon las acciones. Recarga la página.",
            );
          }
        });
    }
    return () => {
      cancel = true;
    };
  }, [sesion?.organizationId, filtroPeriodo]);

  const handleToggleCierrePeriodo = async () => {
    if (!sesion?.organizationId || !user) return;
    try {
      const nuevoCerrado = !periodoCerrado;
      await hrRepo.toggleCierrePeriodo(filtroPeriodo, nuevoCerrado, user);
      setPeriodoCerrado(nuevoCerrado);
      toast.success(
        nuevoCerrado
          ? "Período cerrado exitosamente"
          : "Período reabierto exitosamente",
      );
    } catch (err: unknown) {
      toast.error(mensajeErrorUsuario(err, "No se pudo cambiar el estado del período."));
    }
  };

  const [emitiendo, setEmitiendo] = useState<string | null>(null);
  const [enviandoLote, setEnviandoLote] = useState(false);
  const [pagando, setPagando] = useState<string | null>(null);
  const fetchDataRef = useRef<() => Promise<void>>(async () => {});

  /**
   * Token de sesión para las rutas API de nómina. Se pide fresco en cada
   * llamada (`getIdToken()` usa la caché de Firebase y sólo renueva si está por
   * expirar): guardarlo en estado dejaría a la pantalla trabajando con un token
   * vencido tras una hora abierta, que es lo normal en un cierre de mes.
   */
  const obtenerToken = useCallback(async (): Promise<string | null> => {
    if (!user) return null;
    try {
      return await user.getIdToken();
    } catch {
      return null;
    }
  }, [user]);

  /** Abre el PDF OFICIAL archivado — el mismo que recibió el trabajador. */
  const handleExport = useCallback(
    async (liq: LiquidacionSueldo) => {
      setExporting(liq.id);
      try {
        const token = await obtenerToken();
        if (!token) throw new Error("Tu sesión expiró. Vuelve a entrar.");

        const res = await fetch(`/api/rrhh/liquidaciones/${liq.id}/pdf`, {
          headers: { Authorization: `Bearer ${token}` },
        });
        if (!res.ok) {
          const cuerpo = await res.json().catch(() => ({}));
          throw new Error(cuerpo?.error ?? "No se pudo abrir el documento.");
        }

        const blob = await res.blob();
        // Se ve primero; «Descargar» está en la vista previa.
        abrirDocumento({
          blob: blob.type ? blob : new Blob([blob], { type: "application/pdf" }),
          nombreArchivo: `Liquidacion_${liq.periodo}_${liq.trabajadorRut}.pdf`,
          titulo: `Liquidación ${liq.periodo} · ${liq.trabajadorNombre || liq.trabajadorRut}`,
        });
      } catch (error) {
        toast.error(
          error instanceof Error
            ? error.message
            : "No se pudo abrir el documento.",
        );
      } finally {
        setExporting(null);
      }
    },
    [obtenerToken],
  );

  /**
   * Emite el documento oficial y se lo envía al trabajador.
   *
   * El mensaje de resultado distingue tres desenlaces distintos en vez de un
   * "listo" genérico: emitida y enviada, emitida pero sin correo, o fallo. Un
   * éxito genérico dejaría a RRHH creyendo que se avisó a alguien que nunca
   * recibió nada — el defecto que ya se documentó en `/api/rrhh/notificar`.
   */
  const handleEmitir = useCallback(
    async (liq: LiquidacionSueldo) => {
      setEmitiendo(liq.id);
      const toastId = toast.loading(
        `Emitiendo liquidación de ${liq.trabajadorNombre}…`,
      );
      try {
        const token = await obtenerToken();
        if (!token) throw new Error("Tu sesión expiró. Vuelve a entrar.");

        const res = await fetch(`/api/rrhh/liquidaciones/${liq.id}/emitir`, {
          method: "POST",
          headers: {
            Authorization: `Bearer ${token}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({ notificar: true }),
        });
        const cuerpo = await res.json().catch(() => ({}));
        if (!res.ok)
          throw new Error(cuerpo?.error ?? "No se pudo emitir la liquidación.");

        const correo = cuerpo?.correo as
          | {
              intentado: boolean;
              enviado: boolean;
              destinatario?: string;
              error?: string;
            }
          | undefined;

        if (correo?.enviado) {
          toast.success(`Emitida y enviada a ${correo.destinatario}`, {
            id: toastId,
          });
        } else if (correo?.intentado) {
          toast.warning(
            `Liquidación emitida, pero NO se pudo avisar al trabajador: ${correo.error ?? "error de envío"}`,
            { id: toastId, duration: 8000 },
          );
        } else {
          toast.success("Liquidación emitida.", { id: toastId });
        }

        void fetchDataRef.current();
      } catch (error) {
        toast.error(
          error instanceof Error
            ? error.message
            : "No se pudo emitir la liquidación.",
          {
            id: toastId,
          },
        );
      } finally {
        setEmitiendo(null);
      }
    },
    // `fetchData` se lee por ref: el callback se crea antes de que `fetchData`
    // exista y, capturado por cierre, refrescaba con la sesión de un render
    // anterior (a veces sin organización) y la tabla seguía mostrando "borrador".
    [obtenerToken],
  );

  /**
   * Emite y envía por correo TODAS las liquidaciones del periodo, de a tramos
   * (el servidor procesa hasta 20 por llamada, con pausa entre correos). Lo ya
   * avisado y lo firmado se omite, así que repetirlo tras un corte no duplica.
   */
  const handleEnviarTodas = useCallback(
    async (periodo: string) => {
      setEnviandoLote(true);
      const toastId = toast.loading("Enviando liquidaciones…");
      const total = { enviada: 0, sin_correo: 0, error: 0, omitidas: 0 };
      try {
        const token = await obtenerToken();
        if (!token) throw new Error("Tu sesión expiró. Vuelve a entrar.");
        let desde: string | undefined;
        // Tope de seguridad: 100 tramos × 20 = 2.000 liquidaciones.
        for (let vuelta = 0; vuelta < 100; vuelta++) {
          const res = await fetch("/api/rrhh/liquidaciones/emitir-lote", {
            method: "POST",
            headers: {
              Authorization: `Bearer ${token}`,
              "Content-Type": "application/json",
            },
            body: JSON.stringify({ periodo, desde }),
          });
          const cuerpo = await res.json().catch(() => ({}));
          if (!res.ok)
            throw new Error(cuerpo?.error ?? "No se pudo enviar el lote.");
          for (const f of cuerpo.resultados ?? []) {
            if (f.estado === "enviada") total.enviada++;
            else if (f.estado === "sin_correo") total.sin_correo++;
            else if (f.estado === "error") total.error++;
            else total.omitidas++;
          }
          toast.loading(
            `Enviando liquidaciones… ${total.enviada} enviadas`,
            { id: toastId },
          );
          if (!cuerpo.siguiente) break;
          desde = cuerpo.siguiente;
        }
        const partes = [`${total.enviada} enviadas`];
        if (total.sin_correo) partes.push(`${total.sin_correo} sin correo registrado`);
        if (total.error) partes.push(`${total.error} con error`);
        if (total.omitidas) partes.push(`${total.omitidas} ya enviadas o firmadas`);
        const mensaje = partes.join(" · ");
        if (total.sin_correo || total.error) {
          toast.warning(mensaje, { id: toastId, duration: 10000 });
        } else {
          toast.success(mensaje, { id: toastId });
        }
        void fetchDataRef.current();
      } catch (error) {
        toast.error(
          error instanceof Error
            ? error.message
            : "No se pudo enviar el lote.",
          { id: toastId },
        );
        void fetchDataRef.current();
      } finally {
        setEnviandoLote(false);
      }
    },
    [obtenerToken],
  );

  /** Marca una liquidación emitida como pagada (el servidor valida la transición). */
  const handlePagar = useCallback(
    async (liq: LiquidacionSueldo) => {
      const motivo = motivoNoPagable(liq);
      if (motivo) {
        toast.error(`No se puede marcar como pagada: ${motivo}.`);
        return;
      }
      setPagando(liq.id);
      try {
        const token = await obtenerToken();
        if (!token) throw new Error("Tu sesión expiró. Vuelve a entrar.");
        const res = await fetch(
          `/api/rrhh/liquidaciones/${encodeURIComponent(liq.id)}/pagar`,
          {
            method: "POST",
            headers: { Authorization: `Bearer ${token}` },
          },
        );
        const cuerpo = await res.json().catch(() => ({}));
        if (!res.ok)
          throw new Error(cuerpo?.error ?? "No se pudo marcar como pagada.");
        toast.success(
          `Liquidación de ${liq.trabajadorNombre} marcada como pagada.`,
        );
        void fetchDataRef.current();
      } catch (error) {
        toast.error(
          error instanceof Error
            ? error.message
            : "No se pudo marcar como pagada.",
        );
      } finally {
        setPagando(null);
      }
    },
    [obtenerToken],
  );

  const [valorUF, setValorUF] = useState<number | null>(null);
  const [utmVigente, setUtmVigente] = useState<number | null>(null);
  // Renta mínima, topes y tasas AFP del período leídos de Previred por el cron
  // (`null` = se usan los valores del código).
  const [parametrosVivos, setParametrosVivos] = useState<ParametrosLiquidacionVivos | null>(null);

  // UF/UTM del período que se está viendo/cerrando (filtroPeriodo), no de
  // "hoy" — auditoría 2026-09-16: cerrar la nómina de un mes pasado usaba la
  // UF del día del clic, no la del período que se estaba cerrando.
  useEffect(() => {
    let cancelado = false;
    indicadoresEconomicosService
      .getDelPeriodoOFallback(filtroPeriodo)
      .then((ind) => {
        if (cancelado) return;
        setValorUF(ind.uf || null);
        setUtmVigente(ind.utm || null);
        setIndicadoresEnRespaldo(esIndicadorDeRespaldo(ind.fuente));
        setIndicadorDesactualizadoDesde(ind.desactualizado ? ind.fechaDato : null);
      });
    return () => {
      cancelado = true;
    };
  }, [filtroPeriodo]);

  useEffect(() => {
    let cancelado = false;
    parametrosLegalesService.getParaLiquidacion(filtroPeriodo).then((p) => {
      if (!cancelado) setParametrosVivos(p);
    });
    return () => {
      cancelado = true;
    };
  }, [filtroPeriodo]);

  const emptyForm: LiquidacionFormState = {
    trabajadorId: "",
    trabajadorNombre: "",
    rut: "",
    afp: "",
    isapre: "",
    tipoContrato: "indefinido" as TipoContratoCesantia,
    periodo: filtroPeriodo,
    diasTrabajados: 30,
    diasSinCotizar: 0,
    montoRebajado: false,
    sueldoBase: 0,
    horasExtra: 0,
    itemsHaberesImponibles: [],
    itemsHaberesNoImponibles: itemsNoImponiblesPorDefecto(),
    itemsDescuentosAdicionales: [],
    tasaMutualAdicional: empleador.tasaMutualAdicional,
    afiliadaCCAF: empleador.afiliadaCCAF,
    tasaCCAF: 0,
    estado: "borrador" as EstadoLiquidacion,
    diasVacacionesPeriodo: 0,
  };
  const [form, setForm] = useState(emptyForm);

  const preselId = searchParams.get("id");

  const fetchData = useCallback(async () => {
    const isGuest = esSesionInvitada(user);
    if (isGuest || !sesion?.organizationId) {
      setLoading(false);
      return;
    }

    setCargandoPeriodo(true);
    try {
      const orgId = sesion.organizationId;
      // Se pide SOLO el período en pantalla. `listLiquidaciones` trae 500
      // documentos cualesquiera de todo el historial: con ~100 trabajadores,
      // desde el 5.º mes el período actual podía quedar fuera del tope y la
      // pantalla mostraba "Comienza emitiendo la primera liquidación".
      const [liqDocs, trabDocs, contratos, perfilEmpresa] = await Promise.all([
        filtroPeriodo
          ? hrRepo.listLiquidacionesPorPeriodo(orgId, filtroPeriodo)
          : hrRepo.listLiquidaciones(orgId),
        rrhhDocumentosApplicationService.listTrabajadores(orgId),
        // Contratos y perfil son complementarios: si fallan, se liquida igual
        // con los valores legales por defecto (7%, jornada máxima, referencial).
        rrhhDocumentosApplicationService
          .listContratos<ContratoTrabajo>(orgId)
          .catch((err) => {
            console.error(
              "[Liquidaciones] No se pudieron cargar los contratos:",
              err,
            );
            return [] as ContratoTrabajo[];
          }),
        organizacionRepository.getPerfil(orgId).catch(() => null),
      ]);
      setEmpleador(
        parametrosEmpleadorDesdePerfil(
          perfilEmpresa as Record<string, unknown> | null,
        ),
      );
      const contratosPorTrabajador = new Map<string, ContratoTrabajo[]>();
      for (const c of contratos) {
        const lista = contratosPorTrabajador.get(c.trabajadorId);
        if (lista) lista.push(c);
        else contratosPorTrabajador.set(c.trabajadorId, [c]);
      }
      const msDe = (f: unknown): number | undefined => {
        const ts = f as { toMillis?: () => number } | undefined;
        return typeof ts?.toMillis === "function" ? ts.toMillis() : undefined;
      };
      const contratoDelPeriodo = (
        trabajadorId: string,
      ): DatosContratoParaLiquidacion | undefined => {
        const lista = contratosPorTrabajador.get(trabajadorId) ?? [];
        const elegido = resolverContratoVigentePorPeriodo(
          lista.map((c) => ({
            c,
            estadoContrato: c.estadoContrato,
            fechaInicioMs: msDe(c.fechaInicio) ?? 0,
            fechaTerminoMs: msDe(c.fechaTermino),
          })),
          filtroPeriodo,
        )?.c;
        if (!elegido) return undefined;
        return {
          jornadaTipo: elegido.jornadaTipo,
          jornadaHorasSemanales: elegido.jornadaHorasSemanales,
          bonoColacion: elegido.bonoColacion,
          bonoMovilizacion: elegido.bonoMovilizacion,
        };
      };
      setItems(
        [...liqDocs].sort(
          (a, b) =>
            (b.periodo ?? "").localeCompare(a.periodo ?? "") ||
            (a.trabajadorNombre ?? "").localeCompare(b.trabajadorNombre ?? "", "es"),
        ),
      );
      const trabs = trabDocs.map((t) => ({
        id: t.id,
        nombre: `${t.nombres} ${t.apellidos}`.trim(),
        rut: t.rut,
        sueldoBase: t.sueldoBase || 0,
        afp: t.afp || "",
        isapre: t.prevision || "FONASA",
        tipoContrato: (t.tipoContrato || "indefinido") as TipoContratoCesantia,
        proyectoId: t.proyectoId,
        activo: t.estado === "activo",
        tieneCorreoReal: Boolean(correoDeTrabajador(t)),
        fechaIngresoISO: fechaIngresoISODeTimestamp(t.fechaIngreso),
        fechaTerminoISO: t.fechaTermino?.toDate
          ? fechaISOLocal(t.fechaTermino.toDate())
          : undefined,
        valorPlanSaludUF:
          typeof t.valorPlanSalud === "number" ? t.valorPlanSalud : undefined,
        contrato: contratoDelPeriodo(t.id),
        asignacionFamiliar: t.asignacionFamiliar ?? null,
      }));
      setTrabajadores(trabs);

      if (preselId) {
        const t = trabs.find((x) => x.id === preselId);
        if (t) {
          setForm((p) => ({
            ...p,
            trabajadorId: t.id,
            trabajadorNombre: t.nombre,
            rut: t.rut,
            sueldoBase: t.sueldoBase,
            afp: t.afp,
            isapre: t.isapre,
            tipoContrato: t.tipoContrato,
            proyectoId: t.proyectoId,
          }));
          setShowModal(true);
        }
        router.replace("/dashboard/rrhh/liquidaciones");
      }
    } catch (e) {
      console.error(e);
      toast.error(
        "No se pudieron cargar las liquidaciones. Revisa tu conexión y recarga la página.",
      );
    } finally {
      setLoading(false);
      setCargandoPeriodo(false);
    }
  }, [user, sesion, preselId, router, filtroPeriodo]);

  // `fetchData` se sincroniza por efecto, no en el cuerpo del render: escribir
  // un ref durante el render es un acceso a refs en render (lo marca
  // react-hooks/refs). Solo se lee desde manejadores de eventos, que corren
  // después de que React vació los efectos pendientes.
  useEffect(() => {
    fetchDataRef.current = fetchData;
  }, [fetchData]);

  useEffect(() => {
    void fetchData();
  }, [fetchData]);

  const handleSaveModal = async (
    formData: LiquidacionFormState,
    calcData: CalcLiquidacion,
    tasaAFPInfoParam: TasaAFP | null,
  ) => {
    if (!sesion?.organizationId || !formData.trabajadorId || !user) return;
    if (!tasaAFPInfoParam) {
      toast.error(
        `La AFP "${formData.afp || "sin definir"}" no es reconocida: corrige la ficha del trabajador antes de guardar.`,
      );
      return;
    }
    setSaving(true);
    try {
      const payload = construirPayloadLiquidacion({
        trabajadorId: formData.trabajadorId,
        trabajadorNombre: formData.trabajadorNombre,
        trabajadorRut: formData.rut,
        tipoContrato: formData.tipoContrato || "indefinido",
        periodo: formData.periodo,
        // Siempre borrador: emitir (PDF + hash + correo) y pagar se hacen desde
        // la tabla. Guardar directamente "emitida"/"pagada" dejaba documentos
        // sin PDF y bloqueados para siempre contra correcciones.
        estado: "borrador",
        sueldoBaseInput: formData.sueldoBase,
        resultado: calcData,
        tasaMutualAdicional: formData.tasaMutualAdicional,
        afiliadaCCAF: formData.afiliadaCCAF,
        diasTrabajados: formData.diasTrabajados,
        proyectoId: formData.proyectoId,
        institucionSalud: formData.isapre,
        ausencias: {
          diasLicencia: formData.diasLicencia ?? 0,
          diasSinGoce: formData.diasPermisoSinGoce ?? 0,
          diasPermisoPagado: formData.diasPermisoPagado ?? 0,
        },
      });
      const saved = await hrRepo.saveLiquidacion(payload, user);
      // Los tratos que entraron a esta liquidación quedan marcados para no pagarse dos veces.
      if (formData.registrosProduccionIds?.length) {
        try {
          await RegistroProduccionRepository.marcarLiquidados(
            sesion.organizationId,
            formData.registrosProduccionIds,
            saved.id,
          );
        } catch {
          toast.warning("Liquidación guardada, pero no se pudo marcar la producción como liquidada. Revísala antes de liquidar otra vez.");
        }
      }
      setItems((prev) => [saved, ...prev.filter((i) => i.id !== saved.id)]);
      setShowModal(false);
      setForm(emptyForm);
      toast.success(
        "Liquidación guardada como borrador. Emítela desde la tabla para enviarla al trabajador.",
      );
      // Si se guardó un período distinto al que se está viendo, se muestra ese.
      if (saved.periodo !== filtroPeriodo) setFiltroPeriodo(saved.periodo);

      // Publica rrhh.remuneracion.liquidada.v1 (alimenta el reporte de costo
      // por obra) DESPUÉS del guardado real y exitoso — nunca lo condiciona.
      // Ver la nota de decisión en ComplianceGate.ts sobre por qué esto es
      // informativo y no un bloqueo duro.
      const { compliance, costoLaboral } = await registrarEventoLiquidacion({
        liquidacion: saved,
        organizationId: sesion.organizationId,
        userId: user.uid,
      });
      if (compliance && !compliance.ok) {
        toast.warning(
          `Liquidación guardada, pero ${formData.trabajadorNombre} tiene compliance pendiente: ${compliance.faltantes.join(", ")}.`,
          { duration: 8000 },
        );
      }
      // El costo de obra y la cuenta por pagar de sueldos los registra el servidor:
      // si no se pudo, se avisa (antes se perdía sin decir nada).
      if (!costoLaboral.ok) {
        toast.warning(
          `Liquidación guardada, pero no se registró su costo de obra ni la cuenta por pagar: ${costoLaboral.error} Vuelve a guardar la liquidación para reintentar.`,
          { duration: 12000 },
        );
      } else if (costoLaboral.avisos.length > 0) {
        toast.warning(costoLaboral.avisos.join(" "), { duration: 12000 });
      }
    } catch (err) {
      console.error(err);
      // El repositorio ya redacta el motivo para quien liquida (período cerrado,
      // documento emitido/firmado): se muestra tal cual en vez de un genérico.
      toast.error(
        err instanceof Error && err.message
          ? err.message
          : "Error al guardar la liquidación.",
      );
    } finally {
      setSaving(false);
    }
  };

  /**
   * Trabajadores a los que corresponde liquidar en el cierre masivo del período:
   * activos, ya ingresados al período y SIN liquidación existente (una
   * liquidación ya guardada —borrador editado con horas extra, emitida,
   * firmada— no se vuelve a calcular con el caso estándar de 30 días).
   */
  const trabajadoresParaCierre = useCallback(
    (existentes: LiquidacionSueldo[]) => {
      const yaLiquidados = new Set(existentes.map((l) => l.trabajadorId));
      const ultimoDiaPeriodo = (() => {
        const [a, m] = filtroPeriodo.split("-").map(Number);
        return a && m ? fechaISOLocal(new Date(a, m, 0)) : null;
      })();
      return trabajadores.filter(
        (t) =>
          t.activo !== false &&
          !yaLiquidados.has(t.id) &&
          !(
            ultimoDiaPeriodo &&
            t.fechaIngresoISO &&
            t.fechaIngresoISO > ultimoDiaPeriodo
          ),
      );
    },
    [trabajadores, filtroPeriodo],
  );

  const [horasExtraPreCierre, setHorasExtraPreCierre] = useState<string[] | null | undefined>(undefined);
  useEffect(() => {
    const org = sesion?.organizationId;
    if (!showPreCierre || !org) return;
    let vigente = true;
    setHorasExtraPreCierre(undefined);
    trabajadoresConHorasExtra(org, filtroPeriodo, trabajadoresParaCierre(items.filter((i) => i.periodo === filtroPeriodo)))
      .then((n) => vigente && setHorasExtraPreCierre(n))
      .catch(() => vigente && setHorasExtraPreCierre(null));
    return () => {
      vigente = false;
    };
  }, [showPreCierre, filtroPeriodo, sesion?.organizationId, items, trabajadoresParaCierre]);

  const handleCerrarNomina = async () => {
    if (!sesion?.organizationId || !user) return;
    const aLiquidar = trabajadoresParaCierre(liquidacionesEnFiltro);
    if (aLiquidar.length === 0) {
      toast.info("No hay trabajadores pendientes de liquidar en este período.");
      setShowPreCierre(false);
      return;
    }
    setSaving(true);
    const toastId = toast.loading(
      `Generando borradores de nómina para ${aLiquidar.length} trabajadores...`,
    );

    // Mismo motor unificado que la emisión individual (`calcularLiquidacionCompleta`)
    // — antes, el cierre masivo tenía su PROPIA copia del cálculo que nunca
    // incluía horas extra en la gratificación (siempre calculaba sobre el
    // sueldo base solo), a diferencia del modal individual. Dos trabajadores
    // con los mismos datos podían terminar con cifras distintas según por
    // dónde se emitiera la liquidación — ya no.
    if (!valorUF) {
      toast.error(
        "No se puede cerrar nómina: no se obtuvo la UF del día. Intenta en unos minutos.",
        { id: toastId },
      );
      setSaving(false);
      return;
    }

    const uf = valorUF;
    const organizationId = sesion.organizationId;

    // Resultado POR ÍTEM, no un try/catch alrededor de todo el for: si un
    // trabajador falla (p. ej. datos incompletos), el resto de la nómina
    // debe seguir generándose. Un solo trabajador problemático no puede
    // dejar sin liquidar a los otros 141 el día del cierre de mes.
    const fallidos: { trabajador: string; motivo: string }[] = [];
    let count = 0;
    let conTratos = 0;
    let costosSinRegistrar = 0;
    let costosSinProyecto = 0;
    let conHorasExtra = 0;
    let conHorasExtraPendientes = 0;
    let conAsignacionPendiente = 0;

    // Horas extra APROBADAS en la conciliación de asistencia (mismo cálculo que
    // «Calcular desde asistencia real» del modal individual). Si no se pueden
    // leer, los borradores salen sin horas extra y se avisa a la vista.
    let horasExtraAprobadas: Map<string, HorasExtraCierreTrabajador> | null = null;
    try {
      horasExtraAprobadas = await horasExtraAprobadasPorTrabajador(organizationId, filtroPeriodo);
    } catch (errHE) {
      console.error("[Liquidaciones] No se pudieron leer las horas extra aprobadas:", errHE);
    }

    // Licencias y permisos del mes: la licencia y el permiso sin goce no los
    // remunera el empleador. Si no se pueden leer, se avisa y se sigue con los
    // días de contrato (los borradores se revisan antes de emitir).
    let ausenciasOrg: AusenciaRRHH[] = [];
    try {
      ausenciasOrg = await ausenciasApplicationService.listar(organizationId);
    } catch (errAus) {
      console.error(
        "[Liquidaciones] No se pudieron leer licencias y permisos:",
        errAus,
      );
      toast.warning(
        "No se pudieron leer las licencias y permisos del mes: revisa los días de cada borrador.",
      );
    }

    for (const t of aLiquidar) {
      try {
        const tasaInfo = conTasaVigente(getTasaAFP(t.afp), parametrosVivos);
        if (!tasaInfo) {
          fallidos.push({
            trabajador: t.nombre,
            motivo: "AFP no reconocida o sin definir",
          });
          continue;
        }

        // Días según ingreso/término dentro del mes, plan Isapre de la ficha,
        // jornada y colación/movilización del contrato vigente y mutual/CCAF
        // de la empresa — los mismos parámetros que usa el modal individual.
        const params = parametrosLiquidacionTrabajador({
          periodo: filtroPeriodo,
          trabajador: {
            prevision: t.isapre,
            valorPlanSalud: t.valorPlanSaludUF,
            fechaIngresoISO: t.fechaIngresoISO,
            fechaTerminoISO: t.fechaTerminoISO,
            asignacionFamiliar: t.asignacionFamiliar,
          },
          contrato: t.contrato,
          empleador,
          idSufijo: `-${t.id}`,
          ausencias: resumenAusenciasPeriodo(ausenciasOrg, t.id, filtroPeriodo),
        });
        if (params.diasTrabajados <= 0) {
          fallidos.push({
            trabajador: t.nombre,
            motivo:
              params.diasVigentes <= 0
                ? t.fechaTerminoISO && t.fechaTerminoISO < `${filtroPeriodo}-01`
                  ? `su contrato terminó el ${formatFechaCL(t.fechaTerminoISO)}: registra la renovación o su finiquito`
                  : "sin días de contrato vigente en el período"
                : params.ausencias.diasLicencia > 0
                  ? "licencia médica todo el mes: el subsidio lo paga la entidad de salud, no corresponde liquidación"
                  : "permiso sin goce todo el mes: no hay días que remunerar",
          });
          continue;
        }

        // Tratos del período: solo producción VALIDADA y aún no liquidada. En el
        // cierre masivo NO se calcula la semana corrida (depende de la
        // distribución real de la jornada y del régimen de pago, que se confirman
        // en la liquidación individual): el borrador lleva los tratos y se avisa.
        let itemsTrato: ItemLiquidacion[] = [];
        let idsTrato: string[] = [];
        try {
          const registrosTrato = await RegistroProduccionRepository.listarPorTrabajadorPeriodo(
            organizationId,
            t.id,
            filtroPeriodo,
          );
          const propia = `${t.id}_${filtroPeriodo}`;
          const variables = prepararVariablesLiquidacion({
            trabajadorId: t.id,
            periodo: filtroPeriodo,
            regimen: t.sueldoBase > 0 ? "mensual_con_variable" : "solo_dia",
            diasLaborablesSemana: 6,
            festivos: [],
            calendarioConfirmado: false,
            registros: registrosTrato.map((r) =>
              aRegistroVariable(r.liquidacionId === propia ? { ...r, liquidacionId: undefined } : r),
            ),
          });
          itemsTrato = variables.items.filter((i) => i.origen === "trato");
          idsTrato = variables.registrosIncluidos;
        } catch (errTrato) {
          console.error(`[Liquidaciones] No se pudieron leer los tratos de ${t.nombre}:`, errTrato);
          fallidos.push({
            trabajador: t.nombre,
            motivo: "no se pudo leer la producción (tratos); genera su liquidación individual",
          });
          continue;
        }

        const horasExtraTrabajador = horasExtraAprobadas?.get(t.id);
        const horasExtras = horasExtraTrabajador?.aprobadas ?? 0;
        if (params.asignacionFamiliar.item && params.asignacionFamiliar.estado === "pendiente_decreto") {
          conAsignacionPendiente++;
        }

        const resultado = calcularLiquidacionCompleta({
          sueldoBase: t.sueldoBase,
          diasTrabajados: params.diasTrabajados,
          horasExtras,
          itemsHaberesImponibles: itemsTrato,
          itemsHaberesNoImponibles: params.itemsHaberesNoImponiblesContrato,
          tasaAFP: tasaInfo,
          tipoContrato: t.tipoContrato,
          valorUF: uf,
          utmVigente: utmVigente ?? undefined,
          planIsapreUF: params.planIsapreUF,
          jornadaSemanalHoras: params.jornadaSemanalHoras,
          immMensual: parametrosVivos?.immMensual ?? params.immMensual,
          topeImponibleUF: parametrosVivos?.topeImponibleUF,
          topeCesantiaUF: parametrosVivos?.topeCesantiaUF,
          periodo: params.periodo,
          // Regla de cesantía de 11 años (Ley 19.728 art. 9): antigüedad desde el ingreso.
          fechaIngresoISO: params.fechaIngresoISO,
          tasaMutualAdicional: params.tasaMutualAdicional,
          afiliadaCCAF: params.afiliadaCCAF,
        });

        const payload = construirPayloadLiquidacion({
          trabajadorId: t.id,
          trabajadorNombre: t.nombre,
          trabajadorRut: t.rut,
          tipoContrato: t.tipoContrato,
          periodo: filtroPeriodo,
          estado: "borrador",
          sueldoBaseInput: t.sueldoBase,
          resultado,
          tasaMutualAdicional: params.tasaMutualAdicional,
          afiliadaCCAF: params.afiliadaCCAF,
          // Parte de los días de contrato vigente menos licencias y permisos
          // sin goce, con las horas extra aprobadas en la conciliación, y queda
          // en borrador para que RRHH ajuste antes de emitir.
          diasTrabajados: params.diasTrabajados,
          proyectoId: t.proyectoId,
          institucionSalud: t.isapre,
          ausencias: params.ausencias,
        });

        const saved = await hrRepo.saveLiquidacion(payload, user);
        count++;
        if (horasExtras > 0) conHorasExtra++;
        if ((horasExtraTrabajador?.pendientes ?? 0) > 0) conHorasExtraPendientes++;
        if (idsTrato.length > 0) {
          conTratos++;
          try {
            await RegistroProduccionRepository.marcarLiquidados(organizationId, idsTrato, saved.id);
          } catch {
            fallidos.push({
              trabajador: t.nombre,
              motivo: "borrador creado, pero no se pudo marcar su producción como liquidada: revísala",
            });
          }
        }

        // Best-effort: el evento no debe abortar el cierre de nómina si falla.
        try {
          const { costoLaboral } = await registrarEventoLiquidacion({
            liquidacion: saved,
            organizationId,
            userId: user.uid,
          });
          if (!costoLaboral.ok) costosSinRegistrar++;
          else if (costoLaboral.destinos.some((d) => d.sinProyecto)) costosSinProyecto++;
        } catch (eventoErr) {
          console.error(
            `[Liquidaciones] No se pudo publicar el evento de liquidación de ${t.nombre}:`,
            eventoErr,
          );
        }
      } catch (err) {
        console.error(
          `[Liquidaciones] Falló la liquidación de ${t.nombre}:`,
          err,
        );
        fallidos.push({
          trabajador: t.nombre,
          motivo: mensajeErrorUsuario(err, "Error desconocido"),
        });
      }
    }

    if (costosSinRegistrar > 0) {
      toast.warning(
        `${costosSinRegistrar} liquidación(es) quedaron guardadas, pero NO se registró su costo de obra ni la cuenta por pagar. Vuelve a guardarlas para reintentar.`,
        { duration: 15000 },
      );
    }
    if (costosSinProyecto > 0) {
      toast.warning(
        `${costosSinProyecto} trabajador(es) no tienen proyecto asignado: su costo quedó en «Sin proyecto». Asígnales un proyecto y vuelve a guardar sus liquidaciones.`,
        { duration: 15000 },
      );
    }
    if (conTratos > 0) {
      toast.info(
        `${conTratos} borrador(es) incluyen tratos. La semana corrida (Art. 45 CT) NO se calculó en el cierre masivo: ábrelos para confirmarla.`,
        { duration: 12000 },
      );
    }
    if (count > 0 && horasExtraAprobadas === null) {
      toast.warning(
        "No se pudieron leer las horas extra aprobadas en Asistencia: los borradores salieron SIN horas extra. Ábrelos y usa «Calcular desde asistencia real» antes de emitir.",
        { duration: 15000 },
      );
    } else if (conHorasExtra > 0) {
      toast.info(
        `${conHorasExtra} borrador(es) incluyen las horas extra aprobadas en Asistencia.`,
        { duration: 10000 },
      );
    }
    if (conHorasExtraPendientes > 0) {
      toast.warning(
        `${conHorasExtraPendientes} trabajador(es) tienen horas extra marcadas SIN aprobar: no entraron al borrador. Apruébalas en Asistencia y vuelve a guardar su liquidación antes de emitir.`,
        { duration: 15000 },
      );
    }
    if (conAsignacionPendiente > 0) {
      toast.warning(
        `${conAsignacionPendiente} borrador(es) pagan asignación familiar con la tabla anterior: el decreto del reajuste de ${filtroPeriodo.slice(0, 4)} aún no está cargado. Revisa el monto antes de emitir.`,
        { duration: 15000 },
      );
    }
    if (fallidos.length === 0) {
      toast.success(
        `${count} borradores de liquidación generados. Revísalos y emítelos desde la tabla.`,
        {
          id: toastId,
        },
      );
    } else if (count > 0) {
      toast.warning(
        `${count} borradores generados, ${fallidos.length} fallaron: ${fallidos.map((f) => `${f.trabajador} (${f.motivo})`).join("; ")}.`,
        { id: toastId, duration: 12000 },
      );
    } else {
      toast.error(
        `No se generó ninguna liquidación. Fallaron los ${fallidos.length} trabajadores: ${fallidos
          .slice(0, 3)
          .map((f) => `${f.trabajador} (${f.motivo})`)
          .join("; ")}${fallidos.length > 3 ? "…" : ""}.`,
        { id: toastId, duration: 12000 },
      );
    }
    setShowPreCierre(false);
    void fetchData();
    setSaving(false);
  };

  const handleImportarCSV = async (filas: DatoVariableCSV[]) => {
    if (!sesion?.organizationId || !user) return;
    setSaving(true);
    const toastId = toast.loading(
      `Calculando liquidaciones masivas desde CSV para ${filas.length} trabajadores...`,
    );

    if (!valorUF) {
      toast.error("No se puede importar: no se obtuvo la UF del día.", {
        id: toastId,
      });
      setSaving(false);
      return;
    }

    const uf = valorUF;
    const organizationId = sesion.organizationId;
    const fallidos: { trabajador: string; motivo: string }[] = [];
    let count = 0;
    let costosSinRegistrar = 0;
    let costosSinProyecto = 0;
    let conAsignacionPendiente = 0;

    for (const fila of filas) {
      const t = fila.trabajador;
      try {
        const tasaInfo = conTasaVigente(getTasaAFP(t.afp), parametrosVivos);
        if (!tasaInfo) {
          fallidos.push({
            trabajador: t.nombre,
            motivo: "AFP no reconocida o sin definir",
          });
          continue;
        }

        const params = parametrosLiquidacionTrabajador({
          periodo: filtroPeriodo,
          trabajador: {
            prevision: t.isapre,
            valorPlanSalud: t.valorPlanSaludUF,
            fechaIngresoISO: t.fechaIngresoISO,
            fechaTerminoISO: t.fechaTerminoISO,
          },
          contrato: t.contrato,
          empleador,
        });
        // Asignación familiar con el tramo y las cargas de la ficha, por los
        // días que trae el archivo (mismo criterio que el cierre masivo).
        const asignacionFamiliarCSV = asignacionFamiliarParaLiquidacion({
          periodo: filtroPeriodo,
          ficha: t.asignacionFamiliar,
          diasRemunerados: fila.diasTrabajados,
          idSufijo: `-${t.id}`,
        });
        if (asignacionFamiliarCSV.item && asignacionFamiliarCSV.estado === "pendiente_decreto") {
          conAsignacionPendiente++;
        }

        const itemsHaberesImponibles: import("@/lib/domain/hr/itemsLiquidacion").ItemLiquidacion[] =
          fila.bonoImponible > 0
            ? [
                {
                  id: `bono-imp-${t.id}`,
                  tipo: "haber_imponible" as const,
                  concepto: "Bono Imponible",
                  monto: fila.bonoImponible,
                },
              ]
            : [];

        const itemsHaberesNoImponibles: import("@/lib/domain/hr/itemsLiquidacion").ItemLiquidacion[] =
          [];
        if (fila.colacion > 0)
          itemsHaberesNoImponibles.push({
            id: `col-${t.id}`,
            tipo: "haber_no_imponible" as const,
            concepto: "Asignación de Colación",
            monto: fila.colacion,
          });
        if (fila.movilizacion > 0)
          itemsHaberesNoImponibles.push({
            id: `mov-${t.id}`,
            tipo: "haber_no_imponible" as const,
            concepto: "Asignación de Movilización",
            monto: fila.movilizacion,
          });
        if (fila.viaticos > 0)
          itemsHaberesNoImponibles.push({
            id: `via-${t.id}`,
            tipo: "haber_no_imponible" as const,
            concepto: "Viáticos",
            monto: fila.viaticos,
          });
        if (asignacionFamiliarCSV.item) itemsHaberesNoImponibles.push(asignacionFamiliarCSV.item);

        const itemsDescuentosAdicionales: import("@/lib/domain/hr/itemsLiquidacion").ItemLiquidacion[] =
          fila.otrosDescuentos > 0
            ? [
                {
                  id: `desc-${t.id}`,
                  tipo: "descuento" as const,
                  concepto: "Otros Descuentos",
                  monto: fila.otrosDescuentos,
                },
              ]
            : [];

        const resultado = calcularLiquidacionCompleta({
          sueldoBase: t.sueldoBase,
          diasTrabajados: fila.diasTrabajados,
          horasExtras: fila.horasExtras,
          itemsHaberesImponibles,
          itemsHaberesNoImponibles,
          itemsDescuentosAdicionales,
          tasaAFP: tasaInfo,
          tipoContrato: t.tipoContrato,
          valorUF: uf,
          utmVigente: utmVigente ?? undefined,
          // Los días, horas y montos los trae el archivo; plan Isapre,
          // jornada y mutual/CCAF salen de la ficha, el contrato y la empresa.
          planIsapreUF: params.planIsapreUF,
          jornadaSemanalHoras: params.jornadaSemanalHoras,
          immMensual: parametrosVivos?.immMensual ?? params.immMensual,
          topeImponibleUF: parametrosVivos?.topeImponibleUF,
          topeCesantiaUF: parametrosVivos?.topeCesantiaUF,
          periodo: params.periodo,
          // Regla de cesantía de 11 años (Ley 19.728 art. 9): antigüedad desde el ingreso.
          fechaIngresoISO: params.fechaIngresoISO,
          tasaMutualAdicional: params.tasaMutualAdicional,
          afiliadaCCAF: params.afiliadaCCAF,
        });

        const payload = construirPayloadLiquidacion({
          trabajadorId: t.id,
          trabajadorNombre: t.nombre,
          trabajadorRut: t.rut,
          tipoContrato: t.tipoContrato,
          periodo: filtroPeriodo,
          estado: "borrador",
          sueldoBaseInput: t.sueldoBase,
          resultado,
          tasaMutualAdicional: params.tasaMutualAdicional,
          afiliadaCCAF: params.afiliadaCCAF,
          diasTrabajados: fila.diasTrabajados,
          proyectoId: t.proyectoId,
          institucionSalud: t.isapre,
        });

        const saved = await hrRepo.saveLiquidacion(payload, user);
        count++;

        try {
          const { costoLaboral } = await registrarEventoLiquidacion({
            liquidacion: saved,
            organizationId,
            userId: user.uid,
          });
          if (!costoLaboral.ok) costosSinRegistrar++;
          else if (costoLaboral.destinos.some((d) => d.sinProyecto)) costosSinProyecto++;
        } catch (eventoErr) {
          console.error(
            `[Liquidaciones] Fallo evento para ${t.nombre}:`,
            eventoErr,
          );
        }
      } catch (err) {
        console.error(`[Liquidaciones] Fallo CSV para ${t.nombre}:`, err);
        fallidos.push({
          trabajador: t.nombre,
          motivo: mensajeErrorUsuario(err, "Error desconocido"),
        });
      }
    }

    if (costosSinRegistrar > 0) {
      toast.warning(
        `${costosSinRegistrar} liquidación(es) quedaron guardadas, pero NO se registró su costo de obra ni la cuenta por pagar. Vuelve a guardarlas para reintentar.`,
        { duration: 15000 },
      );
    }
    if (conAsignacionPendiente > 0) {
      toast.warning(
        `${conAsignacionPendiente} borrador(es) pagan asignación familiar con la tabla anterior: el decreto del reajuste de ${filtroPeriodo.slice(0, 4)} aún no está cargado. Revisa el monto antes de emitir.`,
        { duration: 15000 },
      );
    }
    if (costosSinProyecto > 0) {
      toast.warning(
        `${costosSinProyecto} trabajador(es) no tienen proyecto asignado: su costo quedó en «Sin proyecto». Asígnales un proyecto y vuelve a guardar sus liquidaciones.`,
        { duration: 15000 },
      );
    }
    if (fallidos.length === 0) {
      toast.success(
        `Importación completada. ${count} liquidaciones generadas.`,
        { id: toastId },
      );
    } else if (count > 0) {
      toast.warning(
        `Importación parcial: ${count} generadas, ${fallidos.length} fallaron.`,
        { id: toastId, duration: 10000 },
      );
    } else {
      toast.error(
        `Falló importación: 0 generadas, ${fallidos.length} errores.`,
        { id: toastId },
      );
    }

    setShowImportCSV(false);
    void fetchData();
    setSaving(false);
  };

  const filtered = items.filter((it) => {
    const matchSearch =
      contieneTexto(it.trabajadorNombre, search.toLowerCase()) ||
      contieneTexto(it.trabajadorRut, search);
    const matchPeriod = filtroPeriodo ? it.periodo === filtroPeriodo : true;
    const matchState =
      filtroEstado === "todas" ? true : it.estado === filtroEstado;
    return matchSearch && matchPeriod && matchState;
  });

  const liquidacionesEnFiltro = items.filter(
    (it) => it.periodo === filtroPeriodo,
  );

  const totalNomina = liquidacionesEnFiltro
    .filter((i) => i.estado !== "borrador")
    .reduce((s, i) => s + i.alcanceLiquido, 0);
  const pendientes = liquidacionesEnFiltro.filter(
    (i) => i.estado === "emitida",
  ).length;
  const pagadas = liquidacionesEnFiltro.filter(
    (i) => i.estado === "pagada",
  ).length;

  if (loading)
    return (
      <div className="flex py-24 items-center justify-center text-cuerpo text-[var(--text-muted)]">
        Cargando módulo de liquidaciones...
      </div>
    );

  return (
    <div className="p-4 @md:p-6 @3xl:p-8 max-w-7xl mx-auto space-y-8">
      <EncabezadoPagina
        seccion="Recursos humanos"
        titulo="Liquidaciones de sueldo"
        descripcion="Cálculo y archivo de liquidaciones · Normativa laboral chilena"
        acciones={
          <>
            <B2BButton variant="outline"
              disabled={periodoCerrado}
              onClick={() => requirePro(() => setShowImportCSV(true), "pro")}
              className="flex"
            >
              <Upload size={16} /> Importar CSV
            </B2BButton>
            <B2BButton variant="outline"
              disabled={periodoCerrado || enviandoLote || liquidacionesEnFiltro.length === 0}
              onClick={() =>
                requirePro(() => handleEnviarTodas(filtroPeriodo), "pro")
              }
              title="Genera el PDF oficial de cada liquidación del periodo y lo envía al correo de cada trabajador"
              className="flex"
            >
              {enviandoLote ? (
                <Loader2 size={16} className="animate-spin" />
              ) : (
                <Send size={16} />
              )}{" "}
              Enviar todas
            </B2BButton>
            <B2BButton variant="outline"
              disabled={periodoCerrado}
              onClick={() => requirePro(() => setShowPreCierre(true), "pro")}
              className="flex"
            >
              <CheckCircle2 size={16} /> Pre-cierre
            </B2BButton>
            <B2BButton
              disabled={periodoCerrado}
              onClick={() => {
                setShowModal(true);
                setForm(emptyForm);
              }}
              className="flex"
            >
              <Plus size={16} strokeWidth={2.5} /> Nueva Liquidación
            </B2BButton>
          </>
        }
      />

      {(indicadoresEnRespaldo || indicadorDesactualizadoDesde) && (
        <AvisoIndicadoresRespaldo
          periodo={filtroPeriodo}
          desactualizadoDesde={indicadoresEnRespaldo ? null : indicadorDesactualizadoDesde}
        />
      )}

      {/* Parámetros legales sin cargar o arrastrados de otro mes (p. ej. el
          ingreso mínimo de enero 2027, pendiente de decreto): se ven antes de cerrar. */}
      <AvisosLegales
        avisos={avisosParametrosLegales({ periodo: filtroPeriodo, vivos: parametrosVivos })}
      />

      <AvisoHorasExtraSobrepagadas
        resumen={auditarHorasExtraPeriodo(liquidacionesEnFiltro)}
      />

      {!loading && (
        <AvisoTerminadosSinLiquidar
          trabajadores={terminadosSinLiquidar(
            trabajadores,
            new Set(liquidacionesEnFiltro.map((l) => l.trabajadorId)),
            filtroPeriodo,
          )}
        />
      )}

      {/* FILTROS NAV BAR */}
      <div className="bg-[var(--bg-surface)] border border-[var(--border-default)] p-2 flex flex-col @5xl:flex-row gap-4 justify-between items-center">
        <div className="flex flex-wrap items-center gap-4 w-full @5xl:w-auto">
          <div className="flex items-center gap-2 bg-[var(--bg-elevated)] border border-[var(--border-default)] px-4 py-2">
            <Filter size={14} className="text-[var(--text-muted)]" />
            <input
              type="month"
              aria-label="Período"
              value={filtroPeriodo}
              onChange={(e) => setFiltroPeriodo(e.target.value)}
              className="bg-transparent text-cuerpo font-bold text-[var(--text-primary)] outline-none foco-visible"
            />
          </div>
          <button
            onClick={() => requirePro(handleToggleCierrePeriodo, "pro")}
            className={`flex items-center gap-2 px-4 py-2 border text-caption font-bold transition-colors ${
              periodoCerrado
                ? "bg-[color-mix(in_srgb,var(--status-error)_10%,transparent)] text-[var(--status-error)] border-[color-mix(in_srgb,var(--status-error)_30%,transparent)] hover:bg-[color-mix(in_srgb,var(--status-error)_20%,transparent)]"
                : "bg-[color-mix(in_srgb,var(--status-success)_10%,transparent)] text-[var(--status-success)] border-[color-mix(in_srgb,var(--status-success)_30%,transparent)] hover:bg-[color-mix(in_srgb,var(--status-success)_20%,transparent)]"
            }`}
          >
            {periodoCerrado ? <Lock size={14} /> : <Unlock size={14} />}
            {periodoCerrado ? "Período Cerrado" : "Período Abierto"}
          </button>
          <div className="flex items-center gap-2 bg-[var(--bg-elevated)] border border-[var(--border-default)] px-4 py-2">
            <select
              aria-label="Filtrar por estado"
              value={filtroEstado}
              onChange={(e) => setFiltroEstado(e.target.value as "todas" | EstadoLiquidacion)}
              className="bg-transparent text-cuerpo font-bold text-[var(--text-primary)] outline-none foco-visible appearance-none pr-2"
            >
              <option value="todas">Estado: Todas</option>
              <option value="borrador">Borrador</option>
              <option value="emitida">Emitida</option>
              <option value="pagada">Pagada</option>
            </select>
          </div>
        </div>
        <div className="relative w-full @5xl:w-80">
          <Search
            size={16}
            className="absolute left-3 top-1/2 -translate-y-1/2 text-[var(--text-muted)]"
          />
          <input aria-label="Buscar por trabajador o RUT…"
            type="text"
            placeholder="Buscar por trabajador o RUT…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full bg-[var(--bg-elevated)] border border-[var(--border-default)] rounded-xl pl-10 pr-4 py-2 text-cuerpo font-medium focus:outline-none focus:border-[var(--primary)]"
          />
        </div>
      </div>

      {/* KPIs DEL PERIODO */}
      <div className="grid grid-cols-1 @xl:grid-cols-2 @6xl:grid-cols-4 gap-4">
        <KpiCard
          label="Nómina Emitida"
          value={fmt(totalNomina)}
          icon={DollarSign}
          color="var(--primary)"
          delay={0.05}
        />
        <KpiCard
          label="Líq. Pendientes"
          value={String(pendientes)}
          icon={AlertTriangle}
          color="var(--status-warning)"
          delay={0.1}
        />
        <KpiCard
          label="Líq. Pagadas"
          value={String(pagadas)}
          icon={CheckCircle2}
          color="var(--status-success)"
          delay={0.15}
        />
        <KpiCard
          label="Trabs. Activos"
          value={String(trabajadores.filter((t) => t.activo !== false).length)}
          icon={Users}
          color="var(--text-muted)"
          delay={0.2}
        />
      </div>

      {/* TABLA / EMPTY STATE */}
      {filtered.length === 0 && cargandoPeriodo ? (
        <div className="bg-[var(--bg-surface)] px-10 py-20 text-center border border-dashed border-[var(--border-default)] text-cuerpo text-[var(--text-muted)] flex items-center justify-center gap-2">
          <Loader2 size={16} className="animate-spin" /> Cargando liquidaciones
          de {filtroPeriodo}…
        </div>
      ) : filtered.length === 0 ? (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          className="bg-[var(--bg-surface)] px-4 @md:px-10 py-20 text-center border border-dashed border-[var(--border-default)]"
        >
          <FileText
            size={48}
            className="text-[var(--text-muted)]/50 mx-auto mb-4"
          />
          <h3 className="text-titulo font-bold text-[var(--text-primary)] mb-2">
            {items.length > 0
              ? "No hay liquidaciones con esos filtros"
              : "Comienza emitiendo la primera liquidación del mes"}
          </h3>
          <p className="text-cuerpo text-[var(--text-secondary)] mb-6 max-w-md mx-auto">
            Inicia generando la nómina de {filtroPeriodo} manualmente, importa
            el histórico o haz un pre-cierre para calcular a todos los
            trabajadores de una vez.
          </p>
          <div className="flex flex-wrap justify-center gap-4">
            <B2BButton
              disabled={periodoCerrado}
              onClick={() => {
                setShowModal(true);
                setForm({ ...emptyForm, periodo: filtroPeriodo });
              }}
              
            >
              Nueva liquidación
            </B2BButton>
            <button
              disabled={periodoCerrado}
              onClick={() => requirePro(() => setShowPreCierre(true), "pro")}
              className="px-6 py-2 text-cuerpo font-bold bg-[var(--bg-elevated)] border border-[var(--border-subtle)] text-[var(--text-primary)] rounded-xl hover:bg-[var(--bg-surface)] disabled:opacity-50 disabled:cursor-not-allowed"
            >
              Pre-cierre mensual
            </button>
          </div>
        </motion.div>
      ) : (
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          className="bg-[var(--bg-surface)] border border-[var(--border-subtle)] overflow-hidden shadow-sm"
        >
          <div className="overflow-x-auto">
            <table className="w-full min-w-[860px] text-left border-collapse">
              <thead className="bg-[var(--bg-elevated)] border-b border-[var(--border-subtle)]">
                <tr>
                  {[
                    "Trabajador",
                    "Periodo",
                    "Estado",
                    "Entrega",
                    "Líquido a Pagar",
                    "Acciones",
                  ].map((h) => (
                    <th
                      key={h}
                      className="px-6 py-4 text-caption font-extrabold uppercase tracking-widest text-[var(--text-muted)]"
                    >
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {filtered.map((item) => (
                  <tr
                    key={item.id}
                    className="border-b border-[var(--border-subtle)] hover:bg-[var(--bg-elevated)] transition-colors group"
                  >
                    <td className="px-6 py-4">
                      <div className="flex items-center gap-4">
                        <B2BPanel className="w-9 h-9 flex items-center justify-center font-bold text-caption text-[var(--text-secondary)]">
                          {(item.trabajadorNombre ?? "?").charAt(0)}
                        </B2BPanel>
                        <div>
                          <p className="text-caption font-bold text-[var(--text-primary)]">
                            {item.trabajadorNombre}
                          </p>
                          <p className="text-caption font-mono text-[var(--text-muted)]">
                            {item.trabajadorRut}
                          </p>
                        </div>
                      </div>
                    </td>
                    <td className="px-6 py-4 text-caption font-medium">
                      {item.periodo}
                    </td>
                    <td className="px-6 py-4">
                      <EstadoBadge estado={item.estado} />
                    </td>
                    <td className="px-6 py-4">
                      <EntregaBadge liq={item} />
                    </td>
                    <td className="px-6 py-4 text-cuerpo font-bold text-[var(--status-success)] font-mono tracking-tight">
                      {fmt(item.alcanceLiquido)}
                    </td>
                    <td className="px-6 py-4 text-right">
                      <div className="flex items-center justify-end gap-2">
                        <B2BButton
                          onClick={() =>
                            requirePro(() => handleEmitir(item), "pro")
                          }
                          disabled={
                            emitiendo === item.id ||
                            Boolean(item.firmadaEn) ||
                            periodoCerrado
                          }
                          title={
                            item.firmadaEn
                              ? "Ya firmada por el trabajador: para corregir, emite un documento nuevo"
                              : "Genera el PDF oficial y se lo envía al trabajador"
                          }
                          tamano="sm" className="flex"
                        >
                          {emitiendo === item.id ? (
                            <Loader2 size={14} className="animate-spin" />
                          ) : (
                            <Send size={14} />
                          )}
                          {item.pdfStoragePath ? "Reenviar" : "Emitir y enviar"}
                        </B2BButton>
                        {item.estado === "emitida" && (
                          <button
                            onClick={() =>
                              requirePro(() => handlePagar(item), "pro")
                            }
                            disabled={pagando === item.id || periodoCerrado}
                            title="Registrar que la liquidación ya fue pagada al trabajador"
                            className="flex items-center gap-2 px-4 py-2 rounded-lg text-caption font-bold border border-[color-mix(in_srgb,var(--status-success)_40%,transparent)] text-[var(--status-success)] hover:bg-[color-mix(in_srgb,var(--status-success)_10%,transparent)] transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
                          >
                            {pagando === item.id ? (
                              <Loader2 size={14} className="animate-spin" />
                            ) : (
                              <BadgeCheck size={14} />
                            )}
                            Marcar pagada
                          </button>
                        )}
                        <button
                          onClick={() =>
                            requirePro(() => handleExport(item), "pdfExport")
                          }
                          disabled={
                            exporting === item.id || !item.pdfStoragePath
                          }
                          title={
                            item.pdfStoragePath
                              ? "Ver el PDF oficial"
                              : "Aún no emitida: no existe documento oficial"
                          }
                          aria-label={
                            item.pdfStoragePath
                              ? `Ver el PDF oficial de ${item.trabajadorNombre || item.trabajadorRut}`
                              : "Aún no emitida: no existe documento oficial"
                          }
                          className="p-2 rounded-lg hover:text-[var(--primary)] hover:bg-[var(--primary)]/10 text-[var(--text-muted)] transition-colors disabled:opacity-30 disabled:cursor-not-allowed"
                        >
                          <Eye size={16} />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </motion.div>
      )}

      <LiquidacionFormModal
        isOpen={showModal}
        onClose={() => setShowModal(false)}
        onSave={handleSaveModal}
        trabajadores={trabajadores}
        valorUF={valorUF}
        initialForm={form}
        saving={saving}
        organizationId={sesion?.organizationId}
        empleador={empleador}
      />
      <PreCierreModal
        isOpen={showPreCierre}
        onClose={() => setShowPreCierre(false)}
        trabajadores={trabajadores.filter((t) => t.activo !== false)}
        pendientes={trabajadoresParaCierre(liquidacionesEnFiltro)}
        sinCorreo={trabajadores.filter(
          (t) => t.activo !== false && t.tieneCorreoReal === false,
        )}
        onCerrarNomina={handleCerrarNomina}
        saving={saving}
        horasExtra={horasExtraPreCierre}
      />
      <ImportarCSVLiquidacionesModal
        isOpen={showImportCSV}
        onClose={() => setShowImportCSV(false)}
        trabajadores={trabajadores}
        onImportar={handleImportarCSV}
        saving={saving}
      />
    </div>
  );
}

export default function LiquidacionesPage() {
  return (
    <Suspense
      fallback={
        <div className="flex py-24 items-center justify-center text-cuerpo">
          Cargando...
        </div>
      }
    >
      <LiquidacionesInner />
    </Suspense>
  );
}
