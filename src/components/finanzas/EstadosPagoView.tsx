"use client";
import { fechaISOChile } from "@/lib/utils/fechaChile";
import { mensajeErrorUsuario } from "@/lib/utils/mensajeError";
import { B2BButton } from "@/components/b2b/B2BButton";
import { EncabezadoPagina } from "@/components/ui/EncabezadoPagina";
import { B2BModal } from "@/components/b2b/B2BModal";
import { formatCLP as formatCLPCanonical } from "@/lib/formato";

import React, { useState, useEffect, useCallback } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { finanzasApplicationService } from "@/lib/services/finanzasApplicationService";
import { EstadoDePago } from "@/types/finanzas";
import { useAuth } from "@/contexts/AuthContext";
import { toast } from "sonner";
import Link from "next/link";
import {
  Plus,
  ClipboardCheck,
  DollarSign,
  TrendingUp,
  Shield,
  CheckCircle2,
  Send,
  FileCheck,
  FileText,
  X,
  ArrowRight,
  Calendar,
  Undo2,
  Ban,
} from "lucide-react";
import { calcularMontosEdp } from "@/lib/domain/finanzas/calcularMontosEdp";
import { ModalFacturarEdp } from "./ModalFacturarEdp";
import { useAuthToken } from "@/hooks/useAuthToken";
import { devolverRetencionEdpAction } from "@/app/actions/edpFacturacionActions";
import { crearEdpAction } from "@/app/actions/edpActions";
import { anularEdpAction, avanzarFlujoEdpAction } from "@/app/actions/edpFlujoActions";
import {
  ESTADOS_ANULABLES_EDP,
  MOTIVO_ANULACION_MAX,
  MOTIVO_ANULACION_MIN,
  ROLES_AVANZAR_FLUJO_EDP,
  edpsVigentes,
} from "@/lib/domain/finanzas/flujoEdp";
import {
  puedeRegistrarDevolucionRetencion,
  resumenRetencionesGarantia,
  validarFechaDevolucion,
} from "@/lib/domain/finanzas/retencionesGarantia";
import { fechaISOLocal, formatFechaCL } from "@/lib/utils/fechaChile";

// ─── Flujo de estados EDP ─────────────────────────────────────────────────────
type FlujoEdp = "borrador" | "enviado" | "aprobado_mandante" | "facturado" | "anulado";

/** Mismos roles que exige la Server Action y la emisión DTE. */
const ROLES_FACTURACION: readonly string[] = ["SUPER_ADMIN", "ADMIN", "CONTADOR"];
const FLUJO_STEPS: {
  id: FlujoEdp;
  label: string;
  icon: React.ElementType;
  color: string;
}[] = [
  {
    id: "borrador",
    label: "Borrador",
    icon: FileText,
    color: "var(--text-muted)",
  },
  {
    id: "enviado",
    label: "Enviado",
    icon: Send,
    color: "var(--status-warning)",
  },
  {
    id: "aprobado_mandante",
    label: "Aprobado Mandante",
    icon: CheckCircle2,
    color: "var(--primary)",
  },
  {
    id: "facturado",
    label: "Facturado",
    icon: FileCheck,
    color: "var(--status-success)",
  },
];

const FLUJO_NEXT: Record<FlujoEdp, FlujoEdp | null> = {
  borrador: "enviado",
  enviado: "aprobado_mandante",
  aprobado_mandante: "facturado",
  facturado: null,
  anulado: null,
};

/** Estado fuera del flujo: EDP creado por error y anulado (queda como rastro). */
const ESTADO_ANULADO = {
  id: "anulado" as const,
  label: "Anulado",
  icon: Ban,
  color: "var(--text-muted)",
};

// ─── Helpers ──────────────────────────────────────────────────────────────────
const fmt = (n: number) => formatCLPCanonical(n);

const inputSt: React.CSSProperties = {
  width: "100%",
  minWidth: 0,
  padding: "8px 12px",
  background: "var(--bg-base)",
  border: "1px solid var(--border-default)",
  borderRadius: 7,
  color: "var(--text-primary)",
  fontSize: 13,
  outline: "none",
  boxSizing: "border-box",
};
const labelSt: React.CSSProperties = {
  display: "block",
  marginBottom: 5,
  fontSize: 10,
  fontWeight: 700,
  color: "var(--text-muted)",
  textTransform: "uppercase",
  letterSpacing: "0.07em",
};

// ─── EDP con flujoEstado extendido ────────────────────────────────────────────
type EdpConFlujo = Omit<EstadoDePago, "flujoEstado"> & {
  flujoEstado?: FlujoEdp;
  mandanteId?: string;
};

// ─── Timeline visual ──────────────────────────────────────────────────────────
function EdpTimeline({ edp }: { edp: EdpConFlujo }) {
  const flujo = edp.flujoEstado ?? "borrador";
  const currentIdx = FLUJO_STEPS.findIndex((s) => s.id === flujo);
  return (
    <div style={{ display: "flex", alignItems: "center", gap: 0 }}>
      {FLUJO_STEPS.map((step, idx) => {
        const done = idx <= currentIdx;
        const Icon = step.icon;
        return (
          <React.Fragment key={step.id}>
            <div
              style={{
                display: "flex",
                flexDirection: "column",
                alignItems: "center",
                gap: 3,
              }}
            >
              <div
                style={{
                  width: 28,
                  height: 28,
                  borderRadius: "50%",
                  background: done ? step.color : "var(--bg-elevated)",
                  border: `2px solid ${done ? step.color : "var(--border-subtle)"}`,
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  transition: "all 0.2s",
                }}
              >
                <Icon
                  size={13}
                  color={done ? "var(--text-inverse)" : "var(--text-muted)"}
                />
              </div>
              <span
                style={{
                  fontSize: 9.5,
                  color: done ? step.color : "var(--text-muted)",
                  fontWeight: done ? 700 : 400,
                  whiteSpace: "nowrap",
                }}
              >
                {step.label}
              </span>
            </div>
            {idx < FLUJO_STEPS.length - 1 && (
              <div
                style={{
                  width: 32,
                  height: 2,
                  background:
                    idx < currentIdx
                      ? "var(--primary)"
                      : "var(--border-subtle)",
                  marginBottom: 14,
                  flexShrink: 0,
                }}
              />
            )}
          </React.Fragment>
        );
      })}
    </div>
  );
}

// ─── KPI Card ─────────────────────────────────────────────────────────────────
function KpiCard({
  label,
  value,
  icon: Icon,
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
      transition={{ delay, duration: 0.2 }}
      className="min-w-0"
      style={{
        background: "var(--bg-surface)",
        border: "1px solid var(--border-subtle)",
        borderRadius: 12,
        padding: "16px 20px",
        display: "flex",
        alignItems: "center",
        gap: 14,
      }}
    >
      <div
        style={{
          width: 38,
          height: 38,
          borderRadius: 10,
          border: "1px solid var(--border-default)",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          flexShrink: 0,
        }}
      >
        <Icon size={18} color="var(--text-muted)" />
      </div>
      <div style={{ minWidth: 0 }}>
        <div
          title={value}
          style={{
            fontSize: 20,
            fontWeight: 700,
            color: "var(--text-primary)",
            fontFamily: "var(--font-mono)",
            lineHeight: 1,
            whiteSpace: "nowrap",
            fontVariantNumeric: "tabular-nums",
            overflow: "hidden",
            textOverflow: "ellipsis",
          }}
        >
          {value}
        </div>
        <div style={{ fontSize: 11, color: "var(--text-muted)", marginTop: 3 }}>
          {label}
        </div>
      </div>
    </motion.div>
  );
}

// ─── Componente principal ─────────────────────────────────────────────────────
export function EstadosPagoView({ projectId }: { projectId: string }) {
  const { user, sesion } = useAuth();
  const getAuthToken = useAuthToken();
  const repo = finanzasApplicationService;

  const [edps, setEdps] = useState<EdpConFlujo[]>([]);
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [saving, setSaving] = useState(false);
  const [advancingId, setAdvancingId] = useState<string | null>(null);
  const [edpAFacturar, setEdpAFacturar] = useState<EdpConFlujo | null>(null);
  const [edpADevolver, setEdpADevolver] = useState<EdpConFlujo | null>(null);
  const [fechaDevolucion, setFechaDevolucion] = useState("");
  const [devolviendo, setDevolviendo] = useState(false);
  const [edpAAnular, setEdpAAnular] = useState<EdpConFlujo | null>(null);
  const [motivoAnulacion, setMotivoAnulacion] = useState("");
  const [anulando, setAnulando] = useState(false);
  const [errorAnulacion, setErrorAnulacion] = useState<string | null>(null);

  // Retención de garantía: es contractual, así que se toma del último EDP de
  // la obra. Si es el primero, queda vacía y obligatoria (antes se suponía 5 %).
  const retencionPactada = (() => {
    // Un EDP anulado pudo nacer con la retención equivocada: no cuenta.
    const ultimo = edpsVigentes(edps).reduce<EdpConFlujo | null>(
      (max, e) => (!max || (e.numeroEdp || 0) > (max.numeroEdp || 0) ? e : max),
      null,
    );
    const pct = Number(ultimo?.porcentajeRetencionGarantia);
    return ultimo && Number.isFinite(pct) && pct >= 0 && pct <= 100 ? pct : null;
  })();
  const emptyForm: {
    nombreCorto: string;
    fechaCorte: string;
    fechaEmision: string;
    porcentajeAvanceAcumulado: number;
    montoNetoCobrado: number;
    porcentajeRetencionGarantia: number | null;
    mandanteId: string;
  } = {
    nombreCorto: "",
    fechaCorte: fechaISOChile(),
    fechaEmision: fechaISOChile(),
    porcentajeAvanceAcumulado: 0,
    montoNetoCobrado: 0,
    porcentajeRetencionGarantia: retencionPactada,
    mandanteId: "",
  };
  const [form, setForm] = useState(emptyForm);

  const loadEdps = useCallback(async () => {
    setLoading(true);
    try {
      const data = await repo.listEstadosDePago(projectId);
      setEdps(data as EdpConFlujo[]);
    } catch (err) {
      console.error(err);
      toast.error(
        "No se pudieron cargar los estados de pago. Revisa tu conexión y recarga.",
      );
    } finally {
      setLoading(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [projectId]);

  useEffect(() => {
    void loadEdps();
  }, [loadEdps]);

  const handleChange = (
    e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>,
  ) => {
    const { name, value } = e.target;
    const nums = [
      "porcentajeAvanceAcumulado",
      "montoNetoCobrado",
      "porcentajeRetencionGarantia",
    ];
    setForm((p) => ({
      ...p,
      [name]:
        name === "porcentajeRetencionGarantia" && value === ""
          ? null
          : nums.includes(name)
            ? Number(value)
            : value,
    }));
  };

  // Solo para la vista previa del formulario: el servidor recalcula al guardar.
  const { iva, retencion, liquido } = calcularMontosEdp(
    form.montoNetoCobrado,
    form.porcentajeRetencionGarantia,
  );

  // Número que se sugiere en el formulario. El definitivo lo asigna el servidor
  // al crear (contador atómico, nunca por debajo del mayor existente + 1).
  const siguienteSugerido =
    edps.reduce((max, e) => Math.max(max, e.numeroEdp || 0), 0) + 1;

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!sesion?.organizationId) return;
    if (form.porcentajeRetencionGarantia === null) {
      toast.error("Indica la retención de garantía pactada en el contrato (0 si no hay).");
      return;
    }
    setSaving(true);
    try {
      // El servidor numera el EDP, valida que el anterior esté aprobado y
      // recalcula IVA, retención y líquido: acá solo se envía lo que digita la
      // persona. Los montos de la vista previa son informativos.
      const res = await crearEdpAction(await getAuthToken(), projectId, {
        origen: "manual",
        nombreCorto: form.nombreCorto,
        fechaCorte: form.fechaCorte,
        fechaEmision: form.fechaEmision,
        porcentajeAvanceAcumulado: form.porcentajeAvanceAcumulado,
        montoNetoCobrado: form.montoNetoCobrado,
        porcentajeRetencionGarantia: form.porcentajeRetencionGarantia,
        mandanteId: form.mandanteId,
      });
      if (!res.ok) {
        toast.error(res.error);
        return;
      }
      setEdps((p) => [{ ...res.edp, id: res.id } as EdpConFlujo, ...p]);
      setShowModal(false);
      setForm(emptyForm);
    } catch (err) {
      console.error(err);
      toast.error(
        mensajeErrorUsuario(
          err,
          "No se pudo crear el estado de pago. No se guardó nada — inténtalo de nuevo.",
        ),
      );
    } finally {
      setSaving(false);
    }
  };

  const avanzarEstado = async (edp: EdpConFlujo) => {
    const flujoActual = edp.flujoEstado ?? "borrador";
    const siguiente = FLUJO_NEXT[flujoActual];
    if (!siguiente || siguiente === "facturado" || !sesion?.organizationId || !user?.uid) return;
    setAdvancingId(edp.id);
    try {
      // El servidor valida rol, organización y transición; al aprobar aplica el
      // bloqueo F30-1 (Ley 20.123), sella `cantidadFacturada` en las partidas y
      // crea la cuenta por cobrar en la misma transacción. El navegador ya no
      // escribe el EDP directamente.
      const res = await avanzarFlujoEdpAction(
        await getAuthToken(),
        projectId,
        edp.id,
        siguiente,
      );
      if (!res.ok) {
        toast.error(res.error);
        return;
      }
      setEdps((p) =>
        p.map((e) => (e.id === edp.id ? { ...e, flujoEstado: siguiente } : e)),
      );
      toast.success(
        siguiente === "aprobado_mandante"
          ? `EDP N° ${edp.numeroEdp} aprobado: se creó la cuenta por cobrar.`
          : `EDP N° ${edp.numeroEdp} marcado como enviado al mandante.`,
      );
    } catch (err) {
      // Mutación crítica de dinero: un fallo silencioso haría creer que el pago
      // se aprobó cuando no ocurrió. Se avisa siempre y NO se toca el estado local.
      console.error(err);
      toast.error(
        "No se pudo avanzar el estado de pago. La operación no se completó — vuelve a intentarlo.",
      );
    } finally {
      setAdvancingId(null);
    }
  };

  // Los EDP anulados se muestran en la lista (rastro), pero no suman.
  const vigentes = edpsVigentes(edps);
  const totalNeto = vigentes.reduce((s, e) => s + (e.montoNetoCobrado || 0), 0);
  const totalLiquido = vigentes.reduce(
    (s, e) => s + (e.montoLiquidoAPagar || 0),
    0,
  );
  const aprobados = vigentes.filter(
    (e) =>
      e.flujoEstado === "aprobado_mandante" || e.flujoEstado === "facturado",
  ).length;
  const puedeAvanzar =
    !!sesion &&
    (ROLES_AVANZAR_FLUJO_EDP as readonly string[]).includes(sesion.rolAplicacion);
  const puedeFacturar =
    !!sesion && ROLES_FACTURACION.includes(sesion.rolAplicacion);
  const retenciones = resumenRetencionesGarantia(vigentes);

  const abrirAnulacion = (edp: EdpConFlujo) => {
    setEdpAAnular(edp);
    setMotivoAnulacion("");
    setErrorAnulacion(null);
  };

  const motivoAnulacionLimpio = motivoAnulacion.trim();
  const motivoAnulacionValido =
    motivoAnulacionLimpio.length >= MOTIVO_ANULACION_MIN &&
    motivoAnulacionLimpio.length <= MOTIVO_ANULACION_MAX;

  const anularEdp = async () => {
    if (!edpAAnular || !motivoAnulacionValido) return;
    setAnulando(true);
    setErrorAnulacion(null);
    try {
      // El servidor valida rol, organización y estado (solo Borrador o
      // Enviado) y marca el EDP como anulado sin borrarlo.
      const res = await anularEdpAction(
        await getAuthToken(),
        projectId,
        edpAAnular.id,
        motivoAnulacionLimpio,
      );
      if (!res.ok) {
        setErrorAnulacion(res.error);
        return;
      }
      setEdps((p) =>
        p.map((e) =>
          e.id === edpAAnular.id
            ? {
                ...e,
                flujoEstado: "anulado" as const,
                anuladoEn: res.anuladoEn,
                anuladoPor: user?.uid,
                motivoAnulacion: motivoAnulacionLimpio,
              }
            : e,
        ),
      );
      toast.success(`EDP N° ${edpAAnular.numeroEdp} anulado. Ya puedes crear el que corresponde.`);
      setEdpAAnular(null);
    } catch (err) {
      console.error(err);
      setErrorAnulacion(
        mensajeErrorUsuario(
          err,
          "No se pudo anular el estado de pago. No se cambió nada — vuelve a intentarlo.",
        ),
      );
    } finally {
      setAnulando(false);
    }
  };

  const abrirDevolucion = (edp: EdpConFlujo) => {
    setEdpADevolver(edp);
    setFechaDevolucion(fechaISOLocal());
  };

  const registrarDevolucion = async () => {
    if (!edpADevolver) return;
    if (!validarFechaDevolucion(fechaDevolucion)) {
      toast.error("Indica una fecha de devolución válida.");
      return;
    }
    setDevolviendo(true);
    try {
      const token = await getAuthToken();
      const res = await devolverRetencionEdpAction(
        token,
        projectId,
        edpADevolver.id,
        fechaDevolucion,
      );
      if (!res.ok) throw new Error(res.error ?? "No se pudo registrar la devolución.");
      setEdps((prev) =>
        prev.map((e) =>
          e.id === edpADevolver.id
            ? {
                ...e,
                retencionDevuelta: true,
                fechaDevolucionRetencion: res.fechaDevolucion ?? fechaDevolucion,
              }
            : e,
        ),
      );
      toast.success(
        res.yaDevuelta
          ? "La retención ya estaba registrada como devuelta."
          : "Devolución de retención registrada.",
      );
      setEdpADevolver(null);
    } catch (err) {
      toast.error(
        mensajeErrorUsuario(
          err,
          "No se pudo registrar la devolución. El estado no cambió.",
        ),
      );
    } finally {
      setDevolviendo(false);
    }
  };

  if (loading)
    return (
      <div
        style={{
          padding: 24,
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          minHeight: 200,
        }}
      >
        <p style={{ color: "var(--text-muted)", fontSize: 13 }}>
          Cargando estados de pago…
        </p>
      </div>
    );

  return (
    <div
      className="p-4 @md:p-6 min-h-full"
      style={{ background: "var(--bg-base)" }}
    >
      <EncabezadoPagina
        icono={FileText}
        seccion="Finanzas de obra"
        titulo="Estados de pago (EDP)"
        descripcion="Borrador → Enviado → Aprobado por el mandante (genera CxC) → Facturado."
        acciones={
          <>
            {/* El asistente arma el borrador desde el avance físico medido de cada
              partida. */}
            <Link
              href={`/dashboard/proyectos/${projectId}/finanzas/edp/crear`}
              className="inline-flex min-h-10 items-center justify-center gap-2 border border-[var(--text-primary)] bg-[var(--bg-surface)] px-4 font-mono text-[10px] font-bold uppercase tracking-widest text-[var(--text-primary)] transition-colors hover:bg-[var(--bg-elevated)]"
            >
              <TrendingUp size={14} aria-hidden="true" />
              Generar desde avance
            </Link>
            <B2BButton
              icon={Plus}
              onClick={() => {
                setShowModal(true);
                setForm(emptyForm);
              }}
            >
              Nuevo EDP
            </B2BButton>
          </>
        }
      />

      <div
        className="grid grid-cols-1 @xl:grid-cols-2 @4xl:grid-cols-4"
        style={{
          gap: 12,
          marginBottom: 20,
        }}
      >
        <KpiCard
          label="Monto neto total"
          value={fmt(totalNeto)}
          icon={DollarSign}
          color="var(--primary)"
          delay={0.05}
        />
        <KpiCard
          label="Líquido a pagar"
          value={fmt(totalLiquido)}
          icon={Shield}
          color="var(--status-success)"
          delay={0.1}
        />
        <KpiCard
          label="EDPs aprobados"
          value={String(aprobados)}
          icon={CheckCircle2}
          color="var(--accent)"
          delay={0.15}
        />
        <KpiCard
          label="Retención por devolver"
          value={fmt(retenciones.saldoPendiente)}
          icon={Undo2}
          color="var(--status-warning)"
          delay={0.2}
        />
      </div>

      {edps.length === 0 ? (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          style={{
            padding: 56,
            textAlign: "center",
            background: "var(--bg-surface)",
            border: "1px dashed var(--border-default)",
            borderRadius: 12,
          }}
        >
          <ClipboardCheck
            size={28}
            color="var(--text-muted)"
            style={{ margin: "0 auto 10px" }}
          />
          <p style={{ color: "var(--text-muted)", fontSize: 13, margin: 0 }}>
            Sin estados de pago. Crea el primero.
          </p>
        </motion.div>
      ) : (
        <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
          {edps.map((edp, i) => {
            const flujo = edp.flujoEstado ?? "borrador";
            const siguiente = FLUJO_NEXT[flujo];
            const stepCfg =
              flujo === "anulado"
                ? ESTADO_ANULADO
                : FLUJO_STEPS.find((s) => s.id === flujo);
            const anulable = ESTADOS_ANULABLES_EDP.includes(flujo) && puedeAvanzar;
            return (
              <motion.div
                key={edp.id}
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: i * 0.04 }}
                style={{
                  background: "var(--bg-surface)",
                  border: "1px solid var(--border-subtle)",
                  borderRadius: 12,
                  overflow: "hidden",
                }}
              >
                <div
                  className="px-4 @md:px-5"
                  style={{
                    paddingTop: 14,
                    paddingBottom: 14,
                    borderBottom: "1px solid var(--border-subtle)",
                    display: "flex",
                    flexWrap: "wrap",
                    gap: 10,
                    justifyContent: "space-between",
                    alignItems: "center",
                  }}
                >
                  <div
                    style={{
                      display: "flex",
                      alignItems: "center",
                      gap: 12,
                      minWidth: 0,
                    }}
                  >
                    <span
                      style={{
                        fontSize: 11,
                        fontWeight: 800,
                        padding: "3px 8px",
                        background: "var(--primary-muted)",
                        color: "var(--primary)",
                        borderRadius: 4,
                        fontFamily: "var(--font-mono)",
                        whiteSpace: "nowrap",
                        flexShrink: 0,
                      }}
                    >
                      EDP N°{edp.numeroEdp}
                    </span>
                    <span
                      style={{
                        fontSize: 13,
                        fontWeight: 600,
                        color: "var(--text-primary)",
                        minWidth: 0,
                        overflowWrap: "anywhere",
                      }}
                    >
                      {edp.nombreCorto}
                    </span>
                  </div>
                  <div
                    style={{
                      display: "flex",
                      alignItems: "center",
                      gap: 10,
                      flexShrink: 0,
                    }}
                  >
                    <span
                      style={{
                        whiteSpace: "nowrap",
                        fontSize: 10,
                        padding: "3px 8px",
                        background: `${stepCfg?.color ?? "var(--text-muted)"}18`,
                        color: stepCfg?.color ?? "var(--text-muted)",
                        borderRadius: 4,
                        fontWeight: 700,
                      }}
                    >
                      {stepCfg?.label}
                    </span>
                    {siguiente && siguiente !== "facturado" && puedeAvanzar && (
                      <B2BButton
                        onClick={() => avanzarEstado(edp)}
                        disabled={advancingId === edp.id}
                        style={{
                          display: "flex",
                          alignItems: "center",
                          gap: 5,
                          background: "var(--bg-elevated)",
                          border: "1px solid var(--border-default)",
                          borderRadius: 6,
                          padding: "5px 10px",
                          fontSize: 11,
                          fontWeight: 600,
                          color: "var(--text-secondary)",
                          cursor:
                            advancingId === edp.id ? "not-allowed" : "pointer",
                        }}
                      >
                        {advancingId === edp.id ? (
                          "…"
                        ) : (
                          <>
                            <ArrowRight size={11} />
                            Avanzar
                          </>
                        )}
                      </B2BButton>
                    )}
                    {anulable && (
                      <B2BButton
                        variant="outline"
                        tamano="sm"
                        icon={Ban}
                        onClick={() => abrirAnulacion(edp)}
                        disabled={advancingId === edp.id}
                        aria-label={`Anular EDP N° ${edp.numeroEdp}`}
                      >
                        Anular
                      </B2BButton>
                    )}
                    {edp.flujoEstado === "aprobado_mandante" &&
                      !edp.facturado &&
                      sesion &&
                      ROLES_FACTURACION.includes(sesion.rolAplicacion) && (
                        <B2BButton
                          onClick={() => setEdpAFacturar(edp)}
                          style={{
                            display: "flex",
                            alignItems: "center",
                            gap: 5,
                            background: "var(--ink)",
                            border: "none",
                            borderRadius: 6,
                            padding: "5px 10px",
                            fontSize: 11,
                            fontWeight: 600,
                            color: "var(--text-inverse)",
                            cursor: "pointer",
                          }}
                        >
                          <FileText size={11} />
                          Facturar
                        </B2BButton>
                      )}
                  </div>
                </div>
                <div
                  className="grid grid-cols-1 @4xl:grid-cols-[minmax(0,1fr)_auto] px-4 @md:px-5"
                  style={{
                    paddingTop: 14,
                    paddingBottom: 14,
                    gap: 20,
                    alignItems: "center",
                  }}
                >
                  <div
                    style={{
                      display: "flex",
                      gap: 20,
                      flexWrap: "wrap",
                      minWidth: 0,
                    }}
                  >
                    {[
                      {
                        label: "Neto",
                        value: fmt(edp.montoNetoCobrado || 0),
                        color: "var(--text-primary)",
                      },
                      {
                        label: "IVA 19%",
                        value: fmt(edp.montoIvaCobrado || 0),
                        color: "var(--status-warning)",
                      },
                      {
                        label: "Retención",
                        value: `−${fmt(edp.montoRetencionGarantia || 0)}`,
                        color: "var(--status-error)",
                      },
                      {
                        label: "Líquido",
                        value: fmt(edp.montoLiquidoAPagar || 0),
                        color: "var(--status-success)",
                      },
                    ].map(({ label, value, color }) => (
                      <div key={label}>
                        <div
                          style={{
                            fontSize: 9.5,
                            color: "var(--text-muted)",
                            fontWeight: 700,
                            textTransform: "uppercase",
                          }}
                        >
                          {label}
                        </div>
                        <div
                          style={{
                            fontSize: 14,
                            fontWeight: 700,
                            fontFamily: "var(--font-mono)",
                            color,
                            whiteSpace: "nowrap",
                            fontVariantNumeric: "tabular-nums",
                          }}
                        >
                          {value}
                        </div>
                      </div>
                    ))}
                    <div>
                      <div
                        style={{
                          fontSize: 9.5,
                          color: "var(--text-muted)",
                          fontWeight: 700,
                          textTransform: "uppercase",
                        }}
                      >
                        Avance
                      </div>
                      <div
                        style={{
                          fontSize: 14,
                          fontWeight: 700,
                          fontFamily: "var(--font-mono)",
                          color: "var(--primary)",
                        }}
                      >
                        {edp.porcentajeAvanceAcumulado}%
                      </div>
                    </div>
                    {(edp.montoRetencionGarantia || 0) > 0 && (
                      <div style={{ minWidth: 0 }}>
                        <div
                          style={{
                            fontSize: 9.5,
                            color: "var(--text-muted)",
                            fontWeight: 700,
                            textTransform: "uppercase",
                          }}
                        >
                          Retención garantía
                        </div>
                        <div
                          style={{
                            fontSize: 12,
                            fontWeight: 700,
                            color: edp.retencionDevuelta
                              ? "var(--status-success)"
                              : "var(--status-warning)",
                          }}
                        >
                          {edp.retencionDevuelta
                            ? `Devuelta${
                                edp.fechaDevolucionRetencion
                                  ? ` · ${formatFechaCL(edp.fechaDevolucionRetencion)}`
                                  : ""
                              }`
                            : "Pendiente de devolución"}
                        </div>
                        {puedeFacturar &&
                          puedeRegistrarDevolucionRetencion(edp) && (
                            <B2BButton
                              variant="outline"
                              tamano="sm"
                              icon={Undo2}
                              onClick={() => abrirDevolucion(edp)}
                              style={{ marginTop: 6 }}
                            >
                              Registrar devolución
                            </B2BButton>
                          )}
                      </div>
                    )}
                    <div
                      style={{
                        display: "flex",
                        alignItems: "center",
                        gap: 4,
                        fontSize: 11,
                        color: "var(--text-muted)",
                      }}
                    >
                      <Calendar size={10} />
                      Corte: {edp.fechaCorte}
                    </div>
                  </div>
                  {flujo === "anulado" ? (
                    <div
                      className="min-w-0"
                      style={{ fontSize: 11, color: "var(--text-muted)", overflowWrap: "anywhere" }}
                    >
                      <span style={{ fontWeight: 700 }}>Anulado</span>
                      {edp.anuladoEn ? ` el ${formatFechaCL(edp.anuladoEn.slice(0, 10))}` : ""}
                      {edp.motivoAnulacion ? ` · ${edp.motivoAnulacion}` : ""}
                      <div style={{ marginTop: 2 }}>No suma en los totales ni bloquea el siguiente EDP.</div>
                    </div>
                  ) : (
                    <div className="max-w-full overflow-x-auto">
                      <EdpTimeline edp={edp} />
                    </div>
                  )}
                </div>
              </motion.div>
            );
          })}
        </div>
      )}

      <AnimatePresence>
        {showModal && (
          <>
            <motion.div
              key="ov"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setShowModal(false)}
              style={{
                position: "fixed",
                inset: 0,
                background: "rgba(0,0,0,0.5)",
                zIndex: 999,
              }}
            />
            <motion.div
              key="pnl"
              initial={{ opacity: 0, x: "100%" }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: "100%" }}
              transition={{ type: "spring", damping: 30, stiffness: 300 }}
              className="w-full sm:w-[520px]"
              style={{
                position: "fixed",
                top: 0,
                right: 0,
                bottom: 0,
                background: "var(--bg-surface)",
                borderLeft: "1px solid var(--border-subtle)",
                zIndex: 1000,
                display: "flex",
                flexDirection: "column",
              }}
            >
              <div
                style={{
                  padding: "20px 24px",
                  borderBottom: "1px solid var(--border-subtle)",
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                  gap: 12,
                  flexShrink: 0,
                }}
              >
                <div style={{ minWidth: 0 }}>
                  <h2
                    style={{
                      margin: 0,
                      fontSize: 16,
                      fontWeight: 700,
                      color: "var(--text-primary)",
                      fontFamily: "var(--font-display)",
                    }}
                  >
                    Nuevo Estado de Pago
                  </h2>
                  <p
                    style={{
                      margin: "3px 0 0",
                      fontSize: 11,
                      color: "var(--text-muted)",
                    }}
                  >
                    IVA y retención calculados automáticamente
                  </p>
                </div>
                <B2BButton
                  onClick={() => setShowModal(false)}
                  tamano="icono"
                  style={{
                    background: "transparent",
                    border: "none",
                    cursor: "pointer",
                    color: "var(--text-muted)",
                  }}
                >
                  <X size={18} />
                </B2BButton>
              </div>
              <form
                onSubmit={handleSave}
                style={{
                  flex: 1,
                  overflowY: "auto",
                  padding: "20px 24px",
                  display: "flex",
                  flexDirection: "column",
                  gap: 18,
                }}
              >
                <div>
                  <p
                    style={{
                      ...labelSt,
                      fontSize: 9.5,
                      marginBottom: 12,
                      color: "var(--primary)",
                    }}
                  >
                    ● Identificación
                  </p>
                  <div
                    className="grid grid-cols-1 sm:grid-cols-2"
                    style={{
                      gap: 12,
                    }}
                  >
                    <div className="sm:col-span-2">
                      <label htmlFor="estados-pago-view-nombre-descripcion" style={labelSt}>Nombre / descripción</label>
                      <input id="estados-pago-view-nombre-descripcion"
                        name="nombreCorto"
                        value={form.nombreCorto}
                        onChange={handleChange}
                        placeholder={`EDP N° ${siguienteSugerido}`}
                        style={inputSt}
                      />
                    </div>
                    <div>
                      <label htmlFor="estados-pago-view-fecha-de-corte" style={labelSt}>Fecha de corte</label>
                      <input id="estados-pago-view-fecha-de-corte"
                        type="date"
                        name="fechaCorte"
                        value={form.fechaCorte}
                        onChange={handleChange}
                        required
                        style={inputSt}
                      />
                    </div>
                    <div>
                      <label htmlFor="estados-pago-view-fecha-de-emision" style={labelSt}>Fecha de emisión</label>
                      <input id="estados-pago-view-fecha-de-emision"
                        type="date"
                        name="fechaEmision"
                        value={form.fechaEmision}
                        onChange={handleChange}
                        required
                        style={inputSt}
                      />
                    </div>
                    <div className="sm:col-span-2">
                      <label htmlFor="estados-pago-view-id-mandante-para-cxc-automatica" style={labelSt}>
                        ID Mandante (para CxC automática)
                      </label>
                      <input id="estados-pago-view-id-mandante-para-cxc-automatica"
                        name="mandanteId"
                        value={form.mandanteId}
                        onChange={handleChange}
                        placeholder="mandante_001 (opcional)"
                        style={inputSt}
                      />
                    </div>
                  </div>
                </div>
                <div>
                  <p
                    style={{
                      ...labelSt,
                      fontSize: 9.5,
                      marginBottom: 12,
                      color: "var(--primary)",
                    }}
                  >
                    ● Financiero
                  </p>
                  <div
                    className="grid grid-cols-1 sm:grid-cols-2"
                    style={{
                      gap: 12,
                    }}
                  >
                    <div>
                      <label htmlFor="estados-pago-view-avance-acumulado" style={labelSt}>% Avance acumulado</label>
                      <input id="estados-pago-view-avance-acumulado"
                        type="number"
                        name="porcentajeAvanceAcumulado"
                        value={form.porcentajeAvanceAcumulado}
                        onChange={handleChange}
                        min={0}
                        max={100}
                        step={0.1}
                        required
                        style={inputSt}
                      />
                    </div>
                    <div>
                      <label htmlFor="estados-pago-view-retencion-garantia" style={labelSt}>% Retención garantía</label>
                      <input id="estados-pago-view-retencion-garantia"
                        type="number"
                        name="porcentajeRetencionGarantia"
                        value={form.porcentajeRetencionGarantia ?? ""}
                        onChange={handleChange}
                        min={0}
                        max={100}
                        step={0.1}
                        required
                        placeholder="Pactada en el contrato"
                        style={inputSt}
                      />
                    </div>
                    <div className="sm:col-span-2">
                      <label htmlFor="estados-pago-view-monto-neto-cobrado" style={labelSt}>Monto neto cobrado ($)</label>
                      <input id="estados-pago-view-monto-neto-cobrado"
                        type="number"
                        name="montoNetoCobrado"
                        value={form.montoNetoCobrado}
                        onChange={handleChange}
                        min={0}
                        step={100000}
                        required
                        style={inputSt}
                      />
                    </div>
                  </div>
                </div>
                {form.montoNetoCobrado > 0 && (
                  <div
                    style={{
                      background: "var(--bg-base)",
                      borderRadius: 10,
                      padding: 14,
                      border: "1px solid var(--border-subtle)",
                    }}
                  >
                    {[
                      {
                        label: "Neto",
                        value: fmt(form.montoNetoCobrado),
                        color: "var(--text-primary)",
                      },
                      {
                        label: "IVA 19%",
                        value: `+${fmt(iva)}`,
                        color: "var(--status-warning)",
                      },
                      {
                        label: `Retención ${form.porcentajeRetencionGarantia}%`,
                        value: `−${fmt(retencion)}`,
                        color: "var(--status-error)",
                      },
                    ].map(({ label, value, color }) => (
                      <div
                        key={label}
                        style={{
                          display: "flex",
                          justifyContent: "space-between",
                          gap: 12,
                          marginBottom: 5,
                        }}
                      >
                        <span
                          style={{
                            fontSize: 12,
                            color: "var(--text-secondary)",
                          }}
                        >
                          {label}
                        </span>
                        <span
                          style={{
                            fontSize: 12,
                            fontFamily: "var(--font-mono)",
                            fontWeight: 600,
                            color,
                            whiteSpace: "nowrap",
                            fontVariantNumeric: "tabular-nums",
                          }}
                        >
                          {value}
                        </span>
                      </div>
                    ))}
                    <div
                      style={{
                        borderTop: "1px solid var(--border-subtle)",
                        paddingTop: 8,
                        display: "flex",
                        justifyContent: "space-between",
                        gap: 12,
                      }}
                    >
                      <span
                        style={{
                          fontSize: 14,
                          fontWeight: 700,
                          color: "var(--text-primary)",
                        }}
                      >
                        Líquido
                      </span>
                      <span
                        style={{
                          fontSize: 16,
                          fontWeight: 800,
                          fontFamily: "var(--font-mono)",
                          color: "var(--status-success)",
                          whiteSpace: "nowrap",
                          fontVariantNumeric: "tabular-nums",
                        }}
                      >
                        {fmt(liquido)}
                      </span>
                    </div>
                  </div>
                )}
                <div
                  style={{
                    display: "flex",
                    flexWrap: "wrap",
                    justifyContent: "flex-end",
                    gap: 10,
                    paddingTop: 8,
                    borderTop: "1px solid var(--border-subtle)",
                    marginTop: "auto",
                  }}
                >
                  <B2BButton
                    type="button"
                    onClick={() => setShowModal(false)}
                    style={{
                      background: "transparent",
                      color: "var(--text-secondary)",
                      border: "1px solid var(--border-default)",
                      borderRadius: 8,
                      padding: "9px 16px",
                      fontSize: 13,
                      fontWeight: 600,
                      cursor: "pointer",
                    }}
                  >
                    Cancelar
                  </B2BButton>
                  <B2BButton
                    type="submit"
                    disabled={saving}
                    style={{
                      background: saving
                        ? "var(--text-muted)"
                        : "var(--primary)",
                      color: "var(--text-inverse)",
                      border: "none",
                      borderRadius: 8,
                      padding: "9px 16px",
                      fontSize: 13,
                      fontWeight: 700,
                      cursor: saving ? "not-allowed" : "pointer",
                    }}
                  >
                    {saving ? "Guardando…" : "Crear EDP"}
                  </B2BButton>
                </div>
              </form>
            </motion.div>
          </>
        )}
      </AnimatePresence>
      {edpADevolver && (
        <B2BModal
          abierto
          onCerrar={() => {
            if (!devolviendo) setEdpADevolver(null);
          }}
          titulo={`Registrar devolución de retención — EDP N° ${edpADevolver.numeroEdp}`}
          descripcion="Solo se registra el hecho: ObraPro no genera el acta de recepción ni libera la garantía ante el mandante."
          tamano="sm"
          cerrarAlClicFuera={!devolviendo}
          pie={
            <>
              <B2BButton
                variant="ghost"
                tamano="md"
                onClick={() => setEdpADevolver(null)}
                disabled={devolviendo}
              >
                Cancelar
              </B2BButton>
              <B2BButton
                variant="primary"
                tamano="md"
                icon={Undo2}
                cargando={devolviendo}
                disabled={devolviendo}
                onClick={() => void registrarDevolucion()}
              >
                Registrar devolución
              </B2BButton>
            </>
          }
        >
          <div className="space-y-4">
            <div
              style={{
                padding: 12,
                border: "1px solid var(--border-subtle)",
                background: "var(--bg-elevated)",
                borderRadius: 8,
              }}
            >
              <div style={{ fontSize: 10, color: "var(--text-muted)", fontWeight: 700, textTransform: "uppercase" }}>
                Monto retenido
              </div>
              <div
                style={{
                  fontFamily: "var(--font-mono)",
                  fontSize: 20,
                  fontWeight: 700,
                  color: "var(--status-warning)",
                  fontVariantNumeric: "tabular-nums",
                }}
              >
                {fmt(edpADevolver.montoRetencionGarantia || 0)}
              </div>
              <div style={{ fontSize: 11, color: "var(--text-muted)", marginTop: 4 }}>
                {edpADevolver.porcentajeRetencionGarantia}% del neto · EDP N° {edpADevolver.numeroEdp}
              </div>
            </div>

            <div>
              <label htmlFor="fecha-devolucion-retencion" style={labelSt}>
                Fecha de devolución
              </label>
              <input
                id="fecha-devolucion-retencion"
                type="date"
                value={fechaDevolucion}
                onChange={(e) => setFechaDevolucion(e.target.value)}
                style={inputSt}
                disabled={devolviendo}
              />
            </div>

            <p style={{ fontSize: 12, color: "var(--text-secondary)", margin: 0, lineHeight: 1.5 }}>
              Confirma que la retención fue devuelta y que existe respaldo documental
              (acta de recepción, finiquito o liberación de garantía). Si no tienes el
              respaldo, deja la retención como pendiente.
            </p>
          </div>
        </B2BModal>
      )}
      {edpAAnular && (
        <B2BModal
          abierto
          onCerrar={() => {
            if (!anulando) setEdpAAnular(null);
          }}
          titulo={`Anular EDP N° ${edpAAnular.numeroEdp}`}
          descripcion="El estado de pago no se borra: queda en la lista como anulado, con tu nombre, la fecha y el motivo. No suma en los totales y deja crear el EDP correcto."
          icono={Ban}
          tamano="sm"
          cerrarAlClicFuera={!anulando}
          pie={
            <>
              <B2BButton
                variant="ghost"
                tamano="md"
                onClick={() => setEdpAAnular(null)}
                disabled={anulando}
              >
                Cancelar
              </B2BButton>
              <B2BButton
                variant="peligro"
                tamano="md"
                icon={Ban}
                cargando={anulando}
                disabled={anulando || !motivoAnulacionValido}
                onClick={() => void anularEdp()}
              >
                Anular EDP
              </B2BButton>
            </>
          }
        >
          <div className="space-y-4">
            <div
              style={{
                padding: 12,
                border: "1px solid var(--border-subtle)",
                background: "var(--bg-elevated)",
                borderRadius: 8,
                fontSize: 12,
                color: "var(--text-secondary)",
              }}
            >
              <div style={{ fontWeight: 700, color: "var(--text-primary)", overflowWrap: "anywhere" }}>
                {edpAAnular.nombreCorto}
              </div>
              <div style={{ marginTop: 4, fontFamily: "var(--font-mono)", fontVariantNumeric: "tabular-nums" }}>
                Neto {fmt(edpAAnular.montoNetoCobrado || 0)} · Corte {edpAAnular.fechaCorte}
              </div>
            </div>

            <div>
              <label htmlFor="motivo-anulacion-edp" style={labelSt}>
                Motivo de la anulación
              </label>
              <textarea
                id="motivo-anulacion-edp"
                value={motivoAnulacion}
                onChange={(e) => setMotivoAnulacion(e.target.value)}
                maxLength={MOTIVO_ANULACION_MAX}
                rows={4}
                placeholder="Ej.: se creó con la fecha de corte equivocada."
                style={{ ...inputSt, resize: "vertical", minHeight: 88 }}
                disabled={anulando}
              />
              <div style={{ marginTop: 4, fontSize: 10, color: "var(--text-muted)" }}>
                Entre {MOTIVO_ANULACION_MIN} y {MOTIVO_ANULACION_MAX} caracteres ({motivoAnulacionLimpio.length}).
              </div>
            </div>

            {errorAnulacion && (
              <p role="alert" style={{ fontSize: 12, color: "var(--status-error)", margin: 0, lineHeight: 1.5 }}>
                {errorAnulacion}
              </p>
            )}

            <p style={{ fontSize: 12, color: "var(--text-secondary)", margin: 0, lineHeight: 1.5 }}>
              Solo se anulan EDP en Borrador o Enviado. Si el mandante ya lo aprobó o se
              facturó, se corrige con una nota de crédito.
            </p>
          </div>
        </B2BModal>
      )}
      {edpAFacturar && (
        <ModalFacturarEdp
          abierto={!!edpAFacturar}
          onCerrar={() => setEdpAFacturar(null)}
          edp={edpAFacturar}
          projectId={projectId}
          onFacturaGenerada={(num) => {
            setEdps(p => p.map(e => e.id === edpAFacturar!.id ? { ...e, facturado: true, flujoEstado: "facturado" as const } : e));
            toast.success(`Borrador N°${num} creado en Facturación.`);
          }}
        />
      )}
    </div>
  );
}
