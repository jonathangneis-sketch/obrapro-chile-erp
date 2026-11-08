"use client";

import React, { useEffect, useMemo, useState } from "react";
import { Activity, AlertTriangle, BarChart3, CheckCircle2, SlidersHorizontal } from "lucide-react";
import { EncabezadoPagina } from "@/components/ui/EncabezadoPagina";
import { useProyectoActivo } from "@/hooks/useProyectoActivo";
import { formatCLP } from "@/lib/formato";
import {
  presupuestoMaestroService,
  type Partida,
} from "@/lib/services/presupuestoMaestroService";
import {
  auditarPresupuesto,
  controlarPresupuesto,
  paretoPartidas,
  peoresDesviaciones,
  simularEscenarios,
  ESPECIALIDAD_POR_DEFECTO,
  type ClaseABC,
  type EstadoControl,
  type PartidaPresupuesto,
} from "@/lib/domain/presupuesto";
import { calcularCierreFinanciero } from "@/lib/domain/economia/cierreFinanciero";
import { CONFIGURACION_ECONOMICA_DEFAULT } from "@/lib/domain/economia/defaults";

type Pestana = "control" | "pareto" | "auditoria" | "escenarios";

const PESTANAS: { id: Pestana; etiqueta: string; icono: typeof Activity }[] = [
  { id: "control", etiqueta: "Control", icono: Activity },
  { id: "pareto", etiqueta: "Pareto ABC", icono: BarChart3 },
  { id: "auditoria", etiqueta: "Auditoría", icono: AlertTriangle },
  { id: "escenarios", etiqueta: "Escenarios", icono: SlidersHorizontal },
];

const pct = (x: number, dec = 1) =>
  new Intl.NumberFormat("es-CL", {
    style: "percent",
    minimumFractionDigits: dec,
    maximumFractionDigits: dec,
  }).format(x);

const COLOR_ESTADO: Record<EstadoControl, string> = {
  OK: "var(--status-success)",
  ATENCION: "var(--status-warning)",
  CRITICO: "var(--status-error)",
  SIN_DATOS: "var(--text-muted)",
};
const ETIQUETA_ESTADO: Record<EstadoControl, string> = {
  OK: "En rango",
  ATENCION: "Atención",
  CRITICO: "Crítica",
  SIN_DATOS: "Sin datos",
};
const COLOR_CLASE: Record<ClaseABC, string> = {
  A: "var(--status-error)",
  B: "var(--status-warning)",
  C: "var(--text-muted)",
};

function Chip({ color, children }: { color: string; children: React.ReactNode }) {
  return (
    <span
      className="inline-block border px-1.5 py-0.5 font-mono text-[10px] font-bold uppercase tracking-widest"
      style={{ color, borderColor: color }}
    >
      {children}
    </span>
  );
}

function Kpi({ etiqueta, valor, nota }: { etiqueta: string; valor: string; nota?: string }) {
  return (
    <div className="border-2 border-[var(--text-primary)] bg-[var(--bg-surface)] p-3">
      <p className="font-mono text-[10px] font-bold uppercase tracking-widest text-[var(--text-muted)]">
        {etiqueta}
      </p>
      <p className="mt-1 font-mono text-lg font-bold text-[var(--text-primary)]">{valor}</p>
      {nota && <p className="mt-0.5 text-xs text-[var(--text-muted)]">{nota}</p>}
    </div>
  );
}

function aAnalisis(p: Partida): PartidaPresupuesto {
  return {
    id: p.id,
    codigo: p.codigo,
    descripcion: p.descripcion,
    unidad: p.unidad,
    cantidad: p.cantidad,
    precioUnitario: p.precioUnitario,
    subtotal: p.subtotal,
    avancePct: p.avancePct,
    cantidadEjecutada: p.cantidadEjecutada ?? p.metradoEjecutado,
    costoIncurridoTotal: p.costoIncurridoTotal,
    costoComprometido: p.costoComprometido,
    especialidad: p.especialidad,
  };
}

export default function AnalisisPresupuestoPage() {
  const { proyectoId } = useProyectoActivo();
  const [partidas, setPartidas] = useState<Partida[] | null>(null);
  const [pestana, setPestana] = useState<Pestana>("control");
  const [variaciones, setVariaciones] = useState<Record<string, string>>({});

  useEffect(() => {
    if (!proyectoId) return;
    setPartidas(null);
    const cancelar = presupuestoMaestroService.subscribeToPartidas(proyectoId, setPartidas);
    return () => cancelar?.();
  }, [proyectoId]);

  const datos = useMemo(() => (partidas ?? []).map(aAnalisis), [partidas]);
  const control = useMemo(() => controlarPresupuesto(datos), [datos]);
  const pareto = useMemo(() => paretoPartidas(datos), [datos]);
  const auditoria = useMemo(() => auditarPresupuesto(datos), [datos]);
  const peores = useMemo(() => peoresDesviaciones(control.filas, 8), [control.filas]);

  const especialidades = useMemo(
    () => [...new Set(datos.map((d) => d.especialidad?.trim() || ESPECIALIDAD_POR_DEFECTO))].sort(),
    [datos],
  );
  const escenarios = useMemo(
    () =>
      especialidades
        .map((e) => ({ e, v: Number(variaciones[e]) }))
        .filter((x) => Number.isFinite(x.v) && x.v !== 0)
        .map((x) => ({
          id: x.e,
          nombre: x.e,
          filtro: { especialidad: x.e },
          variacionPct: x.v,
        })),
    [especialidades, variaciones],
  );
  const sensibilidad = useMemo(
    () =>
      simularEscenarios(
        datos,
        escenarios,
        (cd) => calcularCierreFinanciero(cd, CONFIGURACION_ECONOMICA_DEFAULT).totalPresupuesto,
      ),
    [datos, escenarios],
  );

  const t = control.totales;

  return (
    <div className="relative mx-auto w-full max-w-7xl p-4 @3xl:p-8 @6xl:p-12">
      <EncabezadoPagina
        icono={Activity}
        seccion="Presupuesto"
        titulo="Análisis del presupuesto"
        descripcion="Dónde está el costo, qué partidas se desvían, qué errores trae el presupuesto y cuánto cambia el total si suben los precios."
      />

      {!proyectoId ? (
        <p className="text-sm text-[var(--text-muted)]">Selecciona un proyecto para analizar su presupuesto.</p>
      ) : partidas === null ? (
        <p className="text-sm text-[var(--text-muted)]">Cargando partidas…</p>
      ) : partidas.length === 0 ? (
        <p className="text-sm text-[var(--text-muted)]">
          Este proyecto aún no tiene partidas en el presupuesto maestro.
        </p>
      ) : (
        <>
          <div className="mb-6 grid grid-cols-2 gap-3 @3xl:grid-cols-4">
            <Kpi etiqueta="Presupuesto" valor={formatCLP(t.presupuesto)} />
            <Kpi
              etiqueta="Costo real"
              valor={formatCLP(t.costoReal)}
              nota={`Comprometido: ${formatCLP(t.comprometido)}`}
            />
            <Kpi
              etiqueta="Cierre estimado"
              valor={formatCLP(t.estimadoAlCierre)}
              nota={
                t.desviacionProyectada < 0
                  ? `Sobrecosto proyectado ${formatCLP(-t.desviacionProyectada)}`
                  : "Dentro del presupuesto"
              }
            />
            <Kpi
              etiqueta="Avance ponderado"
              valor={pct(t.avance)}
              nota={t.cpi !== null ? `CPI ${t.cpi.toFixed(2)}` : "CPI sin datos"}
            />
          </div>

          <div role="tablist" aria-label="Secciones del análisis" className="mb-4 flex flex-wrap gap-2">
            {PESTANAS.map(({ id, etiqueta, icono: Icono }) => (
              <button
                key={id}
                type="button"
                role="tab"
                aria-selected={pestana === id}
                onClick={() => setPestana(id)}
                className={`flex min-h-[44px] items-center gap-2 border-2 border-[var(--text-primary)] px-3 font-mono text-xs font-bold uppercase tracking-widest ${
                  pestana === id
                    ? "bg-[var(--text-primary)] text-[var(--bg-surface)]"
                    : "bg-[var(--bg-surface)] text-[var(--text-primary)]"
                }`}
              >
                <Icono size={14} aria-hidden />
                {etiqueta}
                {id === "auditoria" && auditoria.hallazgos.length > 0 && (
                  <span className="ml-1">({auditoria.hallazgos.length})</span>
                )}
              </button>
            ))}
          </div>

          {pestana === "control" && (
            <section aria-label="Control por partida" className="space-y-6">
              <div>
                <h2 className="mb-2 font-mono text-xs font-bold uppercase tracking-widest text-[var(--text-muted)]">
                  Partidas con mayor sobrecosto proyectado
                </h2>
                {peores.length === 0 ? (
                  <p className="flex items-center gap-2 text-sm text-[var(--text-primary)]">
                    <CheckCircle2 size={16} style={{ color: "var(--status-success)" }} aria-hidden />
                    Ninguna partida proyecta cerrar sobre su presupuesto con los datos actuales.
                  </p>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full min-w-[640px] border-collapse text-sm">
                      <thead>
                        <tr className="border-b-2 border-[var(--text-primary)] text-left font-mono text-[10px] uppercase tracking-widest text-[var(--text-muted)]">
                          <th className="py-2 pr-3">Partida</th>
                          <th className="py-2 pr-3 text-right">Presupuesto</th>
                          <th className="py-2 pr-3 text-right">Real</th>
                          <th className="py-2 pr-3 text-right">Avance</th>
                          <th className="py-2 pr-3 text-right">Cierre estimado</th>
                          <th className="py-2 text-right">Desviación</th>
                        </tr>
                      </thead>
                      <tbody>
                        {peores.map((c) => (
                          <tr key={c.id} className="border-b border-[var(--border-subtle)]">
                            <td className="py-2 pr-3">
                              <span className="font-mono text-xs text-[var(--text-muted)]">{c.codigo}</span>{" "}
                              {c.descripcion}
                              <div className="mt-1 flex flex-wrap gap-1">
                                <Chip color={COLOR_ESTADO[c.estado]}>{ETIQUETA_ESTADO[c.estado]}</Chip>
                              </div>
                            </td>
                            <td className="py-2 pr-3 text-right font-mono">{formatCLP(c.presupuesto)}</td>
                            <td className="py-2 pr-3 text-right font-mono">{formatCLP(c.costoReal)}</td>
                            <td className="py-2 pr-3 text-right font-mono">{pct(c.avance, 0)}</td>
                            <td className="py-2 pr-3 text-right font-mono">{formatCLP(c.estimadoAlCierre)}</td>
                            <td className="py-2 text-right font-mono" style={{ color: "var(--status-error)" }}>
                              {formatCLP(c.desviacionProyectada)} ({pct(c.desviacionPct)})
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
                <p className="mt-2 text-xs text-[var(--text-muted)]">
                  Cierre estimado = costo real ÷ avance, y nunca menor a real + comprometido. Una partida es
                  «crítica» si proyecta pasarse más de 10 % (criterio de gestión de ObraPro).
                </p>
              </div>

              <div>
                <h2 className="mb-2 font-mono text-xs font-bold uppercase tracking-widest text-[var(--text-muted)]">
                  Por especialidad
                </h2>
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[560px] border-collapse text-sm">
                    <thead>
                      <tr className="border-b-2 border-[var(--text-primary)] text-left font-mono text-[10px] uppercase tracking-widest text-[var(--text-muted)]">
                        <th className="py-2 pr-3">Especialidad</th>
                        <th className="py-2 pr-3 text-right">Presupuesto</th>
                        <th className="py-2 pr-3 text-right">Real</th>
                        <th className="py-2 pr-3 text-right">Avance</th>
                        <th className="py-2 text-right">Desviación proyectada</th>
                      </tr>
                    </thead>
                    <tbody>
                      {Object.entries(control.porEspecialidad).map(([nombre, x]) => (
                        <tr key={nombre} className="border-b border-[var(--border-subtle)]">
                          <td className="py-2 pr-3">{nombre}</td>
                          <td className="py-2 pr-3 text-right font-mono">{formatCLP(x.presupuesto)}</td>
                          <td className="py-2 pr-3 text-right font-mono">{formatCLP(x.costoReal)}</td>
                          <td className="py-2 pr-3 text-right font-mono">{pct(x.avance, 0)}</td>
                          <td
                            className="py-2 text-right font-mono"
                            style={{ color: x.desviacionProyectada < 0 ? "var(--status-error)" : undefined }}
                          >
                            {formatCLP(x.desviacionProyectada)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </section>
          )}

          {pestana === "pareto" && (
            <section aria-label="Pareto ABC" className="space-y-4">
              <div className="grid grid-cols-3 gap-3">
                {(["A", "B", "C"] as const).map((c) => (
                  <Kpi
                    key={c}
                    etiqueta={`Clase ${c}`}
                    valor={pct(pareto.porClase[c].pct)}
                    nota={`${pareto.porClase[c].partidas} partidas`}
                  />
                ))}
              </div>
              <p className="text-xs text-[var(--text-muted)]">
                Clase A: las partidas que concentran hasta el primer 80 % del costo; B hasta 95 %; C el resto.
                Es donde conviene cotizar, negociar y controlar primero.
              </p>
              <div className="overflow-x-auto">
                <table className="w-full min-w-[560px] border-collapse text-sm">
                  <thead>
                    <tr className="border-b-2 border-[var(--text-primary)] text-left font-mono text-[10px] uppercase tracking-widest text-[var(--text-muted)]">
                      <th className="py-2 pr-3">Clase</th>
                      <th className="py-2 pr-3">Partida</th>
                      <th className="py-2 pr-3 text-right">Monto</th>
                      <th className="py-2 pr-3 text-right">% del total</th>
                      <th className="py-2 text-right">% acumulado</th>
                    </tr>
                  </thead>
                  <tbody>
                    {pareto.filas.slice(0, 40).map((f) => (
                      <tr key={f.id} className="border-b border-[var(--border-subtle)]">
                        <td className="py-2 pr-3">
                          <Chip color={COLOR_CLASE[f.clase]}>{f.clase}</Chip>
                        </td>
                        <td className="py-2 pr-3">
                          <span className="font-mono text-xs text-[var(--text-muted)]">{f.codigo}</span>{" "}
                          {f.descripcion}
                        </td>
                        <td className="py-2 pr-3 text-right font-mono">{formatCLP(f.monto)}</td>
                        <td className="py-2 pr-3 text-right font-mono">{pct(f.pct)}</td>
                        <td className="py-2 text-right font-mono">{pct(f.pctAcumulado)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              {pareto.filas.length > 40 && (
                <p className="text-xs text-[var(--text-muted)]">
                  Se muestran las 40 partidas de mayor monto de {pareto.filas.length}.
                </p>
              )}
            </section>
          )}

          {pestana === "auditoria" && (
            <section aria-label="Auditoría del presupuesto" className="space-y-3">
              {auditoria.hallazgos.length === 0 ? (
                <p className="flex items-center gap-2 text-sm text-[var(--text-primary)]">
                  <CheckCircle2 size={16} style={{ color: "var(--status-success)" }} aria-hidden />
                  No se encontraron errores de aritmética, duplicados ni rangos en las {partidas.length} partidas.
                </p>
              ) : (
                <>
                  <p className="text-sm text-[var(--text-primary)]">
                    {auditoria.errores} errores y {auditoria.advertencias} advertencias en{" "}
                    {auditoria.partidasConHallazgos} partidas.
                  </p>
                  <ul className="space-y-2">
                    {auditoria.hallazgos.slice(0, 100).map((h, i) => (
                      <li
                        key={`${h.partidaId}-${h.regla}-${i}`}
                        className="border-2 border-[var(--text-primary)] bg-[var(--bg-surface)] p-3 text-sm"
                      >
                        <div className="mb-1 flex flex-wrap items-center gap-2">
                          <Chip color={h.severidad === "ERROR" ? "var(--status-error)" : "var(--status-warning)"}>
                            {h.severidad === "ERROR" ? "Error" : "Advertencia"}
                          </Chip>
                          <span className="font-mono text-xs text-[var(--text-muted)]">{h.codigo}</span>
                        </div>
                        {h.mensaje}
                      </li>
                    ))}
                  </ul>
                </>
              )}
              <p className="text-xs text-[var(--text-muted)]">
                Solo revisa lo verificable con los propios datos: aritmética, duplicados y rangos. No juzga si un
                precio es «de mercado» ni cita normativa.
              </p>
            </section>
          )}

          {pestana === "escenarios" && (
            <section aria-label="Escenarios de precio" className="space-y-4">
              <p className="text-sm text-[var(--text-primary)]">
                Indica cuánto sube (+) o baja (−) el precio de cada especialidad y mira el efecto en el costo
                directo y en el total.
              </p>
              <div className="grid grid-cols-1 gap-3 @2xl:grid-cols-2 @5xl:grid-cols-3">
                {especialidades.map((e) => (
                  <label
                    key={e}
                    className="flex items-center justify-between gap-3 border-2 border-[var(--text-primary)] bg-[var(--bg-surface)] p-3"
                  >
                    <span className="text-sm text-[var(--text-primary)]">{e}</span>
                    <span className="flex items-center gap-1">
                      <input
                        type="number"
                        inputMode="decimal"
                        step={0.5}
                        value={variaciones[e] ?? ""}
                        placeholder="0"
                        onChange={(ev) => setVariaciones((v) => ({ ...v, [e]: ev.target.value }))}
                        className="min-h-[44px] w-20 border-2 border-[var(--text-primary)] bg-[var(--bg-surface)] px-2 text-right font-mono text-sm font-bold text-[var(--text-primary)]"
                        aria-label={`Variación de precio de ${e}, en porcentaje`}
                      />
                      <span className="font-mono text-sm">%</span>
                    </span>
                  </label>
                ))}
              </div>
              <div className="grid grid-cols-2 gap-3 @3xl:grid-cols-4">
                <Kpi etiqueta="Costo directo base" valor={formatCLP(sensibilidad.base.costoDirecto)} />
                <Kpi
                  etiqueta="Costo directo con escenario"
                  valor={formatCLP(sensibilidad.combinado.costoDirectoNuevo)}
                  nota={`${sensibilidad.combinado.deltaCostoDirecto >= 0 ? "+" : ""}${formatCLP(sensibilidad.combinado.deltaCostoDirecto)}`}
                />
                <Kpi
                  etiqueta="Total con cierre"
                  valor={formatCLP(sensibilidad.combinado.totalConCierre ?? 0)}
                  nota={`${(sensibilidad.combinado.deltaTotalConCierre ?? 0) >= 0 ? "+" : ""}${formatCLP(sensibilidad.combinado.deltaTotalConCierre ?? 0)}`}
                />
                <Kpi etiqueta="Variación del costo directo" valor={pct(sensibilidad.combinado.deltaPct)} />
              </div>
              <p className="text-xs text-[var(--text-muted)]">
                El total usa la configuración económica por defecto de ObraPro (gastos generales, imprevistos,
                utilidad e IVA): son valores semilla sin respaldo normativo; ajústalos a tu contrato en el pie de
                presupuesto.
              </p>
            </section>
          )}
        </>
      )}
    </div>
  );
}
