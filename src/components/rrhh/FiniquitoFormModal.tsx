"use client";

import { esFeriadoNacional } from "@/lib/utils/vacaciones";
import { ScrollText, Save, AlertCircle, Loader2 } from "lucide-react";
import { B2BModal } from "@/components/b2b/B2BModal";
import { B2BButton } from "@/components/b2b/B2BButton";
import { useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import { registrarCuentaFiniquito } from "@/lib/services/cuentaFiniquitoClient";
import { rrhhDocumentosApplicationService } from "@/lib/services/rrhhDocumentosApplicationService";
import type { Trabajador, Finiquito } from "@/types/rrhh";
import { timestampDesdeFecha } from "@/lib/utils/firestoreTimestamp";
import {
  calcularFiniquitoSugerido,
  CAUSALES_CON_INDEMNIZACION,
  CAUSALES_CON_AVISO_PREVIO,
  CAUSAL_FINIQUITO_LABELS,
  fechaUFTopeFiniquito,
  plazoCartaAviso,
} from "@/lib/domain/hr/finiquitoCalculos";
import {
  indicadoresEconomicosService,
  esIndicadorDeRespaldo,
} from "@/lib/services/indicadoresEconomicosService";
import { AvisoIndicadoresRespaldo } from "@/components/rrhh/AvisoIndicadoresRespaldo";
import { esDatoDesactualizado } from "@/lib/domain/hr/fechaIndicadorPeriodo";
import { formatCLP } from "@/lib/utils/formatoMoneda";
import { fechaISOLocal, fechaISOChile, fechaCalendarioAMediodiaUTC, aFechaLocal } from "@/lib/utils/fechaChile";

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
  const [trabajadores, setTrabajadores] = useState<Trabajador[]>([]);
  const [loadingTrabajadores, setLoadingTrabajadores] = useState(false);
  const [valorUF, setValorUF] = useState<number | null>(null);
  /** true si la UF vino del respaldo local (o no hubo dato) y no del cron diario. */
  const [indicadoresEnRespaldo, setIndicadoresEnRespaldo] = useState(false);
  const [indicadorDesactualizadoDesde, setIndicadorDesactualizadoDesde] = useState<string | null>(null);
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
    rrhhDocumentosApplicationService.listTrabajadoresActivos(organizationId)
      .then(setTrabajadores)
      .catch((err) => {
        console.error("Error cargando trabajadores:", err);
        toast.error("No se pudo cargar la lista de trabajadores activos.");
      })
      .finally(() => setLoadingTrabajadores(false));
  }, [isOpen, organizationId]);

  // UF del tope de 90 UF del Art. 172: la del ÚLTIMO DÍA DEL MES ANTERIOR AL
  // PAGO (DT, https://dt.gob.cl/portal/1628/w3-article-60604.html), no la del
  // mes de término. El modal no pide fecha de pago: se asume que el finiquito
  // se paga hoy (hora de Chile). Antes se usaba el mes de `fechaTermino`.
  useEffect(() => {
    if (!isOpen) return;
    let cancelado = false;
    const fechaUF = fechaUFTopeFiniquito(fechaISOChile());
    const periodo = fechaUF ? fechaUF.slice(0, 7) : null;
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
        setIndicadorDesactualizadoDesde(
          !ind
            ? null
            : "desactualizado" in ind
              ? ind.desactualizado
                ? ind.fechaDato
                : null
              : esDatoDesactualizado(fechaISOChile(), ind.fecha)
                ? ind.fecha
                : null,
        );
      })
      .catch((err) => console.error("Error obteniendo valor UF:", err));
    return () => {
      cancelado = true;
    };
  }, [isOpen]);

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
  // Fichas editadas antes de ene-2027 pueden traer la fecha de ingreso como
  // texto en vez de Timestamp: se lee de ambas formas y, si no hay fecha, no
  // se calcula (antes `.toDate()` sobre un texto rompía el formulario).
  const fechaIngresoTrabajador = useMemo(
    () => (trabajador ? aFechaLocal(trabajador.fechaIngreso) : null),
    [trabajador],
  );

  useEffect(() => {
    if (!trabajador || !fechaTermino || !fechaIngresoTrabajador) {
      setIndemnizacion(0);
      setObraFaena(0);
      setAviso(0);
      setFeriado(0);
      return;
    }
    const sugerido = calcularFiniquitoSugerido({
      sueldoBase: trabajador.sueldoBase,
      fechaIngreso: fechaIngresoTrabajador,
      fechaTermino: new Date(`${fechaTermino}T00:00:00`),
      causal: causalEfectiva,
      valorUF,
      remuneracionMensualArt172:
        Number(remuneracionArt172) > 0 ? Number(remuneracionArt172) : undefined,
      tipoContrato: trabajador.tipoContrato,
      diasFeriadoPendientes:
        Number(feriadoPendiente) > 0 ? Number(feriadoPendiente) : 0,
      // Los festivos que caen dentro del feriado lo alargan en días corridos.
      esFestivo: esFeriadoNacional,
    });
    setBaseSugerida(sugerido.baseUsada);
    setIndemnizacion(sugerido.indemnizacion);
    setObraFaena(sugerido.indemnizacionObraFaena);
    setAviso(sugerido.aviso);
    setFeriado(sugerido.feriado);
  }, [
    trabajador,
    fechaIngresoTrabajador,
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

  const fechaIngresoISO = fechaIngresoTrabajador
    ? fechaISOLocal(fechaIngresoTrabajador)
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
        fechaTermino: timestampDesdeFecha(fechaCalendarioAMediodiaUTC(fechaTermino)),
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
      const finiquitoId = await rrhhDocumentosApplicationService.crearFiniquito(
        organizationId,
        trabajadorId,
        data,
      );
      const fallaCuenta = await registrarCuentaFiniquito(finiquitoId);
      if (fallaCuenta) {
        toast.warning(`El finiquito quedó guardado, pero no llegó a Finanzas: ${fallaCuenta} Regístralo a mano en Cuentas por pagar.`, { duration: 10000 });
      }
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

  return (
    <B2BModal
      abierto={isOpen}
      onCerrar={onClose}
      titulo="Calcular Finiquito"
      descripcion="Código del Trabajo Arts. 159–163, 172, 73"
      icono={ScrollText}
      tamano="md"
      pie={
        <>
          <B2BButton type="button" variant="outline" onClick={onClose}>
            Cancelar
          </B2BButton>
          <B2BButton
            type="submit"
            form="form-finiquito"
            variant="peligro"
            icon={Save}
            cargando={saving}
            disabled={!trabajadorId || terminoAntesDeIngreso}
          >
            {saving ? "Guardando…" : "Guardar Finiquito"}
          </B2BButton>
        </>
      }
    >
      <form id="form-finiquito" onSubmit={handleSave} className="space-y-6">
        {(indicadoresEnRespaldo || indicadorDesactualizadoDesde) && (
          <AvisoIndicadoresRespaldo
            periodo={fechaUFTopeFiniquito(fechaISOChile())?.slice(0, 7) ?? null}
            desactualizadoDesde={
              indicadoresEnRespaldo ? null : indicadorDesactualizadoDesde
            }
          />
        )}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div className="space-y-2 md:col-span-2">
            <label htmlFor="finiquito-form-modal-trabajador" className="text-caption font-bold text-[var(--text-secondary)]">
              Trabajador
            </label>
            <select id="finiquito-form-modal-trabajador"
              required
              value={trabajadorId}
              onChange={(e) => setTrabajadorId(e.target.value)}
              disabled={loadingTrabajadores}
              className="w-full bg-[var(--bg-base)] border border-[var(--border-subtle)] rounded-xl px-4 py-2 text-cuerpo font-medium focus:outline-none focus:border-[var(--primary)] focus:ring-2 focus:ring-[var(--primary)]/20 transition-colors disabled:opacity-50"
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
              <p className="text-caption text-[var(--status-warning)] mt-2">
                No hay trabajadores activos registrados todavía.
              </p>
            )}
          </div>

          <div className="space-y-2">
            <label htmlFor="finiquito-form-modal-causal-de-termino" className="text-caption font-bold text-[var(--text-secondary)]">
              Causal de Término
            </label>
            <select id="finiquito-form-modal-causal-de-termino"
              value={causalEfectiva}
              onChange={(e) => {
                setCausalElegidaManualmente(true);
                setCausal(e.target.value as Finiquito["causal"]);
              }}
              className="w-full bg-[var(--bg-base)] border border-[var(--border-subtle)] rounded-xl px-4 py-2 text-caption font-medium focus:outline-none focus:border-[var(--primary)] focus:ring-2 focus:ring-[var(--primary)]/20 transition-colors"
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
                <p className="text-caption text-[var(--primary)] mt-2">
                  Sugerida automáticamente: este trabajador tiene contrato por
                  obra o faena.
                </p>
              )}
          </div>

          <div className="space-y-2">
            <label htmlFor="finiquito-form-modal-fecha-de-termino" className="text-caption font-bold text-[var(--text-secondary)]">
              Fecha de Término
            </label>
            <input id="finiquito-form-modal-fecha-de-termino"
              type="date"
              required
              value={fechaTermino}
              onChange={(e) => setFechaTermino(e.target.value)}
              className="w-full bg-[var(--bg-base)] border border-[var(--border-subtle)] rounded-xl px-4 py-2 text-cuerpo font-medium focus:outline-none focus:border-[var(--primary)] focus:ring-2 focus:ring-[var(--primary)]/20 transition-colors"
            />
            {terminoAntesDeIngreso && (
              <p className="text-caption text-[var(--status-error)] mt-2">
                Es anterior a la fecha de ingreso del trabajador.
              </p>
            )}
          </div>
        </div>

        <div className="bg-[var(--bg-base)] border border-[var(--border-subtle)] rounded-2xl p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-caption font-extrabold uppercase tracking-[0.15em] text-[var(--text-secondary)]">
              Montos sugeridos (editables)
            </p>
            {valorUF === null && (
              <span className="text-caption text-[var(--status-warning)] flex items-center gap-2">
                <Loader2 size={11} className="animate-spin" /> Obteniendo UF…
              </span>
            )}
          </div>

          {(tieneDerechoIndemnizacion || tieneAvisoPrevio || esObraFaena) && (
            <div className="space-y-2">
              <label htmlFor="finiquito-form-modal-ultima-remuneracion-mensual-art-172-opci" className="text-caption font-bold text-[var(--text-secondary)]">
                Última remuneración mensual, Art. 172 (opcional)
              </label>
              <input id="finiquito-form-modal-ultima-remuneracion-mensual-art-172-opci"
                type="number"
                min={0}
                value={remuneracionArt172}
                placeholder={
                  trabajador
                    ? `Sueldo base: ${formatCLP(trabajador.sueldoBase)}`
                    : "Incluye gratificación y bonos mensuales"
                }
                onChange={(e) => setRemuneracionArt172(e.target.value)}
                className="w-full bg-transparent border border-[var(--border-subtle)] rounded-lg px-4 py-2 text-caption font-mono font-bold focus:outline-none focus:border-[var(--primary)]"
              />
              {baseSugerida === "solo_sueldo_base" &&
                trabajador &&
                fechaTermino && (
                  <p className="text-caption text-[var(--status-warning)]">
                    Las indemnizaciones se calcularon solo sobre el sueldo base
                    y pueden quedar subestimadas: el Art. 172 incluye
                    gratificación y demás pagos mensuales (excluye horas extra y
                    beneficios esporádicos). Ingresa esa remuneración para
                    recalcular.
                  </p>
                )}
            </div>
          )}

          <div className="space-y-2">
            <label htmlFor="finiquito-form-modal-feriado-pendiente-de-anos-anteriores-dia" className="text-caption font-bold text-[var(--text-secondary)]">
              Feriado pendiente de años anteriores (días hábiles, opcional)
            </label>
            <input id="finiquito-form-modal-feriado-pendiente-de-anos-anteriores-dia"
              type="number"
              min={0}
              step="0.5"
              value={feriadoPendiente}
              placeholder="0"
              onChange={(e) => setFeriadoPendiente(e.target.value)}
              className="w-full bg-transparent border border-[var(--border-subtle)] rounded-lg px-4 py-2 text-caption font-mono font-bold focus:outline-none focus:border-[var(--primary)]"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-2">
              <label htmlFor="finiquito-form-modal-indemnizacion-anos-servicio" className="text-caption font-bold text-[var(--text-secondary)]">
                Indemnización años servicio
              </label>
              <input id="finiquito-form-modal-indemnizacion-anos-servicio"
                type="number"
                value={indemnizacion}
                disabled={!tieneDerechoIndemnizacion}
                onChange={(e) =>
                  setIndemnizacion(
                    Math.max(0, Math.round(Number(e.target.value) || 0)),
                  )
                }
                className="w-full bg-transparent border border-[var(--border-subtle)] rounded-lg px-4 py-2 text-caption font-mono font-bold focus:outline-none focus:border-[var(--primary)] disabled:opacity-40"
              />
            </div>
            <div className="space-y-2">
              <label htmlFor="finiquito-form-modal-termino-de-obra-o-faena-ley-21-122" className="text-caption font-bold text-[var(--text-secondary)]">
                Término de obra o faena (Ley 21.122)
              </label>
              <input id="finiquito-form-modal-termino-de-obra-o-faena-ley-21-122"
                type="number"
                value={obraFaena}
                disabled={!esObraFaena}
                onChange={(e) =>
                  setObraFaena(
                    Math.max(0, Math.round(Number(e.target.value) || 0)),
                  )
                }
                className="w-full bg-transparent border border-[var(--border-subtle)] rounded-lg px-4 py-2 text-caption font-mono font-bold focus:outline-none focus:border-[var(--primary)] disabled:opacity-40"
              />
            </div>
            <div className="space-y-2">
              <label htmlFor="finiquito-form-modal-aviso-previo" className="text-caption font-bold text-[var(--text-secondary)]">
                Aviso previo
              </label>
              <input id="finiquito-form-modal-aviso-previo"
                type="number"
                value={aviso}
                disabled={!tieneAvisoPrevio}
                onChange={(e) =>
                  setAviso(Math.max(0, Math.round(Number(e.target.value) || 0)))
                }
                className="w-full bg-transparent border border-[var(--border-subtle)] rounded-lg px-4 py-2 text-caption font-mono font-bold focus:outline-none focus:border-[var(--primary)] disabled:opacity-40"
              />
            </div>
            <div className="space-y-2">
              <label htmlFor="finiquito-form-modal-feriado-proporcional-pendiente" className="text-caption font-bold text-[var(--text-secondary)]">
                Feriado (proporcional + pendiente)
              </label>
              <input id="finiquito-form-modal-feriado-proporcional-pendiente"
                type="number"
                value={feriado}
                onChange={(e) =>
                  setFeriado(
                    Math.max(0, Math.round(Number(e.target.value) || 0)),
                  )
                }
                className="w-full bg-transparent border border-[var(--border-subtle)] rounded-lg px-4 py-2 text-caption font-mono font-bold focus:outline-none focus:border-[var(--primary)]"
              />
            </div>
          </div>

          <div className="space-y-4 border-t border-[var(--border-subtle)] pt-4">
            <div>
              <p className="text-caption font-extrabold uppercase tracking-[0.12em] text-[var(--text-secondary)]">
                Sumas pendientes al término · Arts. 63 bis y 177 inc. 3° CT
              </p>
              <p className="mt-2 text-caption text-[var(--text-muted)]">
                Lista cada remuneración u otra suma devengada que siga pendiente
                de pago.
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
                  className="min-w-0 bg-transparent border border-[var(--border-subtle)] rounded-lg px-4 py-2 text-caption focus:outline-none focus:border-[var(--primary)]"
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
                        i === index ? { ...fila, monto: e.target.value } : fila,
                      ),
                    )
                  }
                  className="bg-transparent border border-[var(--border-subtle)] rounded-lg px-4 py-2 text-caption font-mono focus:outline-none focus:border-[var(--primary)]"
                />
                <B2BButton
                  type="button"
                  variant="outline"
                  tamano="sm"
                  onClick={() =>
                    setPagosPendientes((prev) =>
                      prev.filter((_, i) => i !== index),
                    )
                  }
                  aria-label={`Quitar pago pendiente ${index + 1}`}
                  className="text-caption font-bold text-[var(--status-error)] border-[var(--border-subtle)]"
                >
                  Quitar
                </B2BButton>
              </div>
            ))}
            <B2BButton
              type="button"
              variant="outline"
              tamano="sm"
              onClick={() =>
                setPagosPendientes((prev) => [
                  ...prev,
                  { concepto: "", monto: "" },
                ])
              }
              className="text-caption font-bold text-[var(--primary)] border-[var(--border-subtle)]"
            >
              + Agregar pago pendiente
            </B2BButton>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 border-t border-[var(--border-subtle)] pt-4">
              <div className="space-y-2">
                <label htmlFor="finiquito-form-modal-dias-pendientes-de-compensacion-de-horas" className="text-caption font-bold text-[var(--text-secondary)]">
                  Días pendientes de compensación de horas extra · Art. 32 inc.
                  4°
                </label>
                <input id="finiquito-form-modal-dias-pendientes-de-compensacion-de-horas"
                  type="number"
                  min={0}
                  step="0.5"
                  value={diasCompensacionHorasExtraPendientes}
                  onChange={(e) =>
                    setDiasCompensacionHorasExtraPendientes(e.target.value)
                  }
                  className="w-full bg-transparent border border-[var(--border-subtle)] rounded-lg px-4 py-2 text-caption font-mono font-bold focus:outline-none focus:border-[var(--primary)]"
                />
              </div>
              <div className="space-y-2">
                <label htmlFor="finiquito-form-modal-monto-de-esos-dias-conforme-al-art-73-cl" className="text-caption font-bold text-[var(--text-secondary)]">
                  Monto de esos días conforme al Art. 73 (CLP)
                </label>
                <input id="finiquito-form-modal-monto-de-esos-dias-conforme-al-art-73-cl"
                  type="number"
                  min={0}
                  step={1}
                  value={montoCompensacionHorasExtraPendientes}
                  onChange={(e) =>
                    setMontoCompensacionHorasExtraPendientes(e.target.value)
                  }
                  className="w-full bg-transparent border border-[var(--border-subtle)] rounded-lg px-4 py-2 text-caption font-mono font-bold focus:outline-none focus:border-[var(--primary)]"
                />
                <p className="text-caption leading-relaxed text-[var(--text-muted)]">
                  Ingresa el monto revisado por nómina; el sistema no estima el
                  valor diario.
                </p>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 pt-4 border-t border-[var(--border-subtle)]">
            <span className="text-caption font-bold text-[var(--text-primary)]">
              Total a pagar
            </span>
            <span className="text-titulo font-black font-mono text-[var(--status-success)] whitespace-nowrap tabular-nums">
              {formatCLP(total)}
            </span>
          </div>
        </div>

        <div className="space-y-2">
          <label
            htmlFor="finiquito-reserva-derechos"
            className="text-caption font-bold text-[var(--text-secondary)]"
          >
            Reserva de derechos formulada por el trabajador · Art. 177 CT
          </label>
          <textarea
            id="finiquito-reserva-derechos"
            value={reservaDerechosTexto}
            onChange={(e) => setReservaDerechosTexto(e.target.value)}
            rows={3}
            placeholder="Transcribe literalmente los conceptos que el trabajador declara reservar, uno por línea."
            className="w-full bg-[var(--bg-base)] border border-[var(--border-subtle)] rounded-xl px-4 py-4 text-caption focus:outline-none focus:border-[var(--primary)]"
          />
          <p className="text-caption leading-relaxed text-[var(--text-muted)]">
            Los conceptos quedan guardados en este documento; dejarlo vacío no
            agrega una reserva.
          </p>
        </div>

        {carta.requiere && (
          <div className="border border-[var(--status-warning)] bg-[color-mix(in_srgb,var(--status-warning)_8%,transparent)] p-4 flex items-start gap-4">
            <AlertCircle
              size={16}
              className="text-[var(--status-warning)] shrink-0 mt-2"
            />
            <p className="text-caption text-[var(--text-secondary)] leading-relaxed">
              <strong>Carta de aviso (Art. 162):</strong>{" "}
              {carta.anticipacion30
                ? "debe entregarse con 30 días de anticipación, o pagarse la indemnización sustitutiva del aviso previo."
                : `debe entregarse personalmente o por carta certificada al domicilio del contrato dentro de ${carta.diasHabiles} días hábiles desde la separación, con copia a la Inspección del Trabajo.`}{" "}
              Antes del despido hay que acreditar las cotizaciones pagadas hasta
              el mes anterior: si hay deuda previsional, el despido no termina
              el contrato (Art. 162 inc. 5°).
            </p>
          </div>
        )}

        <div className="bg-[var(--primary)]/5 border border-[var(--primary)]/20 rounded-2xl p-4 flex items-start gap-4">
          <AlertCircle
            size={16}
            className="text-[var(--primary)] shrink-0 mt-2"
          />
          <p className="text-caption text-[var(--text-secondary)] leading-relaxed">
            Estos montos son un <strong>valor sugerido</strong> calculado según
            Arts. 161, 162, 163, 172 y 73 del Código del Trabajo y la Ley 21.122
            — revísalos con tu contador o abogado laboral antes de pagar un
            finiquito real. Al guardar, el trabajador queda marcado como{" "}
            <strong>inactivo</strong> automáticamente.
          </p>
        </div>
      </form>
    </B2BModal>
  );
}
