"use client";

import { useEffect, useMemo, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Activity, AlertTriangle, BarChart3, CheckCircle2, Ruler, SlidersHorizontal } from "lucide-react";
import { EncabezadoPagina } from "@/components/ui/EncabezadoPagina";
import {
  B2BBadge,
  B2BButton,
  B2BEmptyState,
  B2BKpi,
  B2BLoadingState,
  B2BPanel,
  B2BTable,
  type B2BBadgeTono,
} from "@/components/b2b";
import { useProyectoActivo } from "@/hooks/useProyectoActivo";
import { formatCLP, formatFechaHoraChile, formatNumeroDecimal } from "@/lib/formato";
import { obtenerCubicacionesProyecto } from "@/lib/repositories/cubicacionRepo";
import type { LineaCubicacion } from "@/types/cubicacion";
import {
  presupuestoMaestroService,
  type Partida,
} from "@/lib/services/presupuestoMaestroService";
import {
  aLineaConciliable,
  auditarPresupuesto,
  conciliarCubicacionPresupuesto,
  controlarPresupuesto,
  paretoPartidas,
  peoresDesviaciones,
  simularEscenarios,
  ESPECIALIDAD_POR_DEFECTO,
  type ClaseABC,
  type EstadoConciliacion,
  type EstadoControl,
  type PartidaPresupuesto,
} from "@/lib/domain/presupuesto";
import { calcularCierreFinanciero } from "@/lib/domain/economia/cierreFinanciero";
import { CONFIGURACION_ECONOMICA_DEFAULT } from "@/lib/domain/economia/defaults";
import type { ConfiguracionEconomica } from "@/lib/domain/economia/tipos";
import { configuracionEconomicaService } from "@/lib/services/configuracionEconomicaService";

type Pestana = "control" | "cubicacion" | "pareto" | "auditoria" | "escenarios";

const PESTANAS: { id: Pestana; etiqueta: string; icono: typeof Activity }[] = [
  { id: "control", etiqueta: "Control", icono: Activity },
  { id: "cubicacion", etiqueta: "Cubicación", icono: Ruler },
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

const TONO_ESTADO: Record<EstadoControl, B2BBadgeTono> = {
  OK: "ok",
  ATENCION: "pro",
  CRITICO: "alerta",
  SIN_DATOS: "neutro",
};
const ETIQUETA_ESTADO: Record<EstadoControl, string> = {
  OK: "En rango",
  ATENCION: "Atención",
  CRITICO: "Crítica",
  SIN_DATOS: "Sin datos",
};
const TONO_CONCILIACION: Record<EstadoConciliacion, B2BBadgeTono> = {
  CUADRA: "ok",
  SOBRE_CUBICADO: "alerta",
  BAJO_CUBICADO: "pro",
  SIN_CUBICAR: "neutro",
  SIN_CANTIDAD: "neutro",
};
const ETIQUETA_CONCILIACION: Record<EstadoConciliacion, string> = {
  CUADRA: "Cuadra",
  SOBRE_CUBICADO: "Falta presupuesto",
  BAJO_CUBICADO: "Sobra presupuesto",
  SIN_CUBICAR: "Sin cubicar",
  SIN_CANTIDAD: "Sin cantidad",
};
/** Orden de lectura: primero lo que cuesta plata, al final lo que no tiene datos. */
const ORDEN_CONCILIACION: Record<EstadoConciliacion, number> = {
  SOBRE_CUBICADO: 0,
  BAJO_CUBICADO: 1,
  SIN_CUBICAR: 2,
  CUADRA: 3,
  SIN_CANTIDAD: 4,
};

interface CubicacionGuardada {
  nombre?: string;
  updatedAt?: string;
  lineas?: LineaCubicacion[];
}

const TONO_CLASE: Record<ClaseABC, B2BBadgeTono> = {
  A: "alerta",
  B: "pro",
  C: "neutro",
};

const CABECERA_TABLA =
  "border-b border-[var(--text-primary)] bg-[var(--bg-elevated)] text-left font-mono text-caption uppercase tracking-widest text-[var(--text-muted)]";
const TITULO_SECCION =
  "mb-2 font-mono text-caption font-bold uppercase tracking-widest text-[var(--text-muted)]";
const TRANSICION = {
  initial: { opacity: 0, y: 8 },
  animate: { opacity: 1, y: 0 },
  exit: { opacity: 0, y: -6 },
  transition: { duration: 0.16 },
};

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
  const [cubicacion, setCubicacion] = useState<CubicacionGuardada | null | undefined>(undefined);
  const [errorCubicacion, setErrorCubicacion] = useState(false);
  // Configuración económica de ESTA obra (gastos generales itemizados,
  // bases de utilidad e imprevistos). Antes la sensibilidad usaba la semilla.
  const [configEconomica, setConfigEconomica] = useState<ConfiguracionEconomica | null>(null);
  useEffect(() => {
    if (!proyectoId) return;
    let activo = true;
    configuracionEconomicaService.getVigente(proyectoId).then((c) => {
      if (activo) setConfigEconomica(c);
    });
    return () => {
      activo = false;
    };
  }, [proyectoId]);

  useEffect(() => {
    if (!proyectoId) return;
    setPartidas(null);
    const cancelar = presupuestoMaestroService.subscribeToPartidas(proyectoId, setPartidas);
    return () => cancelar?.();
  }, [proyectoId]);

  // Se concilia la cubicación guardada más reciente: es la misma que la
  // sincronización lleva al presupuesto maestro.
  useEffect(() => {
    if (!proyectoId) return;
    let vigente = true;
    setCubicacion(undefined);
    setErrorCubicacion(false);
    obtenerCubicacionesProyecto(proyectoId)
      .then((lista) => {
        if (vigente) setCubicacion((lista[0] as CubicacionGuardada | undefined) ?? null);
      })
      .catch(() => {
        if (vigente) {
          setErrorCubicacion(true);
          setCubicacion(null);
        }
      });
    return () => {
      vigente = false;
    };
  }, [proyectoId]);

  const datos = useMemo(() => (partidas ?? []).map(aAnalisis), [partidas]);
  const conciliacion = useMemo(() => {
    const lineas = (cubicacion?.lineas ?? []).map(aLineaConciliable);
    // El módulo de cubicación aún guarda todas las líneas como borrador: se
    // aceptan todos los estados activos y la pantalla lo declara.
    const r = conciliarCubicacionPresupuesto(datos, lineas, {
      estadosQueRespaldan: ["APROBADO", "EN_REVISION", "OBSERVADO", "BORRADOR", "REQUIERE_RECUBICACION"],
    });
    const filas = [...r.filas].sort(
      (a, b) => ORDEN_CONCILIACION[a.estado] - ORDEN_CONCILIACION[b.estado] || Math.abs(b.impacto) - Math.abs(a.impacto),
    );
    return { ...r, filas, hayLineas: lineas.length > 0, sinAprobar: lineas.some((l) => l.estado !== "APROBADO") };
  }, [datos, cubicacion]);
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
        (cd) => calcularCierreFinanciero(cd, configEconomica ?? CONFIGURACION_ECONOMICA_DEFAULT).totalPresupuesto,
      ),
    [datos, escenarios, configEconomica],
  );

  const t = control.totales;

  return (
    <div className="relative mx-auto w-full max-w-7xl p-4 @3xl:p-8">
      <EncabezadoPagina
        icono={Activity}
        seccion="Presupuesto"
        titulo="Análisis del presupuesto"
        descripcion="Dónde está el costo, qué partidas se desvían, qué errores trae el presupuesto y cuánto cambia el total si suben los precios."
      />

      {!proyectoId ? (
        <B2BEmptyState titulo="Sin obra seleccionada" detalle="Selecciona una obra para analizar su presupuesto." />
      ) : partidas === null ? (
        <B2BLoadingState mensaje="Cargando partidas del presupuesto" />
      ) : partidas.length === 0 ? (
        <B2BEmptyState
          titulo="Sin partidas"
          detalle="Esta obra aún no tiene partidas en el presupuesto maestro."
        />
      ) : (
        <>
          <div className="mb-6 grid grid-cols-2 gap-4 @3xl:grid-cols-4">
            <B2BKpi etiqueta="Presupuesto" valor={formatCLP(t.presupuesto)} />
            <B2BKpi
              etiqueta="Costo real"
              valor={formatCLP(t.costoReal)}
              nota={`Comprometido: ${formatCLP(t.comprometido)}`}
            />
            <B2BKpi
              etiqueta="Cierre estimado"
              valor={formatCLP(t.estimadoAlCierre)}
              nota={
                t.desviacionProyectada < 0
                  ? `Sobrecosto proyectado ${formatCLP(-t.desviacionProyectada)}`
                  : "Dentro del presupuesto"
              }
            />
            <B2BKpi
              etiqueta="Avance ponderado"
              valor={pct(t.avance)}
              nota={t.cpi !== null ? `CPI de las partidas ${formatNumeroDecimal(t.cpi, 2)} (sin costos de la obra no asignados)` : "CPI sin datos"}
            />
          </div>

          <div role="tablist" aria-label="Secciones del análisis" className="mb-4 flex flex-wrap gap-2">
            {PESTANAS.map(({ id, etiqueta, icono: Icono }) => (
              <B2BButton
                key={id}
                type="button"
                role="tab"
                aria-selected={pestana === id}
                onClick={() => setPestana(id)}
                variant={pestana === id ? "primary" : "outline"}
                tamano="lg"
                icon={Icono}
              >
                {etiqueta}
                {id === "auditoria" && auditoria.hallazgos.length > 0 && (
                  <span className="ml-1">({auditoria.hallazgos.length})</span>
                )}
                {id === "cubicacion" && conciliacion.hallazgos.length > 0 && (
                  <span className="ml-1">({conciliacion.hallazgos.length})</span>
                )}
              </B2BButton>
            ))}
          </div>

          <AnimatePresence mode="wait">
          {pestana === "control" && (
            <motion.section key="control" {...TRANSICION} aria-label="Control por partida" className="space-y-6">
              <div>
                <h2 className={TITULO_SECCION}>
                  Partidas con mayor sobrecosto proyectado
                </h2>
                {peores.length === 0 ? (
                  <p className="flex items-center gap-2 text-cuerpo text-[var(--text-primary)]">
                    <CheckCircle2 size={16} style={{ color: "var(--status-success)" }} aria-hidden />
                    Ninguna partida proyecta cerrar sobre su presupuesto con los datos actuales.
                  </p>
                ) : (
                  <B2BTable className="overflow-x-auto">
                    <table className="w-full min-w-[640px] border-collapse text-cuerpo">
                      <thead>
                        <tr className={CABECERA_TABLA}>
                          <th className="px-4 py-2">Partida</th>
                          <th className="px-4 py-2 text-right">Presupuesto</th>
                          <th className="px-4 py-2 text-right">Real</th>
                          <th className="px-4 py-2 text-right">Avance</th>
                          <th className="px-4 py-2 text-right">Cierre estimado</th>
                          <th className="px-4 py-2 text-right">Desviación</th>
                        </tr>
                      </thead>
                      <tbody>
                        {peores.map((c) => (
                          <tr key={c.id} className="border-b border-[var(--border-subtle)]">
                            <td className="px-4 py-2">
                              <span className="whitespace-nowrap font-mono text-caption text-[var(--text-muted)]">{c.codigo}</span>{" "}
                              {c.descripcion}
                              <div className="mt-2 flex flex-wrap gap-2">
                                <B2BBadge tono={TONO_ESTADO[c.estado]}>{ETIQUETA_ESTADO[c.estado]}</B2BBadge>
                              </div>
                            </td>
                            <td className="px-4 py-2 text-right font-mono">{formatCLP(c.presupuesto)}</td>
                            <td className="px-4 py-2 text-right font-mono">{formatCLP(c.costoReal)}</td>
                            <td className="px-4 py-2 text-right font-mono">{pct(c.avance, 0)}</td>
                            <td className="px-4 py-2 text-right font-mono">{formatCLP(c.estimadoAlCierre)}</td>
                            <td className="px-4 py-2 text-right font-mono" style={{ color: "var(--status-error)" }}>
                              {formatCLP(c.desviacionProyectada)} ({pct(c.desviacionPct)})
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </B2BTable>
                )}
                <p className="mt-2 text-caption text-[var(--text-muted)]">
                  Cierre estimado = costo real ÷ avance, y nunca menor a real + comprometido. Una partida es
                  «crítica» si proyecta pasarse más de 10 % (criterio de gestión de ObraPro).
                </p>
              </div>

              <div>
                <h2 className={TITULO_SECCION}>
                  Por especialidad
                </h2>
                <B2BTable className="overflow-x-auto">
                  <table className="w-full min-w-[560px] border-collapse text-cuerpo">
                    <thead>
                      <tr className={CABECERA_TABLA}>
                        <th className="px-4 py-2">Especialidad</th>
                        <th className="px-4 py-2 text-right">Presupuesto</th>
                        <th className="px-4 py-2 text-right">Real</th>
                        <th className="px-4 py-2 text-right">Avance</th>
                        <th className="px-4 py-2 text-right">Desviación proyectada</th>
                      </tr>
                    </thead>
                    <tbody>
                      {Object.entries(control.porEspecialidad).map(([nombre, x]) => (
                        <tr key={nombre} className="border-b border-[var(--border-subtle)]">
                          <td className="px-4 py-2">{nombre}</td>
                          <td className="px-4 py-2 text-right font-mono">{formatCLP(x.presupuesto)}</td>
                          <td className="px-4 py-2 text-right font-mono">{formatCLP(x.costoReal)}</td>
                          <td className="px-4 py-2 text-right font-mono">{pct(x.avance, 0)}</td>
                          <td
                            className="px-4 py-2 text-right font-mono"
                            style={{ color: x.desviacionProyectada < 0 ? "var(--status-error)" : undefined }}
                          >
                            {formatCLP(x.desviacionProyectada)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </B2BTable>
              </div>
            </motion.section>
          )}

          {pestana === "cubicacion" && (
            <motion.section key="cubicacion" {...TRANSICION} aria-label="Conciliación con la cubicación" className="space-y-4">
              {cubicacion === undefined ? (
                <B2BLoadingState mensaje="Cargando la cubicación de la obra" />
              ) : errorCubicacion ? (
                <B2BEmptyState titulo="No se pudo leer la cubicación" detalle="Reintenta en unos minutos." />
              ) : !conciliacion.hayLineas ? (
                <B2BEmptyState
                  titulo="Sin cubicación guardada"
                  detalle="Guarda una cubicación de la obra para compararla con las cantidades del presupuesto."
                />
              ) : (
                <>
                  <p className="text-cuerpo text-[var(--text-primary)]">
                    Cubicación «{cubicacion?.nombre || "sin nombre"}», guardada{" "}
                    {formatFechaHoraChile(cubicacion?.updatedAt)}. Se compara su cantidad neta con la cantidad de
                    cada partida y la diferencia se valoriza al precio unitario.
                  </p>
                  {conciliacion.sinAprobar && (
                    <B2BPanel relleno="compacto" className="border-[var(--status-warning)] text-cuerpo">
                      La cubicación incluye líneas que aún no están aprobadas: la comparación es preliminar.
                    </B2BPanel>
                  )}
                  <div className="grid grid-cols-2 gap-4 @3xl:grid-cols-4">
                    <B2BKpi
                      etiqueta="Partidas que cuadran"
                      valor={`${conciliacion.resumen.cuadran} de ${conciliacion.resumen.partidas}`}
                      nota="Tolerancia 2 % (criterio ObraPro)"
                    />
                    <B2BKpi
                      etiqueta="Falta presupuesto"
                      valor={formatCLP(conciliacion.resumen.faltante)}
                      nota={`${conciliacion.resumen.sobreCubicadas} partidas con más cantidad cubicada`}
                      alerta={conciliacion.resumen.faltante > 0}
                    />
                    <B2BKpi
                      etiqueta="Sobra presupuesto"
                      valor={formatCLP(conciliacion.resumen.sobrante)}
                      nota={`${conciliacion.resumen.bajoCubicadas} partidas con menos cantidad cubicada`}
                    />
                    <B2BKpi
                      etiqueta="Monto con respaldo"
                      valor={pct(conciliacion.resumen.coberturaMonto, 0)}
                      nota={`${conciliacion.resumen.sinCubicar} partidas sin cubicar`}
                    />
                  </div>

                  {conciliacion.hallazgos.length > 0 && (
                    <div>
                      <h2 className={TITULO_SECCION}>Observaciones de la cubicación</h2>
                      <ul className="space-y-2">
                        {conciliacion.hallazgos.slice(0, 50).map((h, i) => (
                          <li key={`${h.tipo}-${h.lineaIds.join("-")}-${i}`}>
                            <B2BPanel relleno="compacto" className="text-cuerpo">
                              <div className="mb-2">
                                <B2BBadge tono={h.tipo === "DOBLE_CONTEO" ? "alerta" : "pro"}>
                                  {h.tipo === "LINEA_HUERFANA"
                                    ? "Sin partida"
                                    : h.tipo === "UNIDAD_INCOMPATIBLE"
                                      ? "Unidad distinta"
                                      : h.tipo === "DOBLE_CONTEO"
                                        ? "Posible doble conteo"
                                        : "Cantidad no válida"}
                                </B2BBadge>
                              </div>
                              {h.mensaje}
                            </B2BPanel>
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}

                  <B2BTable className="overflow-x-auto">
                    <table className="w-full min-w-[720px] border-collapse text-cuerpo">
                      <thead>
                        <tr className={CABECERA_TABLA}>
                          <th className="px-4 py-2">Partida</th>
                          <th className="px-4 py-2 text-right">Presupuesto</th>
                          <th className="px-4 py-2 text-right">Cubicado</th>
                          <th className="px-4 py-2 text-right">Diferencia</th>
                          <th className="px-4 py-2 text-right">Impacto</th>
                        </tr>
                      </thead>
                      <tbody>
                        {conciliacion.filas.map((f) => (
                          <tr key={f.partidaId} className="border-b border-[var(--border-subtle)]">
                            <td className="px-4 py-2">
                              <span className="whitespace-nowrap font-mono text-caption text-[var(--text-muted)]">{f.codigo}</span>{" "}
                              {f.descripcion}
                              <div className="mt-2">
                                <B2BBadge tono={TONO_CONCILIACION[f.estado]}>{ETIQUETA_CONCILIACION[f.estado]}</B2BBadge>
                              </div>
                            </td>
                            <td className="px-4 py-2 text-right font-mono">
                              {formatNumeroDecimal(f.cantidadPresupuesto, 2)} {f.unidad}
                            </td>
                            <td className="px-4 py-2 text-right font-mono">
                              {f.lineasAprobadas > 0 ? `${formatNumeroDecimal(f.cantidadAprobada, 2)} ${f.unidad}` : "Sin registro"}
                            </td>
                            <td className="px-4 py-2 text-right font-mono">
                              {f.lineasAprobadas > 0 && f.diferenciaPct !== null
                                ? `${formatNumeroDecimal(f.diferencia, 2)} (${pct(f.diferenciaPct)})`
                                : "Sin registro"}
                            </td>
                            <td
                              className="px-4 py-2 text-right font-mono"
                              style={{ color: f.impacto > 0 ? "var(--status-error)" : undefined }}
                            >
                              {f.lineasAprobadas > 0 ? formatCLP(f.impacto) : "Sin registro"}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </B2BTable>
                  <p className="text-caption text-[var(--text-muted)]">
                    El vínculo línea → partida es explícito (clave de cubicación); nada se asocia por parecido de
                    nombre. Se usa la cantidad neta: la merma la aplica el APU, por lo que sumarla aquí la cobraría dos
                    veces.
                  </p>
                </>
              )}
            </motion.section>
          )}

          {pestana === "pareto" && (
            <motion.section key="pareto" {...TRANSICION} aria-label="Pareto ABC" className="space-y-4">
              <div className="grid grid-cols-1 @sm:grid-cols-3 gap-4">
                {(["A", "B", "C"] as const).map((c) => (
                  <B2BKpi
                    key={c}
                    etiqueta={`Clase ${c}`}
                    valor={pct(pareto.porClase[c].pct)}
                    nota={`${pareto.porClase[c].partidas} partidas`}
                  />
                ))}
              </div>
              <p className="text-caption text-[var(--text-muted)]">
                Clase A: las partidas que concentran hasta el primer 80 % del costo; B hasta 95 %; C el resto.
                Es donde conviene cotizar, negociar y controlar primero.
              </p>
              <B2BTable className="overflow-x-auto">
                <table className="w-full min-w-[560px] border-collapse text-cuerpo">
                  <thead>
                    <tr className={CABECERA_TABLA}>
                      <th className="px-4 py-2">Clase</th>
                      <th className="px-4 py-2">Partida</th>
                      <th className="px-4 py-2 text-right">Monto</th>
                      <th className="px-4 py-2 text-right">% del total</th>
                      <th className="px-4 py-2 text-right">% acumulado</th>
                    </tr>
                  </thead>
                  <tbody>
                    {pareto.filas.slice(0, 40).map((f) => (
                      <tr key={f.id} className="border-b border-[var(--border-subtle)]">
                        <td className="px-4 py-2">
                          <B2BBadge tono={TONO_CLASE[f.clase]}>{f.clase}</B2BBadge>
                        </td>
                        <td className="px-4 py-2">
                          <span className="whitespace-nowrap font-mono text-caption text-[var(--text-muted)]">{f.codigo}</span>{" "}
                          {f.descripcion}
                        </td>
                        <td className="px-4 py-2 text-right font-mono">{formatCLP(f.monto)}</td>
                        <td className="px-4 py-2 text-right font-mono">{pct(f.pct)}</td>
                        <td className="px-4 py-2 text-right font-mono">{pct(f.pctAcumulado)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </B2BTable>
              {pareto.filas.length > 40 && (
                <p className="text-caption text-[var(--text-muted)]">
                  Se muestran las 40 partidas de mayor monto de {pareto.filas.length}.
                </p>
              )}
            </motion.section>
          )}

          {pestana === "auditoria" && (
            <motion.section key="auditoria" {...TRANSICION} aria-label="Auditoría del presupuesto" className="space-y-4">
              {auditoria.hallazgos.length === 0 ? (
                <p className="flex items-center gap-2 text-cuerpo text-[var(--text-primary)]">
                  <CheckCircle2 size={16} style={{ color: "var(--status-success)" }} aria-hidden />
                  No se encontraron errores de aritmética, duplicados ni rangos en las {partidas.length} partidas.
                </p>
              ) : (
                <>
                  <p className="text-cuerpo text-[var(--text-primary)]">
                    {auditoria.errores} errores y {auditoria.advertencias} advertencias en{" "}
                    {auditoria.partidasConHallazgos} partidas.
                  </p>
                  <ul className="space-y-2">
                    {auditoria.hallazgos.slice(0, 100).map((h, i) => (
                      <li key={`${h.partidaId}-${h.regla}-${i}`}>
                        <B2BPanel relleno="compacto" className="text-cuerpo">
                        <div className="mb-2 flex flex-wrap items-center gap-2">
                          <B2BBadge tono={h.severidad === "ERROR" ? "alerta" : "pro"}>
                            {h.severidad === "ERROR" ? "Error" : "Advertencia"}
                          </B2BBadge>
                          <span className="whitespace-nowrap font-mono text-caption text-[var(--text-muted)]">{h.codigo}</span>
                        </div>
                        {h.mensaje}
                        </B2BPanel>
                      </li>
                    ))}
                  </ul>
                </>
              )}
              <p className="text-caption text-[var(--text-muted)]">
                Solo revisa lo verificable con los propios datos: aritmética, duplicados y rangos. No juzga si un
                precio es «de mercado» ni cita normativa.
              </p>
            </motion.section>
          )}

          {pestana === "escenarios" && (
            <motion.section key="escenarios" {...TRANSICION} aria-label="Escenarios de precio" className="space-y-4">
              <p className="text-cuerpo text-[var(--text-primary)]">
                Indica cuánto sube (+) o baja (−) el precio de cada especialidad y mira el efecto en el costo
                directo y en el total.
              </p>
              <div className="grid grid-cols-1 gap-4 @2xl:grid-cols-2 @5xl:grid-cols-3">
                {especialidades.map((e) => (
                  <B2BPanel key={e} relleno="compacto">
                  <label className="flex items-center justify-between gap-4">
                    <span className="text-cuerpo text-[var(--text-primary)]">{e}</span>
                    <span className="flex items-center gap-2">
                      <input
                        type="number"
                        inputMode="decimal"
                        step={0.5}
                        value={variaciones[e] ?? ""}
                        placeholder="0"
                        onChange={(ev) => setVariaciones((v) => ({ ...v, [e]: ev.target.value }))}
                        className="min-h-[44px] w-20 border border-[var(--text-primary)] bg-[var(--bg-surface)] px-2 text-right font-mono text-cuerpo font-bold text-[var(--text-primary)]"
                        aria-label={`Variación de precio de ${e}, en porcentaje`}
                      />
                      <span className="font-mono text-cuerpo">%</span>
                    </span>
                  </label>
                  </B2BPanel>
                ))}
              </div>
              <div className="grid grid-cols-2 gap-4 @3xl:grid-cols-4">
                <B2BKpi etiqueta="Costo directo base" valor={formatCLP(sensibilidad.base.costoDirecto)} />
                <B2BKpi
                  etiqueta="Costo directo con escenario"
                  valor={formatCLP(sensibilidad.combinado.costoDirectoNuevo)}
                  nota={`${sensibilidad.combinado.deltaCostoDirecto >= 0 ? "+" : ""}${formatCLP(sensibilidad.combinado.deltaCostoDirecto)}`}
                />
                <B2BKpi
                  etiqueta="Total con cierre"
                  valor={formatCLP(sensibilidad.combinado.totalConCierre ?? 0)}
                  nota={`${(sensibilidad.combinado.deltaTotalConCierre ?? 0) >= 0 ? "+" : ""}${formatCLP(sensibilidad.combinado.deltaTotalConCierre ?? 0)}`}
                />
                <B2BKpi etiqueta="Variación del costo directo" valor={pct(sensibilidad.combinado.deltaPct)} />
              </div>
              <p className="text-caption text-[var(--text-muted)]">
                El total usa la configuración económica por defecto de ObraPro (gastos generales, imprevistos,
                utilidad e IVA): son valores semilla sin respaldo normativo; ajústalos a tu contrato en el pie de
                presupuesto.
              </p>
            </motion.section>
          )}
          </AnimatePresence>
        </>
      )}
    </div>
  );
}
