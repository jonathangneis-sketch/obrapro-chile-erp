"use client";

import { motion, AnimatePresence } from "framer-motion";
import { X, ScrollText, Save, AlertCircle, Loader2 } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { createPortal } from "react-dom";
import { toast } from "sonner";
import { RRHHDocumentosRepository } from "@/lib/repositories/RRHHDocumentosRepository";
import type { Trabajador, Finiquito } from "@/types/rrhh";
import { Timestamp } from "firebase/firestore";
import {
  calcularFiniquitoSugerido,
  CAUSALES_CON_INDEMNIZACION,
  CAUSALES_CON_AVISO_PREVIO,
  CAUSAL_FINIQUITO_LABELS,
  plazoCartaAviso,
} from "@/lib/domain/hr/finiquitoCalculos";
import {
  indicadoresEconomicosService,
  esIndicadorDeRespaldo,
} from "@/lib/services/indicadoresEconomicosService";
import { AvisoIndicadoresRespaldo } from "@/components/rrhh/AvisoIndicadoresRespaldo";
import { formatCLP } from "@/lib/utils/formatoMoneda";
import { fechaISOLocal } from "@/lib/utils/fechaChile";

const CAUSALES: { value: Finiquito["causal"]; label: string }[] = (
  Object.entries(CAUSAL_FINIQUITO_LABELS) as [Finiquito["causal"], string][]
)
  // "160" sin numeral queda solo para leer finiquitos antiguos: los nuevos deben indicar el numeral.
  .filter(([value]) => value !== "160")
  .map(([value, label]) => ({ value, label }));

interface Props {
  isOpen: boolean;
  organizationId: string | undefined;
  onClose: () => void;
  onSaved: () => void;
}

export default function FiniquitoFormModal({
  isOpen,
  organizationId,
  onClose,
  onSaved,
}: Props) {
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);

  const [trabajadores, setTrabajadores] = useState<Trabajador[]>([]);
  const [loadingTrabajadores, setLoadingTrabajadores] = useState(false);
  const [valorUF, setValorUF] = useState<number | null>(null);
  /** true si la UF vino del respaldo local (o no hubo dato) y no del cron diario. */
  const [indicadoresEnRespaldo, setIndicadoresEnRespaldo] = useState(false);
  const [saving, setSaving] = useState(false);

  const [trabajadorId, setTrabajadorId] = useState("");
  const [causal, setCausal] = useState<Finiquito["causal"]>("161");
  // Si el usuario elige la causal a mano, dejamos de sugerírsela automáticamente.
  const [causalElegidaManualmente, setCausalElegidaManualmente] =
    useState(false);
  const [fechaTermino, setFechaTermino] = useState("");
  /** Última remuneración mensual del Art. 172 (opcional). Vacío = se usa el sueldo base y se avisa. */
  const [remuneracionArt172, setRemuneracionArt172] = useState("");

  // Montos SUGERIDOS por el motor de cálculo, editables — un finiquito real
  // puede incluir negociación u otros ajustes que la fórmula no cubre.
  const [indemnizacion, setIndemnizacion] = useState(0);
  const [obraFaena, setObraFaena] = useState(0);
  const [aviso, setAviso] = useState(0);
  /** Días hábiles de feriado de períodos anteriores aún no tomados (se pagan junto al proporcional). */
  const [feriadoPendiente, setFeriadoPendiente] = useState("");
  const [feriado, setFeriado] = useState(0);
  const [pagosPendientes, setPagosPendientes] = useState<
    Array<{ concepto: string; monto: string }>
  >([]);
  const [
    diasCompensacionHorasExtraPendientes,
    setDiasCompensacionHorasExtraPendientes,
  ] = useState("");
  const [
    montoCompensacionHorasExtraPendientes,
    setMontoCompensacionHorasExtraPendientes,
  ] = useState("");
  const [reservaDerechosTexto, setReservaDerechosTexto] = useState("");
  const [baseSugerida, setBaseSugerida] = useState<
    "art172" | "solo_sueldo_base"
  >("solo_sueldo_base");

  useEffect(() => {
    if (!isOpen || !organizationId) return;
    setLoadingTrabajadores(true);
    RRHHDocumentosRepository.listTrabajadoresActivos(organizationId)
      .then(setTrabajadores)
      .catch((err) => {
        console.error("Error cargando trabajadores:", err);
        toast.error("No se pudo cargar la lista de trabajadores activos.");
      })
      .finally(() => setLoadingTrabajadores(false));
  }, [isOpen, organizationId]);

  // UF del PERÍODO de término (fechaTermino), no la de "hoy" cuando se abre
  // el modal — un finiquito muchas veces se registra días o semanas después
  // de la fecha real de término. Mientras no se elija fecha, usa la UF de
  // hoy como valor de partida razonable.
  useEffect(() => {
    if (!isOpen) return;
    let cancelado = false;
    const periodo = fechaTermino ? fechaTermino.slice(0, 7) : null;
    const promesa = periodo
      ? indicadoresEconomicosService.getDelPeriodoOFallback(periodo)
      : indicadoresEconomicosService.getHoy();
    promesa
      .then((ind) => {
        if (cancelado) return;
        if (ind) setValorUF(ind.uf || null);
        // Sin indicador del todo se trata igual que un respaldo: la UF no es
        // confiable y el tope del Art. 172 no se puede aplicar.
        setIndicadoresEnRespaldo(!ind || esIndicadorDeRespaldo(ind.fuente));
      })
      .catch((err) => console.error("Error obteniendo valor UF:", err));
    return () => {
      cancelado = true;
    };
  }, [isOpen, fechaTermino]);

  const trabajador = useMemo(
    () => trabajadores.find((t) => t.id === trabajadorId) ?? null,
    [trabajadores, trabajadorId],
  );

  /**
   * Sugerencia automática de causal para contratos por obra o faena: la 159
   * N°5 (conclusión del trabajo/servicio que dio origen al contrato) es la
   * causal natural de término al terminar la obra, y antes ni existía como
   * opción. Se calcula DERIVADA en cada render (no en un efecto que llama
   * `setCausal`) para no disparar un render en cascada — solo se sugiere
   * mientras el usuario no haya elegido una causal a mano, nunca se le pisa
   * una elección explícita.
   */
  const causalEfectiva: Finiquito["causal"] =
    !causalElegidaManualmente && trabajador?.tipoContrato === "por_faena"
      ? "159_5"
      : causal;

  const tieneDerechoIndemnizacion =
    CAUSALES_CON_INDEMNIZACION.includes(causalEfectiva);
  const tieneAvisoPrevio = CAUSALES_CON_AVISO_PREVIO.includes(causalEfectiva);
  const esObraFaena =
    causalEfectiva === "159_5" && trabajador?.tipoContrato === "por_faena";
  const carta = plazoCartaAviso(causalEfectiva);

  // Recalcula los montos sugeridos cuando cambian trabajador/causal/fecha.
  // Mismo motor (`calcularFiniquitoSugerido`) que usa el finiquito masivo por
  // cierre de obra — un trabajador nunca debe obtener un monto distinto según
  // por dónde se calcule.
  useEffect(() => {
    if (!trabajador || !fechaTermino) {
      setIndemnizacion(0);
      setObraFaena(0);
      setAviso(0);
      setFeriado(0);
      return;
    }
    const sugerido = calcularFiniquitoSugerido({
      sueldoBase: trabajador.sueldoBase,
      fechaIngreso: trabajador.fechaIngreso.toDate(),
      fechaTermino: new Date(`${fechaTermino}T00:00:00`),
      causal: causalEfectiva,
      valorUF,
      remuneracionMensualArt172:
        Number(remuneracionArt172) > 0 ? Number(remuneracionArt172) : undefined,
      tipoContrato: trabajador.tipoContrato,
      diasFeriadoPendientes:
        Number(feriadoPendiente) > 0 ? Number(feriadoPendiente) : 0,
    });
    setBaseSugerida(sugerido.baseUsada);
    setIndemnizacion(sugerido.indemnizacion);
    setObraFaena(sugerido.indemnizacionObraFaena);
    setAviso(sugerido.aviso);
    setFeriado(sugerido.feriado);
  }, [
    trabajador,
    causalEfectiva,
    fechaTermino,
    valorUF,
    remuneracionArt172,
    feriadoPendiente,
  ]);

  const pagosPendientesNormalizados = pagosPendientes
    .map((pago) => ({
      concepto: pago.concepto.trim(),
      monto: Number(pago.monto),
    }))
    .filter(
      (pago) => pago.concepto && Number.isFinite(pago.monto) && pago.monto > 0,
    );
  const diasCompensacion = Number(diasCompensacionHorasExtraPendientes) || 0;
  const montoCompensacion = Number(montoCompensacionHorasExtraPendientes) || 0;
  const total =
    indemnizacion +
    obraFaena +
    aviso +
    feriado +
    pagosPendientesNormalizados.reduce((suma, pago) => suma + pago.monto, 0) +
    montoCompensacion;

  const fechaIngresoISO = trabajador
    ? fechaISOLocal(trabajador.fechaIngreso.toDate())
    : null;
  const terminoAntesDeIngreso = Boolean(
    fechaIngresoISO && fechaTermino && fechaTermino < fechaIngresoISO,
  );

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!organizationId || !trabajadorId || !fechaTermino) {
      toast.error("Selecciona el trabajador y la fecha de término.");
      return;
    }
    if (terminoAntesDeIngreso) {
      toast.error(
        "La fecha de término no puede ser anterior a la fecha de ingreso del trabajador.",
      );
      return;
    }
    if (
      [indemnizacion, obraFaena, aviso, feriado].some(
        (n) => !Number.isFinite(n) || n < 0,
      )
    ) {
      toast.error("Los montos no pueden ser negativos.");
      return;
    }
    const filaPendienteIncompleta = pagosPendientes.some((pago) => {
      const tieneConcepto = pago.concepto.trim().length > 0;
      const tieneMonto = pago.monto.trim().length > 0;
      return (
        tieneConcepto !== tieneMonto ||
        (tieneMonto &&
          (!Number.isFinite(Number(pago.monto)) || Number(pago.monto) <= 0))
      );
    });
    if (filaPendienteIncompleta) {
      toast.error(
        "Completa el concepto y un monto mayor que cero para cada pago pendiente.",
      );
      return;
    }
    const hayCompensacionExtra =
      diasCompensacionHorasExtraPendientes.trim() !== "" ||
      montoCompensacionHorasExtraPendientes.trim() !== "";
    if (
      hayCompensacionExtra &&
      (!Number.isFinite(diasCompensacion) ||
        diasCompensacion <= 0 ||
        !Number.isFinite(montoCompensacion) ||
        montoCompensacion <= 0)
    ) {
      toast.error(
        "Para pagar días pendientes de compensación, indica tanto los días como su monto.",
      );
      return;
    }
    setSaving(true);
    try {
      const data: Omit<Finiquito, "id" | "organizationId"> = {
        trabajadorId,
        causal: causalEfectiva,
        fechaTermino: Timestamp.fromDate(new Date(`${fechaTermino}T00:00:00`)),
        indemnizacion,
        indemnizacionObraFaena: obraFaena,
        aviso,
        feriado,
        ...(pagosPendientesNormalizados.length > 0
          ? { pagosPendientes: pagosPendientesNormalizados }
          : {}),
        ...(hayCompensacionExtra
          ? {
              diasCompensacionHorasExtraPendientes: diasCompensacion,
              montoCompensacionHorasExtraPendientes: montoCompensacion,
            }
          : {}),
        ...(reservaDerechosTexto.trim()
          ? {
              reservaDerechos: reservaDerechosTexto
                .split("\n")
                .map((concepto) => concepto.trim())
                .filter(Boolean),
            }
          : {}),
        total,
        firmado: false,
        // Snapshot del cálculo (DATA_MODEL: documento legal inmutable).
        ...(trabajador
          ? {
              trabajadorNombre:
                `${trabajador.nombres} ${trabajador.apellidos}`.trim(),
              trabajadorRut: trabajador.rut,
              sueldoBaseSnapshot: trabajador.sueldoBase,
              fechaIngresoSnapshot: fechaIngresoISO ?? undefined,
              valorUFSnapshot: valorUF,
            }
          : {}),
      };
      await RRHHDocumentosRepository.crearFiniquito(
        organizationId,
        trabajadorId,
        data,
      );
      toast.success(
        `Finiquito de ${trabajador?.nombres} ${trabajador?.apellidos} calculado. El trabajador quedó marcado como inactivo.`,
      );
      setTrabajadorId("");
      setFechaTermino("");
      setCausalElegidaManualmente(false);
      setRemuneracionArt172("");
      setFeriadoPendiente("");
      setPagosPendientes([]);
      setDiasCompensacionHorasExtraPendientes("");
      setMontoCompensacionHorasExtraPendientes("");
      setReservaDerechosTexto("");
      onSaved();
      onClose();
    } catch (error) {
      console.error("Error guardando finiquito:", error);
      toast.error(
        error instanceof Error && error.message.startsWith("Ya existe")
          ? error.message
          : "No se pudo guardar el finiquito. Revisa los datos e inténtalo de nuevo.",
      );
    } finally {
      setSaving(false);
    }
  };

  if (!mounted) return null;

  return createPortal(
    <AnimatePresence>
      {isOpen && (
        <div className="fixed inset-0 z-[200] flex items-center justify-center p-4 sm:p-6 lg:p-8">
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="absolute inset-0 bg-[color-mix(in_srgb,var(--ink)_60%,transparent)] backdrop-blur-md"
          />
          <motion.div
            initial={{ opacity: 0, scale: 0.95, y: 20 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95, y: 20 }}
            transition={{
              type: "spring",
              damping: 30,
              stiffness: 400,
              mass: 0.8,
            }}
            className="relative w-full max-w-2xl max-h-[90dvh] bg-[var(--bg-surface)] rounded-none shadow-2xl border border-[var(--border-subtle)] flex flex-col overflow-hidden"
          >
            <div className="flex items-center justify-between gap-3 px-4 py-4 sm:px-8 sm:py-6 bg-[var(--bg-elevated)] border-b border-[var(--border-subtle)]">
              <div className="flex items-center gap-4 min-w-0">
                <div className="w-12 h-12 shrink-0 rounded-2xl bg-[var(--primary)]/10 text-[var(--primary)] flex items-center justify-center border border-[var(--primary)]/20">
                  <ScrollText size={22} strokeWidth={2.5} />
                </div>
                <div className="min-w-0">
                  <h2 className="text-xl font-black font-sora tracking-tight text-[var(--text-primary)]">
                    Calcular Finiquito
                  </h2>
                  <p className="text-[13px] font-medium text-[var(--text-secondary)] mt-0.5">
                    Código del Trabajo Arts. 159–163, 172, 73
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={onClose}
                className="shrink-0 p-2.5 text-[var(--text-muted)] hover:text-[var(--status-error)] hover:bg-[color-mix(in_srgb,var(--status-error)_10%,transparent)] rounded-xl transition-all"
              >
                <X size={20} />
              </button>
            </div>

            <form
              onSubmit={handleSave}
              className="flex-1 overflow-y-auto flex flex-col"
            >
              <div className="p-4 sm:p-8 space-y-6">
                {indicadoresEnRespaldo && (
                  <AvisoIndicadoresRespaldo
                    periodo={fechaTermino ? fechaTermino.slice(0, 7) : null}
                  />
                )}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                  <div className="space-y-2 md:col-span-2">
                    <label className="text-[12px] font-bold text-[var(--text-secondary)]">
                      Trabajador
                    </label>
                    <select
                      required
                      value={trabajadorId}
                      onChange={(e) => setTrabajadorId(e.target.value)}
                      disabled={loadingTrabajadores}
                      className="w-full bg-[var(--bg-base)] border border-[var(--border-subtle)] rounded-xl px-4 py-2.5 text-[14px] font-medium focus:outline-none focus:border-[var(--primary)] focus:ring-2 focus:ring-[var(--primary)]/20 transition-all disabled:opacity-50"
                    >
                      <option value="">
                        {loadingTrabajadores
                          ? "Cargando trabajadores activos…"
                          : "Seleccionar trabajador…"}
                      </option>
                      {trabajadores.map((t) => (
                        <option key={t.id} value={t.id}>
                          {t.rut} — {t.nombres} {t.apellidos}
                        </option>
                      ))}
                    </select>
                    {!loadingTrabajadores && trabajadores.length === 0 && (
                      <p className="text-[11px] text-[var(--status-warning)] mt-1">
                        No hay trabajadores activos registrados todavía.
                      </p>
                    )}
                  </div>

                  <div className="space-y-2">
                    <label className="text-[12px] font-bold text-[var(--text-secondary)]">
                      Causal de Término
                    </label>
                    <select
                      value={causalEfectiva}
                      onChange={(e) => {
                        setCausalElegidaManualmente(true);
                        setCausal(e.target.value as Finiquito["causal"]);
                      }}
                      className="w-full bg-[var(--bg-base)] border border-[var(--border-subtle)] rounded-xl px-4 py-2.5 text-[13px] font-medium focus:outline-none focus:border-[var(--primary)] focus:ring-2 focus:ring-[var(--primary)]/20 transition-all"
                    >
                      {CAUSALES.map((c) => (
                        <option key={c.value} value={c.value}>
                          {c.label}
                        </option>
                      ))}
                    </select>
                    {trabajador?.tipoContrato === "por_faena" &&
                      causalEfectiva === "159_5" &&
                      !causalElegidaManualmente && (
                        <p className="text-[11px] text-[var(--primary)] mt-1">
                          Sugerida automáticamente: este trabajador tiene
                          contrato por obra o faena.
                        </p>
                      )}
                  </div>

                  <div className="space-y-2">
                    <label className="text-[12px] font-bold text-[var(--text-secondary)]">
                      Fecha de Término
                    </label>
                    <input
                      type="date"
                      required
                      value={fechaTermino}
                      onChange={(e) => setFechaTermino(e.target.value)}
                      className="w-full bg-[var(--bg-base)] border border-[var(--border-subtle)] rounded-xl px-4 py-2.5 text-[14px] font-medium focus:outline-none focus:border-[var(--primary)] focus:ring-2 focus:ring-[var(--primary)]/20 transition-all"
                    />
                    {terminoAntesDeIngreso && (
                      <p className="text-[11px] text-[var(--status-error)] mt-1">
                        Es anterior a la fecha de ingreso del trabajador.
                      </p>
                    )}
                  </div>
                </div>

                <div className="bg-[var(--bg-base)] border border-[var(--border-subtle)] rounded-2xl p-5 space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="text-[11px] font-extrabold uppercase tracking-[0.15em] text-[var(--text-secondary)]">
                      Montos sugeridos (editables)
                    </p>
                    {valorUF === null && (
                      <span className="text-[10px] text-[var(--status-warning)] flex items-center gap-1">
                        <Loader2 size={11} className="animate-spin" />{" "}
                        Obteniendo UF…
                      </span>
                    )}
                  </div>

                  {(tieneDerechoIndemnizacion ||
                    tieneAvisoPrevio ||
                    esObraFaena) && (
                    <div className="space-y-1.5">
                      <label className="text-[11px] font-bold text-[var(--text-secondary)]">
                        Última remuneración mensual, Art. 172 (opcional)
                      </label>
                      <input
                        type="number"
                        min={0}
                        value={remuneracionArt172}
                        placeholder={
                          trabajador
                            ? `Sueldo base: ${formatCLP(trabajador.sueldoBase)}`
                            : "Incluye gratificación y bonos mensuales"
                        }
                        onChange={(e) => setRemuneracionArt172(e.target.value)}
                        className="w-full bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-lg px-3 py-2 text-[13px] font-mono font-bold focus:outline-none focus:border-[var(--primary)]"
                      />
                      {baseSugerida === "solo_sueldo_base" &&
                        trabajador &&
                        fechaTermino && (
                          <p className="text-[11px] text-[var(--status-warning)]">
                            Las indemnizaciones se calcularon solo sobre el
                            sueldo base y pueden quedar subestimadas: el Art.
                            172 incluye gratificación y demás pagos mensuales
                            (excluye horas extra y beneficios esporádicos).
                            Ingresa esa remuneración para recalcular.
                          </p>
                        )}
                    </div>
                  )}

                  <div className="space-y-1.5">
                    <label className="text-[11px] font-bold text-[var(--text-secondary)]">
                      Feriado pendiente de años anteriores (días hábiles,
                      opcional)
                    </label>
                    <input
                      type="number"
                      min={0}
                      step="0.5"
                      value={feriadoPendiente}
                      placeholder="0"
                      onChange={(e) => setFeriadoPendiente(e.target.value)}
                      className="w-full bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-lg px-3 py-2 text-[13px] font-mono font-bold focus:outline-none focus:border-[var(--primary)]"
                    />
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div className="space-y-1.5">
                      <label className="text-[11px] font-bold text-[var(--text-secondary)]">
                        Indemnización años servicio
                      </label>
                      <input
                        type="number"
                        value={indemnizacion}
                        disabled={!tieneDerechoIndemnizacion}
                        onChange={(e) =>
                          setIndemnizacion(
                            Math.max(
                              0,
                              Math.round(Number(e.target.value) || 0),
                            ),
                          )
                        }
                        className="w-full bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-lg px-3 py-2 text-[13px] font-mono font-bold focus:outline-none focus:border-[var(--primary)] disabled:opacity-40"
                      />
                    </div>
                    <div className="space-y-1.5">
                      <label className="text-[11px] font-bold text-[var(--text-secondary)]">
                        Término de obra o faena (Ley 21.122)
                      </label>
                      <input
                        type="number"
                        value={obraFaena}
                        disabled={!esObraFaena}
                        onChange={(e) =>
                          setObraFaena(
                            Math.max(
                              0,
                              Math.round(Number(e.target.value) || 0),
                            ),
                          )
                        }
                        className="w-full bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-lg px-3 py-2 text-[13px] font-mono font-bold focus:outline-none focus:border-[var(--primary)] disabled:opacity-40"
                      />
                    </div>
                    <div className="space-y-1.5">
                      <label className="text-[11px] font-bold text-[var(--text-secondary)]">
                        Aviso previo
                      </label>
                      <input
                        type="number"
                        value={aviso}
                        disabled={!tieneAvisoPrevio}
                        onChange={(e) =>
                          setAviso(
                            Math.max(
                              0,
                              Math.round(Number(e.target.value) || 0),
                            ),
                          )
                        }
                        className="w-full bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-lg px-3 py-2 text-[13px] font-mono font-bold focus:outline-none focus:border-[var(--primary)] disabled:opacity-40"
                      />
                    </div>
                    <div className="space-y-1.5">
                      <label className="text-[11px] font-bold text-[var(--text-secondary)]">
                        Feriado (proporcional + pendiente)
                      </label>
                      <input
                        type="number"
                        value={feriado}
                        onChange={(e) =>
                          setFeriado(
                            Math.max(
                              0,
                              Math.round(Number(e.target.value) || 0),
                            ),
                          )
                        }
                        className="w-full bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-lg px-3 py-2 text-[13px] font-mono font-bold focus:outline-none focus:border-[var(--primary)]"
                      />
                    </div>
                  </div>

                  <div className="space-y-4 border-t border-[var(--border-subtle)] pt-4">
                    <div>
                      <p className="text-[11px] font-extrabold uppercase tracking-[0.12em] text-[var(--text-secondary)]">
                        Sumas pendientes al término · Arts. 63 bis y 177 inc. 3°
                        CT
                      </p>
                      <p className="mt-1 text-[11px] text-[var(--text-muted)]">
                        Lista cada remuneración u otra suma devengada que siga
                        pendiente de pago.
                      </p>
                    </div>
                    {pagosPendientes.map((pago, index) => (
                      <div
                        key={index}
                        className="grid grid-cols-1 sm:grid-cols-[1fr_180px_auto] gap-2"
                      >
                        <input
                          value={pago.concepto}
                          aria-label={`Concepto pendiente ${index + 1}`}
                          placeholder="Concepto (p. ej., remuneración pendiente)"
                          onChange={(e) =>
                            setPagosPendientes((prev) =>
                              prev.map((fila, i) =>
                                i === index
                                  ? { ...fila, concepto: e.target.value }
                                  : fila,
                              ),
                            )
                          }
                          className="min-w-0 bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-lg px-3 py-2 text-[12px] focus:outline-none focus:border-[var(--primary)]"
                        />
                        <input
                          type="number"
                          min={0}
                          step={1}
                          value={pago.monto}
                          aria-label={`Monto pendiente ${index + 1}`}
                          placeholder="Monto CLP"
                          onChange={(e) =>
                            setPagosPendientes((prev) =>
                              prev.map((fila, i) =>
                                i === index
                                  ? { ...fila, monto: e.target.value }
                                  : fila,
                              ),
                            )
                          }
                          className="bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-lg px-3 py-2 text-[12px] font-mono focus:outline-none focus:border-[var(--primary)]"
                        />
                        <button
                          type="button"
                          onClick={() =>
                            setPagosPendientes((prev) =>
                              prev.filter((_, i) => i !== index),
                            )
                          }
                          aria-label={`Quitar pago pendiente ${index + 1}`}
                          className="px-3 py-2 text-[11px] font-bold text-[var(--status-error)] border border-[var(--border-subtle)] rounded-lg"
                        >
                          Quitar
                        </button>
                      </div>
                    ))}
                    <button
                      type="button"
                      onClick={() =>
                        setPagosPendientes((prev) => [
                          ...prev,
                          { concepto: "", monto: "" },
                        ])
                      }
                      className="px-3 py-2 text-[11px] font-bold text-[var(--primary)] border border-[var(--border-subtle)] rounded-lg"
                    >
                      + Agregar pago pendiente
                    </button>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 border-t border-[var(--border-subtle)] pt-4">
                      <div className="space-y-1.5">
                        <label className="text-[11px] font-bold text-[var(--text-secondary)]">
                          Días pendientes de compensación de horas extra · Art.
                          32 inc. 4°
                        </label>
                        <input
                          type="number"
                          min={0}
                          step="0.5"
                          value={diasCompensacionHorasExtraPendientes}
                          onChange={(e) =>
                            setDiasCompensacionHorasExtraPendientes(
                              e.target.value,
                            )
                          }
                          className="w-full bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-lg px-3 py-2 text-[13px] font-mono font-bold focus:outline-none focus:border-[var(--primary)]"
                        />
                      </div>
                      <div className="space-y-1.5">
                        <label className="text-[11px] font-bold text-[var(--text-secondary)]">
                          Monto de esos días conforme al Art. 73 (CLP)
                        </label>
                        <input
                          type="number"
                          min={0}
                          step={1}
                          value={montoCompensacionHorasExtraPendientes}
                          onChange={(e) =>
                            setMontoCompensacionHorasExtraPendientes(
                              e.target.value,
                            )
                          }
                          className="w-full bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-lg px-3 py-2 text-[13px] font-mono font-bold focus:outline-none focus:border-[var(--primary)]"
                        />
                        <p className="text-[10.5px] leading-relaxed text-[var(--text-muted)]">
                          Ingresa el monto revisado por nómina; el sistema no
                          estima el valor diario.
                        </p>
                      </div>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-[var(--border-subtle)]">
                    <span className="text-[13px] font-bold text-[var(--text-primary)]">
                      Total a pagar
                    </span>
                    <span className="text-[20px] font-black font-mono text-[var(--status-success)] whitespace-nowrap tabular-nums">
                      {formatCLP(total)}
                    </span>
                  </div>
                </div>

                <div className="space-y-2">
                  <label
                    htmlFor="finiquito-reserva-derechos"
                    className="text-[12px] font-bold text-[var(--text-secondary)]"
                  >
                    Reserva de derechos formulada por el trabajador · Art. 177
                    CT
                  </label>
                  <textarea
                    id="finiquito-reserva-derechos"
                    value={reservaDerechosTexto}
                    onChange={(e) => setReservaDerechosTexto(e.target.value)}
                    rows={3}
                    placeholder="Transcribe literalmente los conceptos que el trabajador declara reservar, uno por línea."
                    className="w-full bg-[var(--bg-base)] border border-[var(--border-subtle)] rounded-xl px-4 py-3 text-[12px] focus:outline-none focus:border-[var(--primary)]"
                  />
                  <p className="text-[10.5px] leading-relaxed text-[var(--text-muted)]">
                    Los conceptos quedan guardados en este documento; dejarlo
                    vacío no agrega una reserva.
                  </p>
                </div>

                {carta.requiere && (
                  <div className="border border-[var(--status-warning)] bg-[color-mix(in_srgb,var(--status-warning)_8%,transparent)] p-4 flex items-start gap-3">
                    <AlertCircle
                      size={16}
                      className="text-[var(--status-warning)] shrink-0 mt-0.5"
                    />
                    <p className="text-[12px] text-[var(--text-secondary)] leading-relaxed">
                      <strong>Carta de aviso (Art. 162):</strong>{" "}
                      {carta.anticipacion30
                        ? "debe entregarse con 30 días de anticipación, o pagarse la indemnización sustitutiva del aviso previo."
                        : `debe entregarse personalmente o por carta certificada al domicilio del contrato dentro de ${carta.diasHabiles} días hábiles desde la separación, con copia a la Inspección del Trabajo.`}{" "}
                      Antes del despido hay que acreditar las cotizaciones
                      pagadas hasta el mes anterior: si hay deuda previsional,
                      el despido no termina el contrato (Art. 162 inc. 5°).
                    </p>
                  </div>
                )}

                <div className="bg-[var(--primary)]/5 border border-[var(--primary)]/20 rounded-2xl p-4 flex items-start gap-3">
                  <AlertCircle
                    size={16}
                    className="text-[var(--primary)] shrink-0 mt-0.5"
                  />
                  <p className="text-[12px] text-[var(--text-secondary)] leading-relaxed">
                    Estos montos son un <strong>valor sugerido</strong>{" "}
                    calculado según Arts. 161, 162, 163, 172 y 73 del Código del
                    Trabajo y la Ley 21.122 — revísalos con tu contador o
                    abogado laboral antes de pagar un finiquito real. Al
                    guardar, el trabajador queda marcado como{" "}
                    <strong>inactivo</strong> automáticamente.
                  </p>
                </div>
              </div>

              <div className="bg-[var(--bg-elevated)] border-t border-[var(--border-subtle)] p-4 sm:p-6 sticky bottom-0 flex flex-wrap items-center justify-end gap-3 mt-auto">
                <button
                  type="button"
                  onClick={onClose}
                  className="px-6 py-2.5 text-[13px] font-bold text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-surface)] rounded-xl transition-all"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={saving || !trabajadorId || terminoAntesDeIngreso}
                  className="flex items-center justify-center gap-2 px-8 py-2.5 text-[13px] font-bold text-[var(--bg-surface)] bg-[var(--primary)] hover:brightness-110 rounded-xl shadow-lg transition-all disabled:opacity-50 min-w-[160px]"
                >
                  {saving ? (
                    <Loader2 size={16} className="animate-spin" />
                  ) : (
                    <Save size={16} />
                  )}
                  {saving ? "Guardando…" : "Guardar Finiquito"}
                </button>
              </div>
            </form>
          </motion.div>
        </div>
      )}
    </AnimatePresence>,
    document.body,
  );
}
