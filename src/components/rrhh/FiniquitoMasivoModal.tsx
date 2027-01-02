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
 *   3. Sugiere la causal SOLO cuando el tipo de contrato la determina (faena →
 *      159 N°5, plazo fijo → 159 N°4). Para un indefinido no hay causal por
 *      defecto ni queda marcado: se elige a mano (editable por fila).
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

import { esFeriadoNacional } from "@/lib/utils/vacaciones";
import { mensajeErrorUsuario } from "@/lib/utils/mensajeError";
import { Users, Building2, Loader2, Save, CheckCircle2, XCircle, AlertTriangle, ScrollText } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { B2BModal } from "@/components/b2b/B2BModal";
import { B2BButton } from "@/components/b2b/B2BButton";
import { toast } from "sonner";
import { timestampDesdeFecha } from "@/lib/utils/firestoreTimestamp";
import { registrarCuentaFiniquito } from "@/lib/services/cuentaFiniquitoClient";
import { rrhhDocumentosApplicationService } from "@/lib/services/rrhhDocumentosApplicationService";
import type { ProjectRecord } from "@/lib/repositories/ProjectRepository";
import { projectApplicationService } from "@/lib/services/projectApplicationService";
import type { Trabajador, Finiquito } from "@/types/rrhh";
import {
  calcularFiniquitoSugerido,
  causalSugeridaPorContrato,
  fechaUFTopeFiniquito,
  CAUSAL_FINIQUITO_LABELS,
  type CausalFiniquito,
  type FiniquitoSugerido,
} from "@/lib/domain/hr/finiquitoCalculos";
import {
  indicadoresEconomicosService,
  esIndicadorDeRespaldo,
} from "@/lib/services/indicadoresEconomicosService";
import { AvisoIndicadoresRespaldo } from "@/components/rrhh/AvisoIndicadoresRespaldo";
import { esDatoDesactualizado } from "@/lib/domain/hr/fechaIndicadorPeriodo";
import { formatCLP } from "@/lib/utils/formatoMoneda";
import { fechaISOChile, fechaISOLocal, fechaCalendarioAMediodiaUTC, aFechaLocal } from "@/lib/utils/fechaChile";

const fmt = formatCLP;

type EstadoFila = { status: "pendiente" | "generando" | "ok" | "error"; motivo?: string };

interface Props {
  isOpen: boolean;
  organizationId: string | undefined;
  onClose: () => void;
  onSaved: () => void;
}

export default function FiniquitoMasivoModal({ isOpen, organizationId, onClose, onSaved }: Props) {
  const [proyectos, setProyectos] = useState<ProjectRecord[]>([]);
  const [proyectoId, setProyectoId] = useState("");
  const [trabajadores, setTrabajadores] = useState<Trabajador[]>([]);
  const [loadingTrabajadores, setLoadingTrabajadores] = useState(false);
  const [valorUF, setValorUF] = useState<number | null>(null);
  /** true si la UF vino del respaldo local (o no hubo dato) y no del cron diario. */
  const [indicadoresEnRespaldo, setIndicadoresEnRespaldo] = useState(false);
  const [indicadorDesactualizadoDesde, setIndicadorDesactualizadoDesde] = useState<string | null>(null);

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
    projectApplicationService
      .listByOrganization(organizationId)
      .then((lista) => setProyectos([...lista].sort((a, b) => a.nombre.localeCompare(b.nombre, "es"))))
      .catch((err) => {
        console.error("Error cargando proyectos:", err);
        toast.error("No se pudo cargar la lista de obras.");
      });
  }, [isOpen, organizationId]);

  // UF del tope de 90 UF: la del último día del mes ANTERIOR AL PAGO (DT,
  // https://dt.gob.cl/portal/1628/w3-article-60604.html, consulta 2026-12-30),
  // igual que FiniquitoFormModal. Se asume que se paga hoy. Antes usaba la UF del
  // mes de término y el mismo trabajador daba otro monto que en el individual.
  useEffect(() => {
    if (!isOpen) return;
    let cancelado = false;
    const periodo = fechaUFTopeFiniquito(fechaISOChile())?.slice(0, 7) ?? null;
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

  // Al elegir la obra, carga su dotación activa. La causal se sugiere SOLO cuando el tipo de contrato la
  // determina (faena → 159 N°5, plazo fijo → 159 N°4); un indefinido queda sin causal y sin marcar: hay que elegirla.
  useEffect(() => {
    if (!organizationId || !proyectoId) {
      setTrabajadores([]);
      return;
    }
    setLoadingTrabajadores(true);
    rrhhDocumentosApplicationService.listTrabajadoresPorProyecto(organizationId, proyectoId)
      .then((lista) => {
        const activos = lista.filter((t) => t.estado === "activo");
        setTrabajadores(activos);
        const sugeridas = activos.map((t) => [t.id, causalSugeridaPorContrato(t.tipoContrato)] as const);
        setCausales(
          Object.fromEntries(sugeridas.filter(([, c]) => c !== undefined)) as Record<string, CausalFiniquito>,
        );
        setIncluidos(Object.fromEntries(sugeridas.map(([id, c]) => [id, c !== undefined])));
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
      const causalElegida = causales[t.id];
      if (!causalElegida) continue; // sin causal no se calcula nada (no se inventa una por defecto)
      // Fichas editadas antes de ene-2027 pueden traer la fecha como texto.
      const ingreso = aFechaLocal(t.fechaIngreso);
      if (!ingreso) continue;
      map.set(
        t.id,
        calcularFiniquitoSugerido({
          sueldoBase: t.sueldoBase,
          fechaIngreso: ingreso,
          fechaTermino: termino,
          causal: causalElegida,
          valorUF,
          tipoContrato: t.tipoContrato,
          esFestivo: esFeriadoNacional,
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
    // Sin UF no se puede aplicar el tope de 90 UF (Art. 172): no se calcula ni se guarda.
    if (!valorUF || valorUF <= 0) return;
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
    const sinCuenta: string[] = [];
    let fallidos = 0;
    for (const t of seleccionados) {
      try {
        const causal = causales[t.id];
        if (!causal) throw new Error("Elige la causal de término de este trabajador.");
        const monto = montoFinal(t.id);
        const ingreso = aFechaLocal(t.fechaIngreso);
        if (!ingreso) throw new Error("La ficha no tiene fecha de ingreso válida: corrígela antes del finiquito.");
        if (fechaTermino < fechaISOLocal(ingreso)) {
          throw new Error("La fecha de término es anterior a su fecha de ingreso.");
        }
        if ([monto.indemnizacion, monto.aviso, monto.feriado].some((n) => !Number.isFinite(n) || n < 0)) {
          throw new Error("Los montos no pueden ser negativos.");
        }
        const data: Omit<Finiquito, "id" | "organizationId"> = {
          trabajadorId: t.id,
          causal,
          fechaTermino: timestampDesdeFecha(fechaCalendarioAMediodiaUTC(fechaTermino)),
          indemnizacion: monto.indemnizacion,
          indemnizacionObraFaena: monto.obraFaena,
          aviso: monto.aviso,
          feriado: monto.feriado,
          total: monto.total,
          firmado: false,
          trabajadorNombre: `${t.nombres} ${t.apellidos}`.trim(),
          trabajadorRut: t.rut,
          sueldoBaseSnapshot: t.sueldoBase,
          fechaIngresoSnapshot: fechaISOLocal(ingreso),
          valorUFSnapshot: valorUF,
        };
        const finiquitoId = await rrhhDocumentosApplicationService.crearFiniquito(organizationId, t.id, data);
        if (await registrarCuentaFiniquito(finiquitoId)) sinCuenta.push(`${t.nombres} ${t.apellidos}`.trim());
        setResultados((prev) => ({ ...prev, [t.id]: { status: "ok" } }));
        ok++;
      } catch (err) {
        console.error(`[FiniquitoMasivo] Falló el finiquito de ${t.nombres} ${t.apellidos}:`, err);
        setResultados((prev) => ({
          ...prev,
          [t.id]: { status: "error", motivo: mensajeErrorUsuario(err, "Error desconocido") },
        }));
        fallidos++;
      }
    }

    setGenerando(false);
    if (sinCuenta.length > 0) {
      toast.warning(`Estos finiquitos no llegaron a Finanzas: ${sinCuenta.join(", ")}. Regístralos a mano en Cuentas por pagar.`, { duration: 10000 });
    }
    if (fallidos === 0) {
      toast.success(`${ok} finiquitos generados. Los trabajadores quedaron marcados como inactivos.`);
    } else if (ok > 0) {
      toast.warning(`${ok} finiquitos generados, ${fallidos} fallaron. Revisa el detalle en la tabla antes de reintentar.`, { duration: 8000 });
    } else {
      toast.error(`No se generó ningún finiquito. Revisa el detalle en la tabla.`);
    }
    onSaved();
  };

  return (
    <B2BModal
      abierto={isOpen}
      onCerrar={onClose}
      titulo="Finiquito Masivo por Cierre de Obra"
      descripcion="Término de los contratos de una obra. La causal se sugiere solo para contratos por faena o a plazo fijo; en un indefinido debes elegirla tú."
      icono={Users}
      tamano="xl"
      pie={
        <>
          <div className="mr-auto text-caption text-[var(--text-secondary)]">
            {cantidadIncluidos > 0 && (
              <>
                <strong className="text-[var(--text-primary)]">{cantidadIncluidos}</strong> trabajador(es) seleccionados · Total sugerido: <strong className="text-[var(--status-success)] font-mono">{fmt(totalSeleccionado)}</strong>
              </>
            )}
          </div>
          <B2BButton type="button" variant="outline" onClick={onClose}>
            Cerrar
          </B2BButton>
          <B2BButton
            type="button"
            variant="peligro"
            icon={Save}
            onClick={handleGenerar}
            cargando={generando}
            disabled={!fechaTermino || cantidadIncluidos === 0 || !valorUF}
          >
            {generando ? "Generando…" : `Generar ${cantidadIncluidos || ""} finiquito(s)`}
          </B2BButton>
        </>
      }
    >
      <div className="space-y-6">
        {!valorUF && (
          <div role="alert" className="border-l-4 border-[var(--status-error)] pl-3 py-2 text-caption font-bold text-[var(--text-primary)]">
            Falta el valor de la UF: sin ella no se puede aplicar el tope de 90 UF a las indemnizaciones.
            No se generan finiquitos hasta que cargue.
          </div>
        )}
        {(indicadoresEnRespaldo || indicadorDesactualizadoDesde) && (
          <AvisoIndicadoresRespaldo
            periodo={fechaUFTopeFiniquito(fechaISOChile())?.slice(0, 7) ?? null}
            desactualizadoDesde={
              indicadoresEnRespaldo ? null : indicadorDesactualizadoDesde
            }
          />
        )}
        {/* Selección de obra y fecha */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div className="space-y-2">
            <label htmlFor="finiquito-masivo-modal-obra-que-cierra" className="text-caption font-bold text-[var(--text-secondary)] flex items-center gap-2">
              <Building2 size={13} /> Obra que cierra
            </label>
            <select id="finiquito-masivo-modal-obra-que-cierra"
              value={proyectoId}
              onChange={(e) => setProyectoId(e.target.value)}
              className="w-full bg-[var(--bg-base)] border border-[var(--border-subtle)] rounded-xl px-4 py-2 text-cuerpo font-medium focus:outline-none focus:border-[var(--primary)] focus:ring-2 focus:ring-[var(--primary)]/20 transition-colors"
            >
              <option value="">— Seleccionar obra —</option>
              {proyectos.map((p) => (
                <option key={p.id} value={p.id}>{p.nombre}</option>
              ))}
            </select>
          </div>
          <div className="space-y-2">
            <label htmlFor="finiquito-masivo-modal-fecha-de-termino-todos" className="text-caption font-bold text-[var(--text-secondary)]">Fecha de término (todos)</label>
            <input id="finiquito-masivo-modal-fecha-de-termino-todos"
              type="date"
              value={fechaTermino}
              onChange={(e) => setFechaTermino(e.target.value)}
              className="w-full bg-[var(--bg-base)] border border-[var(--border-subtle)] rounded-xl px-4 py-2 text-cuerpo font-medium focus:outline-none focus:border-[var(--primary)] focus:ring-2 focus:ring-[var(--primary)]/20 transition-colors"
            />
          </div>
        </div>

        {proyectoId && !fechaTermino && (
          <div className="flex items-center gap-2 text-caption font-semibold text-[var(--status-warning)] bg-[color-mix(in_srgb,var(--status-warning)_10%,transparent)] border border-[color-mix(in_srgb,var(--status-warning)_25%,transparent)] rounded-xl px-4 py-4">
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
          <div className="text-center py-12 text-caption text-[var(--text-muted)]">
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
                      <th key={h} className="px-4 py-4 text-caption font-extrabold uppercase tracking-widest text-[var(--text-muted)] whitespace-nowrap">{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {trabajadores.map((t) => {
                    const monto = montoFinal(t.id);
                    const causal = causales[t.id];
                    const tieneDerecho = sugeridos.get(t.id)?.tieneDerechoIndemnizacion ?? false;
                    const resultado = resultados[t.id];
                    return (
                      <tr key={t.id} className="border-b border-[var(--border-subtle)] last:border-0">
                        <td className="px-4 py-2">
                          <input aria-label="Incluir trabajador en el finiquito masivo"
                            type="checkbox"
                            checked={incluidos[t.id] ?? true}
                            onChange={(e) => setIncluidos((p) => ({ ...p, [t.id]: e.target.checked }))}
                            disabled={generando}
                            className="w-4 h-4 rounded text-[var(--status-info)] focus:ring-[var(--status-info)]"
                          />
                        </td>
                        <td className="px-4 py-2 text-caption font-semibold text-[var(--text-primary)] whitespace-nowrap">
                          {t.nombres} {t.apellidos}
                          <div className="text-caption font-mono text-[var(--text-muted)]">{t.rut}</div>
                        </td>
                        <td className="px-4 py-2">
                          <select aria-label="Causal de término"
                            value={causal ?? ""}
                            disabled={generando}
                            onChange={(e) => {
                              setCausales((p) => ({ ...p, [t.id]: e.target.value as CausalFiniquito }));
                              // Un monto editado a mano corresponde a la causal anterior: se recalcula.
                              setOverrides((p) => {
                                const resto = { ...p };
                                delete resto[t.id];
                                return resto;
                              });
                            }}
                            className="bg-[var(--bg-base)] border border-[var(--border-subtle)] rounded-lg px-2 py-2 text-caption font-medium outline-none focus:border-[var(--primary)] max-w-[220px]"
                          >
                            {!causal && <option value="" disabled>Elige la causal…</option>}
                            {(Object.keys(CAUSAL_FINIQUITO_LABELS) as CausalFiniquito[]).map((c) => (
                              <option key={c} value={c}>{CAUSAL_FINIQUITO_LABELS[c]}</option>
                            ))}
                          </select>
                        </td>
                        <td className="px-4 py-2">
                          <input aria-label="Indemnización por años de servicio"
                            type="number"
                            value={monto.indemnizacion}
                            disabled={!tieneDerecho || generando}
                            onChange={(e) => setOverrides((p) => ({ ...p, [t.id]: { ...p[t.id], indemnizacion: Math.max(0, Math.round(Number(e.target.value) || 0)) } }))}
                            className="w-28 bg-[var(--bg-base)] border border-[var(--border-subtle)] rounded-lg px-2 py-2 text-caption font-mono font-bold outline-none focus:border-[var(--primary)] disabled:opacity-40"
                          />
                        </td>
                        <td className="px-4 py-2 text-caption font-mono font-bold text-[var(--text-primary)] whitespace-nowrap">
                          {monto.obraFaena > 0 ? fmt(monto.obraFaena) : "—"}
                        </td>
                        <td className="px-4 py-2">
                          <input aria-label="Indemnización sustitutiva del aviso previo"
                            type="number"
                            value={monto.aviso}
                            disabled={!tieneDerecho || generando}
                            onChange={(e) => setOverrides((p) => ({ ...p, [t.id]: { ...p[t.id], aviso: Math.max(0, Math.round(Number(e.target.value) || 0)) } }))}
                            className="w-24 bg-[var(--bg-base)] border border-[var(--border-subtle)] rounded-lg px-2 py-2 text-caption font-mono font-bold outline-none focus:border-[var(--primary)] disabled:opacity-40"
                          />
                        </td>
                        <td className="px-4 py-2">
                          <input aria-label="Feriado proporcional"
                            type="number"
                            value={monto.feriado}
                            disabled={generando}
                            onChange={(e) => setOverrides((p) => ({ ...p, [t.id]: { ...p[t.id], feriado: Math.max(0, Math.round(Number(e.target.value) || 0)) } }))}
                            className="w-24 bg-[var(--bg-base)] border border-[var(--border-subtle)] rounded-lg px-2 py-2 text-caption font-mono font-bold outline-none focus:border-[var(--primary)] disabled:opacity-40"
                          />
                        </td>
                        <td className="px-4 py-2 text-caption font-black font-mono text-[var(--status-success)] whitespace-nowrap">{fmt(monto.total)}</td>
                        <td className="px-4 py-2">
                          {!resultado && <span className="text-caption text-[var(--text-muted)]">—</span>}
                          {resultado?.status === "generando" && <Loader2 size={14} className="animate-spin text-[var(--primary)]" />}
                          {resultado?.status === "ok" && (
                            <span className="inline-flex items-center gap-2 text-caption font-bold text-[var(--status-success)]">
                              <CheckCircle2 size={13} /> Generado
                            </span>
                          )}
                          {resultado?.status === "error" && (
                            <span className="inline-flex items-center gap-2 text-caption font-bold text-[var(--status-error)]" title={resultado.motivo}>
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

        <div className="bg-[var(--primary)]/5 border border-[var(--primary)]/20 rounded-2xl p-4 flex items-start gap-4">
          <ScrollText size={16} className="text-[var(--primary)] shrink-0 mt-2" />
          <p className="text-caption text-[var(--text-secondary)] leading-relaxed">
            Las indemnizaciones se calculan sobre el sueldo base; el Art. 172 CT incluye además gratificación y demás pagos mensuales, así que pueden quedar subestimadas: ajústalas por trabajador. Estos montos son <strong>valores sugeridos</strong>, editables por trabajador — revísalos con tu contador o abogado laboral antes de pagar. Al generar, cada trabajador incluido queda marcado como <strong>inactivo</strong> automáticamente. Si un finiquito falla, los demás se generan igual: revisa la columna Estado para reintentar solo los que fallaron.
          </p>
        </div>
      </div>
    </B2BModal>
  );
}
