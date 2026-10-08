"use client";

/**
 * FINIQUITO MASIVO POR CIERRE DE OBRA (gap G-03, auditoría 2026-08-21)
 *
 * `FiniquitoFormModal` solo finiquita a un trabajador a la vez. Cuando una
 * obra completa cierra, RRHH necesitaba finiquitar a toda su dotación uno
 * por uno, seleccionando cada vez la misma causal (159 N°5 — conclusión del
 * trabajo o servicio, Art. 159 N°5 CT) y recalculando a mano.
 *
 * Este flujo:
 *   1. Selecciona la obra que cierra.
 *   2. Lista los trabajadores ACTIVOS vinculados a esa obra (`Trabajador.proyectoId`
 *      — el mismo campo que ya usa `liquidaciones/page.tsx` para snapshotear la
 *      obra en cada liquidación).
 *   3. Pre-selecciona la causal 159 N°5 para cada uno (editable por fila: no
 *      todos los términos de un cierre de obra son necesariamente esa causal).
 *   4. Calcula el monto sugerido de cada uno con `calcularFiniquitoSugerido`
 *      — el MISMO motor que usa el finiquito individual, nunca una copia.
 *   5. Genera los finiquitos en un proceso con RESULTADO POR ÍTEM: si uno
 *      falla, se reporta cuál y por qué, y el resto sigue generándose — igual
 *      criterio que el cierre masivo de nómina en `liquidaciones/page.tsx`.
 *
 * Los montos siguen siendo SUGERIDOS y editables — un finiquito real puede
 * incluir negociación u otros ajustes que la fórmula no cubre (ver la nota de
 * cabecera de `finiquitoCalculos.ts`).
 */

import { motion, AnimatePresence } from "framer-motion";
import { X, Users, Building2, Loader2, Save, CheckCircle2, XCircle, AlertTriangle, ScrollText } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { createPortal } from "react-dom";
import { toast } from "sonner";
import { Timestamp } from "firebase/firestore";
import { RRHHDocumentosRepository } from "@/lib/repositories/RRHHDocumentosRepository";
import { ProjectRepository, type ProjectRecord } from "@/lib/repositories/ProjectRepository";
import type { Trabajador, Finiquito } from "@/types/rrhh";
import {
  calcularFiniquitoSugerido,
  CAUSAL_FINIQUITO_LABELS,
  type CausalFiniquito,
  type FiniquitoSugerido,
} from "@/lib/domain/hr/finiquitoCalculos";
import {
  indicadoresEconomicosService,
  esIndicadorDeRespaldo,
} from "@/lib/services/indicadoresEconomicosService";
import { AvisoIndicadoresRespaldo } from "@/components/rrhh/AvisoIndicadoresRespaldo";
import { formatCLP } from "@/lib/utils/formatoMoneda";
import { fechaISOLocal } from "@/lib/utils/fechaChile";

const fmt = formatCLP;

type EstadoFila = { status: "pendiente" | "generando" | "ok" | "error"; motivo?: string };

interface Props {
  isOpen: boolean;
  organizationId: string | undefined;
  onClose: () => void;
  onSaved: () => void;
}

export default function FiniquitoMasivoModal({ isOpen, organizationId, onClose, onSaved }: Props) {
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);

  const [proyectos, setProyectos] = useState<ProjectRecord[]>([]);
  const [proyectoId, setProyectoId] = useState("");
  const [trabajadores, setTrabajadores] = useState<Trabajador[]>([]);
  const [loadingTrabajadores, setLoadingTrabajadores] = useState(false);
  const [valorUF, setValorUF] = useState<number | null>(null);
  /** true si la UF vino del respaldo local (o no hubo dato) y no del cron diario. */
  const [indicadoresEnRespaldo, setIndicadoresEnRespaldo] = useState(false);

  const [fechaTermino, setFechaTermino] = useState("");
  const [causales, setCausales] = useState<Record<string, CausalFiniquito>>({});
  const [incluidos, setIncluidos] = useState<Record<string, boolean>>({});
  const [overrides, setOverrides] = useState<Record<string, Partial<Pick<FiniquitoSugerido, "indemnizacion" | "aviso" | "feriado">>>>({});
  const [resultados, setResultados] = useState<Record<string, EstadoFila>>({});
  const [generando, setGenerando] = useState(false);

  // Reset completo cada vez que se abre — evita arrastrar la selección de una obra anterior.
  useEffect(() => {
    if (!isOpen) return;
    setProyectoId("");
    setTrabajadores([]);
    setFechaTermino("");
    setCausales({});
    setIncluidos({});
    setOverrides({});
    setResultados({});
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen || !organizationId) return;
    new ProjectRepository()
      .listByOrganization(organizationId)
      .then((lista) => setProyectos([...lista].sort((a, b) => a.nombre.localeCompare(b.nombre, "es"))))
      .catch((err) => {
        console.error("Error cargando proyectos:", err);
        toast.error("No se pudo cargar la lista de obras.");
      });
  }, [isOpen, organizationId]);

  // UF del período de término, no la de "hoy" al abrir el modal — mismo
  // motivo que en FiniquitoFormModal (auditoría 2026-09-16). Mientras no se
  // elija fecha, usa la UF de hoy como valor de partida.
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

  // Al elegir la obra, carga su dotación activa y pre-selecciona 159 N°5 para todos.
  useEffect(() => {
    if (!organizationId || !proyectoId) {
      setTrabajadores([]);
      return;
    }
    setLoadingTrabajadores(true);
    RRHHDocumentosRepository.listTrabajadoresPorProyecto(organizationId, proyectoId)
      .then((lista) => {
        const activos = lista.filter((t) => t.estado === "activo");
        setTrabajadores(activos);
        setCausales(Object.fromEntries(activos.map((t) => [t.id, "159_5" as CausalFiniquito])));
        setIncluidos(Object.fromEntries(activos.map((t) => [t.id, true])));
        setOverrides({});
        setResultados({});
      })
      .catch((err) => {
        console.error("Error cargando trabajadores de la obra:", err);
        toast.error("No se pudo cargar la dotación de esta obra.");
      })
      .finally(() => setLoadingTrabajadores(false));
  }, [organizationId, proyectoId]);

  /** Monto sugerido por trabajador — SIEMPRE recalculado en render, nunca guardado como estado independiente. */
  const sugeridos = useMemo(() => {
    const map = new Map<string, FiniquitoSugerido>();
    if (!fechaTermino) return map;
    const termino = new Date(`${fechaTermino}T00:00:00`);
    for (const t of trabajadores) {
      map.set(
        t.id,
        calcularFiniquitoSugerido({
          sueldoBase: t.sueldoBase,
          fechaIngreso: t.fechaIngreso.toDate(),
          fechaTermino: termino,
          causal: causales[t.id] ?? "159_5",
          valorUF,
          tipoContrato: t.tipoContrato,
        }),
      );
    }
    return map;
  }, [trabajadores, causales, fechaTermino, valorUF]);

  const montoFinal = (trabajadorId: string) => {
    const sugerido = sugeridos.get(trabajadorId);
    const ov = overrides[trabajadorId];
    const indemnizacion = ov?.indemnizacion ?? sugerido?.indemnizacion ?? 0;
    const aviso = ov?.aviso ?? sugerido?.aviso ?? 0;
    const feriado = ov?.feriado ?? sugerido?.feriado ?? 0;
    // Ley 21.122 (fin de obra o faena): se paga lo sugerido; no tiene ajuste manual en el masivo.
    const obraFaena = sugerido?.indemnizacionObraFaena ?? 0;
    return { indemnizacion, obraFaena, aviso, feriado, total: indemnizacion + obraFaena + aviso + feriado };
  };

  const totalSeleccionado = trabajadores
    .filter((t) => incluidos[t.id])
    .reduce((sum, t) => sum + montoFinal(t.id).total, 0);
  const cantidadIncluidos = trabajadores.filter((t) => incluidos[t.id]).length;

  const handleGenerar = async () => {
    if (!organizationId || !fechaTermino || cantidadIncluidos === 0) return;
    setGenerando(true);

    // Al reintentar no se vuelve a generar lo que ya salió bien (el trabajador
    // ya quedó inactivo y el id del finiquito es determinístico).
    const seleccionados = trabajadores.filter(
      (t) => incluidos[t.id] && resultados[t.id]?.status !== "ok",
    );
    if (seleccionados.length === 0) {
      setGenerando(false);
      return;
    }
    setResultados((prev) => ({
      ...prev,
      ...Object.fromEntries(seleccionados.map((t) => [t.id, { status: "generando" as const }])),
    }));

    // Resultado POR ÍTEM: si un trabajador falla, se reporta cuál y por qué,
    // y el resto de la obra se sigue finiquitando — no se aborta el lote
    // completo por un solo error (mismo criterio que `handleCerrarNomina` en
    // liquidaciones/page.tsx).
    let ok = 0;
    let fallidos = 0;
    for (const t of seleccionados) {
      try {
        const causal = causales[t.id] ?? "159_5";
        const monto = montoFinal(t.id);
        if (fechaTermino < fechaISOLocal(t.fechaIngreso.toDate())) {
          throw new Error("La fecha de término es anterior a su fecha de ingreso.");
        }
        if ([monto.indemnizacion, monto.aviso, monto.feriado].some((n) => !Number.isFinite(n) || n < 0)) {
          throw new Error("Los montos no pueden ser negativos.");
        }
        const data: Omit<Finiquito, "id" | "organizationId"> = {
          trabajadorId: t.id,
          causal,
          fechaTermino: Timestamp.fromDate(new Date(`${fechaTermino}T00:00:00`)),
          indemnizacion: monto.indemnizacion,
          indemnizacionObraFaena: monto.obraFaena,
          aviso: monto.aviso,
          feriado: monto.feriado,
          total: monto.total,
          firmado: false,
          trabajadorNombre: `${t.nombres} ${t.apellidos}`.trim(),
          trabajadorRut: t.rut,
          sueldoBaseSnapshot: t.sueldoBase,
          fechaIngresoSnapshot: fechaISOLocal(t.fechaIngreso.toDate()),
          valorUFSnapshot: valorUF,
        };
        await RRHHDocumentosRepository.crearFiniquito(organizationId, t.id, data);
        setResultados((prev) => ({ ...prev, [t.id]: { status: "ok" } }));
        ok++;
      } catch (err) {
        console.error(`[FiniquitoMasivo] Falló el finiquito de ${t.nombres} ${t.apellidos}:`, err);
        setResultados((prev) => ({
          ...prev,
          [t.id]: { status: "error", motivo: err instanceof Error ? err.message : "Error desconocido" },
        }));
        fallidos++;
      }
    }

    setGenerando(false);
    if (fallidos === 0) {
      toast.success(`${ok} finiquitos generados. Los trabajadores quedaron marcados como inactivos.`);
    } else if (ok > 0) {
      toast.warning(`${ok} finiquitos generados, ${fallidos} fallaron. Revisa el detalle en la tabla antes de reintentar.`, { duration: 8000 });
    } else {
      toast.error(`No se generó ningún finiquito. Revisa el detalle en la tabla.`);
    }
    onSaved();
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
            transition={{ type: "spring", damping: 30, stiffness: 400, mass: 0.8 }}
            className="relative w-full max-w-6xl h-[90dvh] bg-[var(--bg-surface)] rounded-none shadow-2xl border border-[var(--border-subtle)] flex flex-col overflow-hidden"
          >
            <div className="flex items-center justify-between gap-3 px-4 py-4 sm:px-8 sm:py-6 bg-[var(--bg-elevated)] border-b border-[var(--border-subtle)] shrink-0">
              <div className="flex items-center gap-4 min-w-0">
                <div className="w-12 h-12 shrink-0 rounded-2xl bg-[var(--primary)]/10 text-[var(--primary)] flex items-center justify-center border border-[var(--primary)]/20">
                  <Users size={22} strokeWidth={2.5} />
                </div>
                <div className="min-w-0">
                  <h2 className="text-xl font-black font-sora tracking-tight text-[var(--text-primary)] break-words">Finiquito Masivo por Cierre de Obra</h2>
                  <p className="text-[13px] font-medium text-[var(--text-secondary)] mt-0.5">Art. 159 N°5 CT — conclusión del trabajo o servicio que dio origen al contrato</p>
                </div>
              </div>
              <button type="button" onClick={onClose} className="shrink-0 p-2.5 text-[var(--text-muted)] hover:text-[var(--status-error)] hover:bg-[color-mix(in_srgb,var(--status-error)_10%,transparent)] rounded-xl transition-all">
                <X size={20} />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto flex flex-col">
              <div className="p-4 sm:p-8 space-y-6">
                {indicadoresEnRespaldo && (
                  <AvisoIndicadoresRespaldo
                    periodo={fechaTermino ? fechaTermino.slice(0, 7) : null}
                  />
                )}
                {/* Selección de obra y fecha */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                  <div className="space-y-2">
                    <label className="text-[12px] font-bold text-[var(--text-secondary)] flex items-center gap-1.5">
                      <Building2 size={13} /> Obra que cierra
                    </label>
                    <select
                      value={proyectoId}
                      onChange={(e) => setProyectoId(e.target.value)}
                      className="w-full bg-[var(--bg-base)] border border-[var(--border-subtle)] rounded-xl px-4 py-2.5 text-[14px] font-medium focus:outline-none focus:border-[var(--primary)] focus:ring-2 focus:ring-[var(--primary)]/20 transition-all"
                    >
                      <option value="">— Seleccionar obra —</option>
                      {proyectos.map((p) => (
                        <option key={p.id} value={p.id}>{p.nombre}</option>
                      ))}
                    </select>
                  </div>
                  <div className="space-y-2">
                    <label className="text-[12px] font-bold text-[var(--text-secondary)]">Fecha de término (todos)</label>
                    <input
                      type="date"
                      value={fechaTermino}
                      onChange={(e) => setFechaTermino(e.target.value)}
                      className="w-full bg-[var(--bg-base)] border border-[var(--border-subtle)] rounded-xl px-4 py-2.5 text-[14px] font-medium focus:outline-none focus:border-[var(--primary)] focus:ring-2 focus:ring-[var(--primary)]/20 transition-all"
                    />
                  </div>
                </div>

                {proyectoId && !fechaTermino && (
                  <div className="flex items-center gap-2.5 text-[11.5px] font-semibold text-[var(--status-warning)] bg-[color-mix(in_srgb,var(--status-warning)_10%,transparent)] border border-[color-mix(in_srgb,var(--status-warning)_25%,transparent)] rounded-xl px-4 py-3">
                    <AlertTriangle size={14} className="shrink-0" />
                    Ingresa la fecha de término para calcular los montos sugeridos.
                  </div>
                )}

                {loadingTrabajadores && (
                  <div className="flex items-center justify-center py-12 text-[var(--text-muted)]">
                    <Loader2 size={20} className="animate-spin mr-2" /> Cargando dotación activa de la obra…
                  </div>
                )}

                {!loadingTrabajadores && proyectoId && trabajadores.length === 0 && (
                  <div className="text-center py-12 text-[13px] text-[var(--text-muted)]">
                    No hay trabajadores activos vinculados a esta obra.
                  </div>
                )}

                {!loadingTrabajadores && trabajadores.length > 0 && (
                  <div className="rounded-2xl overflow-hidden border border-[var(--border-subtle)]">
                    <div className="overflow-x-auto">
                      <table className="w-full min-w-[900px] text-left border-collapse">
                        <thead className="bg-[var(--bg-elevated)] border-b border-[var(--border-subtle)]">
                          <tr>
                            {["", "Trabajador", "Causal", "Indemnización", "Obra/faena (Ley 21.122)", "Aviso previo", "Feriado", "Total", "Estado"].map((h) => (
                              <th key={h} className="px-3 py-3 text-[10px] font-extrabold uppercase tracking-widest text-[var(--text-muted)] whitespace-nowrap">{h}</th>
                            ))}
                          </tr>
                        </thead>
                        <tbody>
                          {trabajadores.map((t) => {
                            const monto = montoFinal(t.id);
                            const causal = causales[t.id] ?? "159_5";
                            const tieneDerecho = sugeridos.get(t.id)?.tieneDerechoIndemnizacion ?? false;
                            const resultado = resultados[t.id];
                            return (
                              <tr key={t.id} className="border-b border-[var(--border-subtle)] last:border-0">
                                <td className="px-3 py-2.5">
                                  <input
                                    type="checkbox"
                                    checked={incluidos[t.id] ?? true}
                                    onChange={(e) => setIncluidos((p) => ({ ...p, [t.id]: e.target.checked }))}
                                    disabled={generando}
                                    className="w-4 h-4 rounded text-[var(--status-info)] focus:ring-[var(--status-info)]"
                                  />
                                </td>
                                <td className="px-3 py-2.5 text-[12px] font-semibold text-[var(--text-primary)] whitespace-nowrap">
                                  {t.nombres} {t.apellidos}
                                  <div className="text-[10.5px] font-mono text-[var(--text-muted)]">{t.rut}</div>
                                </td>
                                <td className="px-3 py-2.5">
                                  <select
                                    value={causal}
                                    disabled={generando}
                                    onChange={(e) => {
                                      setCausales((p) => ({ ...p, [t.id]: e.target.value as CausalFiniquito }));
                                      // Un monto editado a mano corresponde a la causal anterior: se recalcula.
                                      setOverrides((p) => {
                                        const { [t.id]: _omit, ...resto } = p;
                                        return resto;
                                      });
                                    }}
                                    className="bg-[var(--bg-base)] border border-[var(--border-subtle)] rounded-lg px-2 py-1.5 text-[11px] font-medium outline-none focus:border-[var(--primary)] max-w-[220px]"
                                  >
                                    {(Object.keys(CAUSAL_FINIQUITO_LABELS) as CausalFiniquito[]).map((c) => (
                                      <option key={c} value={c}>{CAUSAL_FINIQUITO_LABELS[c]}</option>
                                    ))}
                                  </select>
                                </td>
                                <td className="px-3 py-2.5">
                                  <input
                                    type="number"
                                    value={monto.indemnizacion}
                                    disabled={!tieneDerecho || generando}
                                    onChange={(e) => setOverrides((p) => ({ ...p, [t.id]: { ...p[t.id], indemnizacion: Math.max(0, Math.round(Number(e.target.value) || 0)) } }))}
                                    className="w-28 bg-[var(--bg-base)] border border-[var(--border-subtle)] rounded-lg px-2 py-1.5 text-[11px] font-mono font-bold outline-none focus:border-[var(--primary)] disabled:opacity-40"
                                  />
                                </td>
                                <td className="px-3 py-2.5 text-[11px] font-mono font-bold text-[var(--text-primary)] whitespace-nowrap">
                                  {monto.obraFaena > 0 ? fmt(monto.obraFaena) : "—"}
                                </td>
                                <td className="px-3 py-2.5">
                                  <input
                                    type="number"
                                    value={monto.aviso}
                                    disabled={!tieneDerecho || generando}
                                    onChange={(e) => setOverrides((p) => ({ ...p, [t.id]: { ...p[t.id], aviso: Math.max(0, Math.round(Number(e.target.value) || 0)) } }))}
                                    className="w-24 bg-[var(--bg-base)] border border-[var(--border-subtle)] rounded-lg px-2 py-1.5 text-[11px] font-mono font-bold outline-none focus:border-[var(--primary)] disabled:opacity-40"
                                  />
                                </td>
                                <td className="px-3 py-2.5">
                                  <input
                                    type="number"
                                    value={monto.feriado}
                                    disabled={generando}
                                    onChange={(e) => setOverrides((p) => ({ ...p, [t.id]: { ...p[t.id], feriado: Math.max(0, Math.round(Number(e.target.value) || 0)) } }))}
                                    className="w-24 bg-[var(--bg-base)] border border-[var(--border-subtle)] rounded-lg px-2 py-1.5 text-[11px] font-mono font-bold outline-none focus:border-[var(--primary)] disabled:opacity-40"
                                  />
                                </td>
                                <td className="px-3 py-2.5 text-[12px] font-black font-mono text-[var(--status-success)] whitespace-nowrap">{fmt(monto.total)}</td>
                                <td className="px-3 py-2.5">
                                  {!resultado && <span className="text-[10px] text-[var(--text-muted)]">—</span>}
                                  {resultado?.status === "generando" && <Loader2 size={14} className="animate-spin text-[var(--primary)]" />}
                                  {resultado?.status === "ok" && (
                                    <span className="inline-flex items-center gap-1 text-[10.5px] font-bold text-[var(--status-success)]">
                                      <CheckCircle2 size={13} /> Generado
                                    </span>
                                  )}
                                  {resultado?.status === "error" && (
                                    <span className="inline-flex items-center gap-1 text-[10.5px] font-bold text-[var(--status-error)]" title={resultado.motivo}>
                                      <XCircle size={13} /> Error: {resultado.motivo}
                                    </span>
                                  )}
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  </div>
                )}

                <div className="bg-[var(--primary)]/5 border border-[var(--primary)]/20 rounded-2xl p-4 flex items-start gap-3">
                  <ScrollText size={16} className="text-[var(--primary)] shrink-0 mt-0.5" />
                  <p className="text-[12px] text-[var(--text-secondary)] leading-relaxed">
                    Las indemnizaciones se calculan sobre el sueldo base; el Art. 172 CT incluye además gratificación y demás pagos mensuales, así que pueden quedar subestimadas: ajústalas por trabajador. Estos montos son <strong>valores sugeridos</strong>, editables por trabajador — revísalos con tu contador o abogado laboral antes de pagar. Al generar, cada trabajador incluido queda marcado como <strong>inactivo</strong> automáticamente. Si un finiquito falla, los demás se generan igual: revisa la columna Estado para reintentar solo los que fallaron.
                  </p>
                </div>
              </div>
            </div>

            <div className="bg-[var(--bg-elevated)] border-t border-[var(--border-subtle)] p-4 sm:p-6 flex flex-wrap items-center justify-between gap-3 shrink-0">
              <div className="text-[12px] text-[var(--text-secondary)]">
                {cantidadIncluidos > 0 && (
                  <>
                    <strong className="text-[var(--text-primary)]">{cantidadIncluidos}</strong> trabajador(es) seleccionados · Total sugerido: <strong className="text-[var(--status-success)] font-mono">{fmt(totalSeleccionado)}</strong>
                  </>
                )}
              </div>
              <div className="flex flex-wrap gap-3">
                <button type="button" onClick={onClose} className="px-6 py-2.5 text-[13px] font-bold text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-surface)] rounded-xl transition-all">
                  Cerrar
                </button>
                <button
                  type="button"
                  onClick={handleGenerar}
                  disabled={generando || !fechaTermino || cantidadIncluidos === 0}
                  className="flex items-center justify-center gap-2 px-8 py-2.5 text-[13px] font-bold text-[var(--bg-surface)] bg-[var(--primary)] hover:brightness-110 rounded-xl shadow-lg transition-all disabled:opacity-50 min-w-[min(220px,100%)]"
                >
                  {generando ? <Loader2 size={16} className="animate-spin" /> : <Save size={16} />}
                  {generando ? "Generando…" : `Generar ${cantidadIncluidos || ""} finiquito(s)`}
                </button>
              </div>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>,
    document.body,
  );
}
