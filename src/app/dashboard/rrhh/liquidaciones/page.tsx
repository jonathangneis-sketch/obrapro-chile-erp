"use client";

import React, { useEffect, useState, useCallback, Suspense } from "react";
import { toast } from "sonner";
import { useSearchParams, useRouter } from "next/navigation";
import { motion, AnimatePresence } from "framer-motion";
import { useAuth } from "@/contexts/AuthContext";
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
import type {
  LiquidacionSueldo,
  EstadoLiquidacion,
} from "@/lib/domain/hr/remuneracionesTypes";
import {
  getTasaAFP,
  TASA_MUTUAL_ADICIONAL_CONSTRUCCION_REFERENCIAL,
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
import { AvisoIndicadoresRespaldo } from "@/components/rrhh/AvisoIndicadoresRespaldo";
import { registrarEventoLiquidacion } from "@/lib/services/ComplianceGate";
import {
  Plus,
  Search,
  FileText,
  CheckCircle2,
  DollarSign,
  Download,
  Upload,
  Filter,
  AlertTriangle,
  X,
  CheckCircle,
  Users,
  Send,
  Lock,
  Unlock,
} from "lucide-react";

const hrRepo = new HRRepository();

const ESTADO_LABELS: Record<EstadoLiquidacion, string> = {
  borrador: "Borrador",
  emitida: "Emitida",
  pagada: "Pagada",
};

const fmt = (n: number) =>
  new Intl.NumberFormat("es-CL", {
    style: "currency",
    currency: "CLP",
    maximumFractionDigits: 0,
  }).format(n);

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
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.3, delay }}
      className="bg-[var(--bg-surface)] p-6 rounded-2xl border border-[var(--border-subtle)] shadow-sm relative overflow-hidden group"
    >
      <div
        className="absolute inset-0 opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none"
        style={{
          backgroundImage: `linear-gradient(to right, ${color}10, transparent)`,
        }}
      />
      <div className="flex items-center gap-5 relative z-10">
        <div
          className="w-12 h-12 rounded-xl flex items-center justify-center border shadow-inner"
          style={{
            backgroundColor: `${color}15`,
            color: color,
            borderColor: `${color}30`,
          }}
        >
          <Icon size={24} strokeWidth={2} />
        </div>
        <div>
          <p className="text-[11px] font-bold uppercase tracking-wider text-[var(--text-secondary)]">
            {label}
          </p>
          <div className="flex items-end gap-2 mt-0.5">
            <p className="text-2xl font-black font-sora tracking-tight text-[var(--text-primary)]">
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
      bg: "rgba(45,107,228,0.1)",
      color: "var(--primary)",
      border: "1px solid rgba(45,107,228,0.3)",
    },
    pagada: {
      bg: "rgba(22,163,74,0.1)",
      color: "var(--status-success)",
      border: "1px solid rgba(22,163,74,0.3)",
    },
  };
  const s = map[estado];
  return (
    <span
      style={{
        padding: "4px 8px",
        background: s.bg,
        color: s.color,
        border: s.border,
        borderRadius: 6,
        fontSize: 11,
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
    "inline-flex items-center gap-1.5 px-2 py-1 rounded-md text-[11px] font-bold";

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
  trabajadores: TrabajadorOption[];
  liquidacionesEnMes: LiquidacionSueldo[];
  onCerrarNomina: () => void;
  saving: boolean;
}

function PreCierreModal({
  isOpen,
  onClose,
  trabajadores,
  liquidacionesEnMes,
  onCerrarNomina,
  saving,
}: PreCierreModalProps) {
  if (!isOpen) return null;

  const faltantes = trabajadores.filter(
    (t) => !liquidacionesEnMes.find((l) => l.trabajadorId === t.id),
  );
  const sinAfp = trabajadores.filter((t) => !t.afp);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div
        className="absolute inset-0 bg-[color-mix(in_srgb,var(--ink)_60%,transparent)] backdrop-blur-sm"
        onClick={onClose}
      />
      <motion.div
        initial={{ opacity: 0, scale: 0.95 }}
        animate={{ opacity: 1, scale: 1 }}
        className="relative bg-[var(--bg-surface)] rounded-2xl shadow-2xl border border-[var(--border-subtle)] w-full max-w-lg overflow-hidden"
      >
        <div className="px-6 py-4 border-b border-[var(--border-subtle)] flex items-center gap-3">
          <AlertTriangle className="text-[var(--status-warning)]" size={20} />
          <h2 className="text-lg font-bold">Pre-cierre de Nómina Mensual</h2>
        </div>
        <div className="p-6 space-y-6">
          <p className="text-sm text-[var(--text-secondary)]">
            El sistema verificará las condiciones de los trabajadores activos
            antes de emitir todas las liquidaciones del mes en modo{" "}
            <strong>Borrador</strong>.
          </p>

          <div className="space-y-3">
            <div className="flex items-center justify-between p-3 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-elevated)]">
              <span className="text-sm font-medium text-[var(--text-primary)]">
                Total trabajadores activos
              </span>
              <span className="font-mono font-bold text-lg">
                {trabajadores.length}
              </span>
            </div>

            <div
              className={`flex items-center justify-between p-3 rounded-lg border ${faltantes.length > 0 ? "border-[color-mix(in_srgb,var(--status-warning)_30%,transparent)] bg-[color-mix(in_srgb,var(--status-warning)_10%,transparent)]" : "border-[color-mix(in_srgb,var(--status-success)_30%,transparent)] bg-[color-mix(in_srgb,var(--status-success)_10%,transparent)]"}`}
            >
              <div className="flex items-center gap-2">
                {faltantes.length > 0 ? (
                  <AlertTriangle size={16} className="text-[var(--status-warning)]" />
                ) : (
                  <CheckCircle size={16} className="text-[var(--status-success)]" />
                )}
                <span
                  className={`text-sm font-medium ${faltantes.length > 0 ? "text-[var(--status-warning)]" : "text-[var(--status-success)]"}`}
                >
                  Trabajadores sin liquidar este mes
                </span>
              </div>
              <span className="font-mono font-bold">{faltantes.length}</span>
            </div>

            {sinAfp.length > 0 && (
              <div className="p-3 rounded-lg border border-[color-mix(in_srgb,var(--status-error)_30%,transparent)] bg-[color-mix(in_srgb,var(--status-error)_10%,transparent)] flex flex-col gap-1">
                <div className="flex items-center gap-2">
                  <X size={16} className="text-[var(--status-error)]" />
                  <span className="text-sm font-medium text-[var(--status-error)]">
                    Errores Críticos
                  </span>
                </div>
                <p className="text-xs text-[var(--status-error)] pl-6">
                  Hay {sinAfp.length} trabajador(es) sin AFP o Previsión.
                  Corrige sus fichas antes de cerrar nómina.
                </p>
              </div>
            )}
          </div>
        </div>
        <div className="px-6 py-4 bg-[var(--bg-elevated)] border-t border-[var(--border-subtle)] flex justify-end gap-3">
          <button
            onClick={onClose}
            className="px-4 py-2 text-sm font-bold text-[var(--text-secondary)] hover:bg-[var(--bg-surface)] rounded-lg"
          >
            Cancelar
          </button>
          <button
            onClick={onCerrarNomina}
            disabled={sinAfp.length > 0 || saving}
            className="px-5 py-2 text-sm font-bold bg-[var(--primary)] text-[var(--bg-surface)] hover:brightness-110 rounded-lg shadow disabled:opacity-50 flex items-center gap-2"
          >
            {saving ? "Generando..." : "Confirmar y Cerrar Nómina"}
          </button>
        </div>
      </motion.div>
    </div>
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
  const [loading, setLoading] = useState(true);
  /** true si la UF/UTM del período vinieron del respaldo local y no del cron. */
  const [indicadoresEnRespaldo, setIndicadoresEnRespaldo] = useState(false);
  const [saving, setSaving] = useState(false);
  const [showModal, setShowModal] = useState(false);
  const [showPreCierre, setShowPreCierre] = useState(false);
  const [showImportCSV, setShowImportCSV] = useState(false);
  const [filtroPeriodo, setFiltroPeriodo] = useState(() =>
    new Date().toISOString().slice(0, 7),
  ); // YYYY-MM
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
    } catch (err: any) {
      toast.error("Error al cambiar estado del período: " + err.message);
    }
  };

  const [emitiendo, setEmitiendo] = useState<string | null>(null);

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

  /** Descarga el PDF OFICIAL archivado — el mismo que recibió el trabajador. */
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
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = `Liquidacion_${liq.periodo}_${liq.trabajadorRut}.pdf`;
        document.body.appendChild(a);
        a.click();
        a.remove();
        URL.revokeObjectURL(url);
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

        void fetchData();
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
    // fetchData se declara más abajo; la dependencia se resuelve en tiempo de
    // ejecución porque el handler sólo corre tras un clic del usuario.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [obtenerToken],
  );

  const [valorUF, setValorUF] = useState<number | null>(null);
  const [utmVigente, setUtmVigente] = useState<number | null>(null);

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
    tasaMutualAdicional: TASA_MUTUAL_ADICIONAL_CONSTRUCCION_REFERENCIAL,
    afiliadaCCAF: false,
    tasaCCAF: 0,
    estado: "borrador" as EstadoLiquidacion,
    diasVacacionesPeriodo: 0,
  };
  const [form, setForm] = useState(emptyForm);

  const preselId = searchParams.get("id");

  const fetchData = useCallback(async () => {
    const isGuest = user?.isAnonymous || user?.uid?.startsWith("demo-");
    if (isGuest || !sesion?.organizationId) {
      setLoading(false);
      return;
    }

    try {
      const orgId = sesion.organizationId;
      const [liqDocs, trabDocs] = await Promise.all([
        hrRepo.listLiquidaciones(orgId),
        rrhhDocumentosApplicationService.listTrabajadores(orgId),
      ]);
      setItems(liqDocs.sort((a, b) => b.periodo.localeCompare(a.periodo)));
      const trabs = trabDocs.map((t) => ({
        id: t.id,
        nombre: `${t.nombres} ${t.apellidos}`.trim(),
        rut: t.rut,
        sueldoBase: t.sueldoBase || 0,
        afp: t.afp || "",
        isapre: t.prevision || "FONASA",
        tipoContrato: (t.tipoContrato || "indefinido") as TipoContratoCesantia,
        proyectoId: t.proyectoId,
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
          }));
          setShowModal(true);
        }
        router.replace("/dashboard/rrhh/liquidaciones");
      }
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  }, [user, sesion, preselId, router]);

  useEffect(() => {
    void fetchData();
  }, [fetchData]);

  const handleSaveModal = async (
    formData: LiquidacionFormState,
    calcData: CalcLiquidacion,
    tasaAFPInfoParam: TasaAFP | null,
    _tasaCesantia?: number,
  ) => {
    if (
      !sesion?.organizationId ||
      !formData.trabajadorId ||
      !user ||
      !tasaAFPInfoParam
    )
      return;
    setSaving(true);
    try {
      const payload = construirPayloadLiquidacion({
        trabajadorId: formData.trabajadorId,
        trabajadorNombre: formData.trabajadorNombre,
        trabajadorRut: formData.rut,
        tipoContrato: formData.tipoContrato || "indefinido",
        periodo: formData.periodo,
        estado: formData.estado,
        sueldoBaseInput: formData.sueldoBase,
        resultado: calcData,
        tasaMutualAdicional: formData.tasaMutualAdicional,
        afiliadaCCAF: formData.afiliadaCCAF,
        diasTrabajados: formData.diasTrabajados,
        proyectoId: formData.proyectoId,
        institucionSalud: formData.isapre,
      });
      const saved = await hrRepo.saveLiquidacion(payload, user);
      setItems((prev) => [saved, ...prev.filter((i) => i.id !== saved.id)]);
      setShowModal(false);
      setForm(emptyForm);
      toast.success("Liquidación guardada correctamente");

      // Publica rrhh.remuneracion.liquidada.v1 (alimenta el reporte de costo
      // por obra) DESPUÉS del guardado real y exitoso — nunca lo condiciona.
      // Ver la nota de decisión en ComplianceGate.ts sobre por qué esto es
      // informativo y no un bloqueo duro.
      const { compliance } = await registrarEventoLiquidacion({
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
    } catch (err) {
      console.error(err);
      toast.error("Error al guardar la liquidación.");
    } finally {
      setSaving(false);
    }
  };

  const handleCerrarNomina = async () => {
    if (!sesion?.organizationId || !user) return;
    setSaving(true);
    const toastId = toast.loading(
      `Cerrando nómina masiva para ${trabajadores.length} trabajadores...`,
    );

    // Mismo motor unificado que la emisión individual (`calcularLiquidacionCompleta`)
    // — antes, el cierre masivo tenía su PROPIA copia del cálculo que nunca
    // incluía horas extra en la gratificación (siempre calculaba sobre el
    // sueldo base solo), a diferencia del modal individual. Dos trabajadores
    // con los mismos datos podían terminar con cifras distintas según por
    // dónde se emitiera la liquidación — ya no.
    if (!valorUF) {
      toast.error(
        "No se puede cerrar nómina: UF del día no disponible. Intenta en unos minutos.",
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

    for (const t of trabajadores) {
      try {
        const tasaInfo = getTasaAFP(t.afp);
        if (!tasaInfo) {
          fallidos.push({
            trabajador: t.nombre,
            motivo: "AFP no reconocida o sin definir",
          });
          continue;
        }

        const resultado = calcularLiquidacionCompleta({
          sueldoBase: t.sueldoBase,
          diasTrabajados: 30,
          horasExtras: 0,
          itemsHaberesNoImponibles: [],
          tasaAFP: tasaInfo,
          tipoContrato: t.tipoContrato,
          valorUF: uf,
          utmVigente: utmVigente ?? undefined,
          tasaMutualAdicional: TASA_MUTUAL_ADICIONAL_CONSTRUCCION_REFERENCIAL,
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
          tasaMutualAdicional: TASA_MUTUAL_ADICIONAL_CONSTRUCCION_REFERENCIAL,
          afiliadaCCAF: false,
          // El cierre masivo parte de un cálculo estándar (sin horas extra ni
          // ítems adicionales, que no se conocen en un cierre agregado) sobre
          // el mes completo — mismos 30 días que ya se usaban para el
          // cálculo (línea `diasTrabajados: 30` arriba), ahora también
          // persistidos explícitamente en vez de perderse. AFP e institución
          // de salud SÍ deben quedar trazados igual que en el modal.
          diasTrabajados: 30,
          proyectoId: t.proyectoId,
          institucionSalud: t.isapre,
        });

        const saved = await hrRepo.saveLiquidacion(payload, user);
        count++;

        // Best-effort: el evento no debe abortar el cierre de nómina si falla.
        try {
          await registrarEventoLiquidacion({
            liquidacion: saved,
            organizationId,
            userId: user.uid,
          });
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
          motivo: err instanceof Error ? err.message : "Error desconocido",
        });
      }
    }

    if (fallidos.length === 0) {
      toast.success(`Nómina cerrada. ${count} liquidaciones generadas.`, {
        id: toastId,
      });
    } else if (count > 0) {
      toast.warning(
        `Nómina cerrada parcialmente: ${count} liquidaciones generadas, ${fallidos.length} fallaron (${fallidos.map((f) => f.trabajador).join(", ")}). Revisa la consola para el detalle.`,
        { id: toastId, duration: 10000 },
      );
    } else {
      toast.error(
        `No se generó ninguna liquidación. Fallaron los ${fallidos.length} trabajadores.`,
        { id: toastId },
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
      toast.error("No se puede importar: UF del día no disponible.", {
        id: toastId,
      });
      setSaving(false);
      return;
    }

    const uf = valorUF;
    const organizationId = sesion.organizationId;
    const fallidos: { trabajador: string; motivo: string }[] = [];
    let count = 0;

    for (const fila of filas) {
      const t = fila.trabajador;
      try {
        const tasaInfo = getTasaAFP(t.afp);
        if (!tasaInfo) {
          fallidos.push({
            trabajador: t.nombre,
            motivo: "AFP no reconocida o sin definir",
          });
          continue;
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
          tasaMutualAdicional: TASA_MUTUAL_ADICIONAL_CONSTRUCCION_REFERENCIAL,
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
          tasaMutualAdicional: TASA_MUTUAL_ADICIONAL_CONSTRUCCION_REFERENCIAL,
          afiliadaCCAF: false,
          diasTrabajados: fila.diasTrabajados,
          proyectoId: t.proyectoId,
          institucionSalud: t.isapre,
        });

        const saved = await hrRepo.saveLiquidacion(payload, user);
        count++;

        try {
          await registrarEventoLiquidacion({
            liquidacion: saved,
            organizationId,
            userId: user.uid,
          });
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
          motivo: err instanceof Error ? err.message : "Error desconocido",
        });
      }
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
      it.trabajadorNombre.toLowerCase().includes(search.toLowerCase()) ||
      it.trabajadorRut.includes(search);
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
      <div className="flex min-h-screen items-center justify-center text-sm text-[var(--text-muted)]">
        Cargando módulo de liquidaciones...
      </div>
    );

  return (
    <div className="p-6 md:p-8 max-w-7xl mx-auto space-y-8">
      {indicadoresEnRespaldo && <AvisoIndicadoresRespaldo periodo={filtroPeriodo} />}

      {/* HEADER */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-2">
        <div>
          <h1 className="text-3xl font-black font-sora text-[var(--text-primary)] tracking-tight">
            Liquidaciones de Sueldo
          </h1>
          <p className="text-[14px] text-[var(--text-secondary)] mt-1 font-medium">
            Cálculo y archivo de liquidaciones · Normativa laboral chilena
          </p>
        </div>
        <div className="flex gap-3">
          <button
            disabled={periodoCerrado}
            onClick={() => requirePro(() => setShowImportCSV(true), "pro")}
            className="flex items-center gap-2 bg-[var(--bg-elevated)] hover:bg-[var(--bg-surface)] text-[var(--text-primary)] border border-[var(--border-subtle)] rounded-xl px-4 py-2.5 text-[13px] font-bold shadow-sm transition-all disabled:opacity-50 disabled:cursor-not-allowed"
          >
            <Upload size={16} /> Importar CSV
          </button>
          <button
            disabled={periodoCerrado}
            onClick={() => requirePro(() => setShowPreCierre(true), "pro")}
            className="flex items-center gap-2 bg-[color-mix(in_srgb,var(--status-info)_12%,transparent)] text-[var(--status-info)] hover:bg-[color-mix(in_srgb,var(--status-info)_20%,transparent)] rounded-xl px-4 py-2.5 text-[13px] font-bold shadow-sm transition-all disabled:opacity-50 disabled:cursor-not-allowed"
          >
            <CheckCircle2 size={16} /> Pre-cierre
          </button>
          <button
            disabled={periodoCerrado}
            onClick={() => {
              setShowModal(true);
              setForm(emptyForm);
            }}
            className="flex items-center gap-2 bg-[var(--primary)] hover:brightness-110 text-[var(--bg-surface)] rounded-xl px-5 py-2.5 text-[13px] font-bold shadow-[0_4px_12px_rgba(37,99,235,0.3)] transition-all disabled:opacity-50 disabled:cursor-not-allowed"
          >
            <Plus size={16} strokeWidth={2.5} /> Nueva Liquidación
          </button>
        </div>
      </div>

      {/* FILTROS NAV BAR */}
      <div className="bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-2xl p-2.5 flex flex-col md:flex-row gap-4 justify-between items-center shadow-sm">
        <div className="flex items-center gap-3 w-full md:w-auto">
          <div className="flex items-center gap-2 bg-[var(--bg-elevated)] border border-[var(--border-default)] px-3 py-2 rounded-xl">
            <Filter size={14} className="text-[var(--text-muted)]" />
            <input
              type="month"
              value={filtroPeriodo}
              onChange={(e) => setFiltroPeriodo(e.target.value)}
              className="bg-transparent text-sm font-bold text-[var(--text-primary)] outline-none"
            />
          </div>
          <button
            onClick={() => requirePro(handleToggleCierrePeriodo, "pro")}
            className={`flex items-center gap-2 px-3 py-2 rounded-xl border text-[13px] font-bold transition-all ${
              periodoCerrado
                ? "bg-[color-mix(in_srgb,var(--status-error)_10%,transparent)] text-[var(--status-error)] border-[color-mix(in_srgb,var(--status-error)_30%,transparent)] hover:bg-[color-mix(in_srgb,var(--status-error)_20%,transparent)]"
                : "bg-[color-mix(in_srgb,var(--status-success)_10%,transparent)] text-[var(--status-success)] border-[color-mix(in_srgb,var(--status-success)_30%,transparent)] hover:bg-[color-mix(in_srgb,var(--status-success)_20%,transparent)]"
            }`}
          >
            {periodoCerrado ? <Lock size={14} /> : <Unlock size={14} />}
            {periodoCerrado ? "Período Cerrado" : "Período Abierto"}
          </button>
          <div className="flex items-center gap-2 bg-[var(--bg-elevated)] border border-[var(--border-default)] px-3 py-2 rounded-xl">
            <select
              value={filtroEstado}
              onChange={(e) => setFiltroEstado(e.target.value as any)}
              className="bg-transparent text-sm font-bold text-[var(--text-primary)] outline-none appearance-none pr-2"
            >
              <option value="todas">Estado: Todas</option>
              <option value="borrador">Borrador</option>
              <option value="emitida">Emitida</option>
              <option value="pagada">Pagada</option>
            </select>
          </div>
        </div>
        <div className="relative w-full md:w-80">
          <Search
            size={16}
            className="absolute left-3 top-1/2 -translate-y-1/2 text-[var(--text-muted)]"
          />
          <input
            type="text"
            placeholder="Buscar por trabajador o RUT…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full bg-[var(--bg-elevated)] border border-[var(--border-default)] rounded-xl pl-10 pr-4 py-2 text-sm font-medium focus:outline-none focus:border-[var(--primary)]"
          />
        </div>
      </div>

      {/* KPIs DEL PERIODO */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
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
          value={String(trabajadores.length)}
          icon={Users}
          color="var(--text-muted)"
          delay={0.2}
        />
      </div>

      {/* TABLA / EMPTY STATE */}
      {filtered.length === 0 ? (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          className="bg-[var(--bg-surface)] px-10 py-20 text-center border border-dashed border-[var(--border-default)] rounded-none"
        >
          <FileText
            size={48}
            className="text-[var(--text-muted)]/50 mx-auto mb-4"
          />
          <h3 className="text-lg font-bold text-[var(--text-primary)] mb-2">
            Comienza emitiendo la primera liquidación del mes
          </h3>
          <p className="text-sm text-[var(--text-secondary)] mb-6 max-w-md mx-auto">
            Inicia generando la nómina de {filtroPeriodo} manualmente, importa
            el histórico o haz un pre-cierre para calcular a todos los
            trabajadores de una vez.
          </p>
          <div className="flex justify-center gap-3">
            <button
              disabled={periodoCerrado}
              onClick={() => {
                setShowModal(true);
                setForm({ ...emptyForm, periodo: filtroPeriodo });
              }}
              className="px-6 py-2.5 text-sm font-bold bg-[var(--primary)] text-[var(--bg-surface)] rounded-xl hover:brightness-110 shadow-md disabled:opacity-50 disabled:cursor-not-allowed"
            >
              Nueva liquidación
            </button>
            <button
              disabled={periodoCerrado}
              onClick={() => requirePro(() => setShowPreCierre(true), "pro")}
              className="px-6 py-2.5 text-sm font-bold bg-[var(--bg-elevated)] border border-[var(--border-subtle)] text-[var(--text-primary)] rounded-xl hover:bg-[var(--bg-surface)] disabled:opacity-50 disabled:cursor-not-allowed"
            >
              Pre-cierre mensual
            </button>
          </div>
        </motion.div>
      ) : (
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          className="bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-none overflow-hidden shadow-sm"
        >
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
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
                      className="px-6 py-4 text-[10px] font-extrabold uppercase tracking-widest text-[var(--text-muted)]"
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
                      <div className="flex items-center gap-3">
                        <div className="w-9 h-9 rounded-lg bg-[var(--bg-surface)] border border-[var(--border-subtle)] flex items-center justify-center font-bold text-[13px] text-[var(--text-secondary)] shadow-inner">
                          {item.trabajadorNombre.charAt(0)}
                        </div>
                        <div>
                          <p className="text-[13px] font-bold text-[var(--text-primary)]">
                            {item.trabajadorNombre}
                          </p>
                          <p className="text-[11px] font-mono text-[var(--text-muted)]">
                            {item.trabajadorRut}
                          </p>
                        </div>
                      </div>
                    </td>
                    <td className="px-6 py-4 text-[13px] font-medium">
                      {item.periodo}
                    </td>
                    <td className="px-6 py-4">
                      <EstadoBadge estado={item.estado} />
                    </td>
                    <td className="px-6 py-4">
                      <EntregaBadge liq={item} />
                    </td>
                    <td className="px-6 py-4 text-[15px] font-bold text-[var(--status-success)] font-mono tracking-tight">
                      {fmt(item.alcanceLiquido)}
                    </td>
                    <td className="px-6 py-4 text-right">
                      <div className="flex items-center justify-end gap-2">
                        <button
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
                          className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[12px] font-bold bg-[var(--primary)] hover:brightness-110 text-[var(--bg-surface)] shadow-sm transition-all disabled:opacity-40 disabled:cursor-not-allowed"
                        >
                          <Send size={14} />
                          {item.pdfStoragePath ? "Reenviar" : "Emitir y enviar"}
                        </button>
                        <button
                          onClick={() =>
                            requirePro(() => handleExport(item), "pdfExport")
                          }
                          disabled={
                            exporting === item.id || !item.pdfStoragePath
                          }
                          title={
                            item.pdfStoragePath
                              ? "Descargar el PDF oficial"
                              : "Aún no emitida: no existe documento oficial"
                          }
                          className="p-2 rounded-lg hover:text-[var(--primary)] hover:bg-[var(--primary)]/10 text-[var(--text-muted)] transition-all disabled:opacity-30 disabled:cursor-not-allowed"
                        >
                          <Download size={16} />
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
      />
      <PreCierreModal
        isOpen={showPreCierre}
        onClose={() => setShowPreCierre(false)}
        trabajadores={trabajadores}
        liquidacionesEnMes={liquidacionesEnFiltro}
        onCerrarNomina={handleCerrarNomina}
        saving={saving}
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
        <div className="flex min-h-screen items-center justify-center text-sm">
          Cargando...
        </div>
      }
    >
      <LiquidacionesInner />
    </Suspense>
  );
}
