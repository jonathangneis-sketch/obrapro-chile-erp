"use client";

/**
 * OBRAPRO CHILE — Centro de Operaciones
 *
 * Consola de operación, no lanzador de menú. La diferencia importa: un
 * lanzador dice dónde hacer clic, una consola responde las preguntas con que
 * un jefe de obra abre el día — cuánta gente está en faena, quién no marcó,
 * qué falta firmar, cuánto hay por cobrar.
 *
 * REGLA DE ESTA PANTALLA: ningún panel se dibuja con datos que no existen.
 * Si un agregado no está disponible, el bloque se oculta. Un número de relleno
 * en un tablero de gerencia es peor que un espacio vacío, porque nadie
 * distingue el dato falso del real hasta que toma una decisión con él.
 * Por eso el panel de asistencia mira `disponible` antes de renderizar, y la
 * tabla de portafolio no trae las columnas "dotación" y "ejecutado" del
 * diseño: esos agregados todavía no existen y no se van a simular.
 */

import React from "react";
import Link from "next/link";
import { cn } from "@/lib/utils";
import { useAuth } from "@/contexts/AuthContext";
import { useDashboardData } from "@/hooks/useDashboardData";
import { useFinanzasDashboard } from "@/hooks/useFinanzasDashboard";
import { usePermissions } from "@/hooks/usePermissions";
import { FilaAccion, AccesoRapido } from "@/components/dashboard/inicio/AccionesInicio";
import { useFilasPorResolver } from "@/components/dashboard/inicio/useFilasPorResolver";
import { GuiaPrimerosPasos } from "@/components/dashboard/inicio/GuiaPrimerosPasos";
import { TarjetaObraEjemplo } from "@/components/dashboard/inicio/TarjetaObraEjemplo";
import { usePrimerosPasos } from "@/hooks/usePrimerosPasos";
import { useRiesgosKPIs } from "@/hooks/useRiesgosKPIs";
import { useAsistenciaHoy } from "@/hooks/useAsistenciaHoy";
import { B2BPanel, B2BSectionTitle, B2BBadge } from "@/components/b2b";
import { EncabezadoPagina } from "@/components/ui/EncabezadoPagina";
import { VerMas } from "@/components/ui/VerMas";
import {
  formatCLP,
  formatCLPCompacto,
  formatPorcentaje,
} from "@/lib/utils/formatoMoneda";
import type { FaseProyecto } from "@/lib/domain/proyectos/vistaProyecto";
import {
  AlertTriangle,
  DollarSign,
  Download,
  FileText,
  Box,
  LayoutGrid,
  PieChart,
  HardHat,
  Loader2,
  Plus,
  QrCode,
  ShoppingCart,
  UserPlus,
  Users,
} from "lucide-react";
import { esSesionInvitada } from "@/lib/auth/sesionInvitada";
import { SinEmpresa } from "@/components/dashboard/inicio/SinEmpresa";
import { CuentaNoLeida } from "@/components/auth/CuentaNoLeida";

/* ══════════════════════ Formato ══════════════════════ */

// Formato chileno centralizado en `formatoMoneda` (punto de miles, coma decimal).
const fmt = formatCLP;
const fmtM = formatCLPCompacto;

const ESTADO_PROYECTO: Record<FaseProyecto, { texto: string; color: string }> =
  {
    ejecucion: { texto: "En ejecución", color: "bg-[var(--status-success)]" },
    estudio: { texto: "En estudio", color: "bg-[var(--primary)]" },
    pausado: { texto: "Detenido", color: "bg-[var(--status-warning)]" },
    recepcion: { texto: "En recepción", color: "bg-[var(--status-info)]" },
    finalizado: { texto: "Finalizado", color: "bg-[var(--border-strong)]" },
    historico: { texto: "Histórico", color: "bg-[var(--border-strong)]" },
    desconocida: { texto: "Sin estado", color: "bg-[var(--border-default)]" },
  };

/** Saludo según la hora local (antes decía "Buenos días" a cualquier hora). */
function saludo(): string {
  const h = new Date().getHours();
  if (h < 6) return "Buenas noches";
  if (h < 13) return "Buenos días";
  if (h < 20) return "Buenas tardes";
  return "Buenas noches";
}

/* ══════════════════════ Piezas ══════════════════════ */

function KPI({
  etiqueta,
  valor,
  unidad,
  nota,
  alerta,
  icono: Icono,
}: {
  etiqueta: string;
  valor: string | number;
  unidad?: string;
  nota: string;
  alerta?: boolean;
  icono: React.ElementType;
}) {
  return (
    <div
      data-kpi
      className={cn(
        "flex min-w-0 flex-col justify-between gap-4 border bg-[var(--bg-surface)] p-4 @xl:gap-4 @xl:p-6",
        alerta
          ? "border-[color-mix(in_srgb,var(--primary)_50%,transparent)]"
          : "border-[var(--border-default)]",
      )}
    >
      <div className="flex min-w-0 items-center gap-4">
        <div
          className={cn(
            "flex h-7 w-7 shrink-0 items-center justify-center border",
            alerta
              ? "border-[var(--primary)] text-[var(--primary)]"
              : "border-[var(--border-default)] text-[var(--text-muted)]",
          )}
        >
          <Icono size={14} strokeWidth={1.5} />
        </div>
        <span className="min-w-0 break-words font-mono text-caption font-bold uppercase tracking-widest text-[var(--text-muted)]">
          {etiqueta}
        </span>
      </div>
      <div className="mt-2 min-w-0 @xl:mt-2">
        <div className="flex flex-wrap items-baseline gap-x-2 gap-y-2">
          <span
            className={cn(
              "min-w-0 break-words font-mono text-titulo font-bold leading-none tracking-tighter tabular-nums @xl:text-titulo",
              alerta ? "text-[var(--primary)]" : "text-[var(--text-primary)]",
            )}
          >
            {valor}
          </span>
          {unidad && (
            <span className="font-mono text-caption uppercase tracking-widest text-[var(--text-muted)]">
              {unidad}
            </span>
          )}
        </div>
        <div
          className={cn(
            "mt-2 font-mono text-caption",
            alerta ? "text-[var(--primary)]" : "text-[var(--text-muted)]",
          )}
        >
          {nota}
        </div>
      </div>
    </div>
  );
}

/* ══════════════════════ Página ══════════════════════ */

export default function DashboardPage() {
  const { user, sesion, fallaLecturaCuenta, loading: authLoading } = useAuth();
  const tablero = useDashboardData();
  const {
    proyectosActivos,
    proyectosEnEstudio,
    presupuestoTotal,
    avancePromedio,
    topProyectos,
    totalProyectos,
    idsProyectos,
    proyectosDisponibles,
    error: errorDatos,
    loading,
  } = tablero;
  const finanzas = useFinanzasDashboard();
  const {
    pendienteCobro,
    pendientePago,
    ingresosRealesMes,
    totalGastosMes,
    facturasPorPagarCount,
    facturasPendientesCount,
    loading: loadingFinanzas,
    error: errorFinanzas,
  } = finanzas;
  const riesgos = useRiesgosKPIs();
  const { ncrPendientes, incompleto: riesgosIncompletos } = riesgos;
  // Falló la lectura: "—", nunca un 0 que se lea como "sin no conformidades".
  const ncrSinLeer = riesgosIncompletos && ncrPendientes === 0;
  const asistencia = useAsistenciaHoy();
  const { canAccess, puedeIrA } = usePermissions();
  const puedeVerFinanzas = canAccess("finanzas");
  // Si la carga de facturas falló no hay cifras que mostrar: ni $0 ni "0 vencidas".
  const finanzasDisponible = !errorFinanzas;
  const { filas, lineaOperativa } = useFilasPorResolver({ tablero, finanzas, riesgos, asistencia });
  // Al día = leído y en cero. Lo que falla o aún carga se queda a la vista.
  const alDia = (f: (typeof filas)[number]) => f.lectura.estado === "ok" && f.lectura.cantidad === 0;
  const filasPendientes = filas.filter((f) => !alDia(f));
  const filasAlDia = filas.filter(alDia);
  const primerosPasos = usePrimerosPasos({
    totalProyectos,
    idsProyectos,
    proyectosDisponibles: proyectosDisponibles && !errorDatos,
    puedeVerRrhh: puedeIrA("/dashboard/rrhh"),
  });

  if (loading || authLoading || loadingFinanzas) {
    return (
      <div className="flex min-h-[50dvh] items-center justify-center py-24">
        <Loader2 size={28} className="animate-spin text-[var(--text-muted)]" />
      </div>
    );
  }

  if (!sesion?.organizationId) {
    if (fallaLecturaCuenta) return <CuentaNoLeida />;
    return <SinEmpresa esInvitado={esSesionInvitada(user)} />;
  }

  const nombreUsuario = user?.displayName?.split(" ")[0] || "Operador";

  const flujoDelMes = (ingresosRealesMes || 0) - (totalGastosMes || 0);

  return (
    <div className="mx-auto flex max-w-[1600px] flex-col gap-6 px-4 pt-4 pb-20 @xl:px-6 @4xl:px-8 @4xl:pt-6">
      {/* ══ Encabezado ══ */}
      <EncabezadoPagina
        className="mb-0!"
        seccion="Inicio"
        icono={Box}
        titulo="Centro de operaciones"
        dato={{
          valor: fmtM(presupuestoTotal || 0),
          etiqueta: "Cartera contratada",
          nota: `${proyectosActivos} en ejecución · ${proyectosEnEstudio} en estudio`,
        }}
        descripcion={
          <>
            {saludo()}, {nombreUsuario}.{" "}
            <span className="text-[var(--text-primary)]">{lineaOperativa}</span>
          </>
        }
        acciones={
          puedeIrA("/dashboard/proyectos/nuevo") ? (
            <Link
              href="/dashboard/proyectos/nuevo"
              className="inline-flex min-h-10 items-center justify-center gap-2 border border-[var(--text-primary)] bg-[var(--text-primary)] px-4 font-mono text-caption font-bold uppercase tracking-widest text-[var(--bg-surface)] transition-opacity hover:opacity-90"
            >
              <Plus size={16} strokeWidth={2.5} aria-hidden /> Nuevo Proyecto
            </Link>
          ) : null
        }
      />

      {errorDatos &&
        errorDatos !== "Sin organización asignada" &&
        errorDatos !== "No autenticado" && (
          <div
            role="alert"
            className="flex items-start gap-4 border border-[var(--status-error)] bg-[color-mix(in_srgb,var(--status-error)_8%,transparent)] px-6 py-4"
          >
            <AlertTriangle
              size={16}
              className="mt-2 shrink-0 text-[var(--status-error)]"
            />
            <p className="min-w-0 break-words text-caption text-[var(--text-primary)]">
              No se pudieron cargar los proyectos ({errorDatos}). Las cifras de
              cartera y avance pueden estar incompletas; recarga la página para
              reintentar.
            </p>
          </div>
        )}

      {/* ══ Primeros pasos (solo empresas con pasos pendientes) ══ */}
      {sesion.organizationId && (
        <GuiaPrimerosPasos
          estado={primerosPasos.estado}
          organizationId={sesion.organizationId}
        />
      )}

      {/* ══ Obra de ejemplo (empresas sin obras, o con el ejemplo cargado) ══ */}
      {proyectosDisponibles && !errorDatos && (
        <TarjetaObraEjemplo
          puedeCrear={
            puedeIrA("/dashboard/proyectos/nuevo") &&
            ["SUPER_ADMIN", "ADMIN", "GERENTE_PROYECTO"].includes(sesion.rolAplicacion ?? "")
          }
          tieneObrasReales={totalProyectos > 0}
        />
      )}

      {/* ══ KPIs ══ */}
      {/* Un solo vidrio con divisiones (globals.css, «data-kpi»); la cartera
          contratada ya es el dato principal del encabezado y no se repite. */}
      <div className="order-1 grid grid-cols-2 gap-4 @3xl:grid-cols-[repeat(auto-fit,minmax(200px,1fr))]">
        <KPI
          etiqueta="Avance global"
          valor={
            avancePromedio === null
              ? "—"
              : formatPorcentaje(avancePromedio).replace("%", "")
          }
          unidad={avancePromedio === null ? undefined : "%"}
          nota={
            avancePromedio === null
              ? "Sin partidas con avance cargado"
              : "Valor ganado sobre contratado"
          }
          icono={PieChart}
        />
        {asistencia.disponible ? (
          <KPI
            etiqueta="Marcaron asistencia hoy"
            valor={asistencia.presentes}
            unidad={`/ ${asistencia.dotacionEsperada}`}
            nota={
              asistencia.sinMarca > 0
                ? `${asistencia.sinMarca} sin marca registrada`
                : "Dotación completa"
            }
            alerta={asistencia.sinMarca > 0}
            icono={Users}
          />
        ) : puedeVerFinanzas ? (
          <KPI
            etiqueta="Pendiente de cobro"
            valor={finanzasDisponible ? fmtM(pendienteCobro || 0) : "—"}
            nota={
              finanzasDisponible
                ? `${facturasPendientesCount} facturas emitidas`
                : "No se pudo cargar"
            }
            icono={DollarSign}
          />
        ) : null}
        <KPI
          etiqueta="No conformidades"
          valor={ncrSinLeer ? "—" : ncrPendientes}
          unidad="vigentes"
          nota={ncrSinLeer ? "No se pudo cargar" : `NCRs abiertas o en revisión${riesgosIncompletos ? " · conteo parcial" : ""}`}
          alerta={ncrPendientes > 0}
          icono={AlertTriangle}
        />
      </div>

      {/* ══ 01 Capital Humano · 02 Portafolio ══ (angosto: `contents` + order; lo accionable sube) */}
      <div className="order-2 grid grid-cols-1 gap-6 @5xl:grid-cols-3 @max-5xl:contents">
        {/* El panel entero se omite si el agregado no está disponible: ver la
            regla del encabezado del archivo. */}
        {asistencia.disponible && (
          <B2BPanel className="min-w-0 @5xl:col-span-1 @max-5xl:order-4">
            <div className="border-b border-[var(--border-subtle)] px-6 py-4">
              <B2BSectionTitle
                numero="01"
                titulo="Capital Humano"
                accion={<B2BBadge tono="plan">Core</B2BBadge>}
              />
            </div>

            <div className="p-6">
              {asistencia.totalMarcas > 0 ? (
                <>
                  <div className="flex items-baseline justify-between">
                    <span className="font-mono text-titulo font-black text-[var(--text-primary)]">
                      {asistencia.primeraMarca ?? "—"}
                    </span>
                    <span className="font-mono text-titulo font-black text-[var(--text-muted)]">
                      {asistencia.ultimaMarca ?? "—"}
                    </span>
                  </div>
                  <div className="mt-2 flex items-center gap-2">
                    <span className="h-px flex-1 bg-[var(--ink)]" />
                    <span className="font-mono text-caption uppercase tracking-widest text-[var(--text-muted)]">
                      {asistencia.totalMarcas} marcas
                    </span>
                    <span className="h-px flex-1 bg-[var(--ink)]" />
                  </div>
                  <div className="mt-2 flex justify-between font-mono text-caption uppercase tracking-widest text-[var(--text-muted)]">
                    <span>Primera</span>
                    <span>Última</span>
                  </div>

                  <dl className="mt-6 space-y-2">
                    {[
                      {
                        etiqueta: "Marcadas por QR en faena",
                        valor: asistencia.marcasPorQR,
                        color: "bg-[var(--status-success)]",
                      },
                      {
                        etiqueta: "Registradas por capataz",
                        valor: asistencia.marcasPorCapataz,
                        color: "bg-[var(--border-strong)]",
                      },
                      {
                        etiqueta: "Corregidas por supervisor",
                        valor: asistencia.marcasPorSupervisor,
                        color: "bg-[var(--border-default)]",
                      },
                      {
                        etiqueta: "Sin marca",
                        valor: asistencia.sinMarca,
                        color: "bg-[var(--primary)]",
                      },
                    ].map((f) => (
                      <div
                        key={f.etiqueta}
                        className="flex items-center justify-between gap-4"
                      >
                        <dt className="flex min-w-0 items-center gap-2 text-caption text-[var(--text-primary)]">
                          <span className={cn("h-2 w-2 shrink-0", f.color)} />
                          {f.etiqueta}
                        </dt>
                        <dd className="shrink-0 font-mono text-caption font-bold tabular-nums text-[var(--text-primary)]">
                          {f.valor}
                        </dd>
                      </div>
                    ))}
                  </dl>
                </>
              ) : (
                <div className="py-8 text-center">
                  <p className="font-mono text-caption font-bold uppercase tracking-widest text-[var(--text-primary)]">
                    Sin marcas hoy
                  </p>
                  <p className="mt-2 text-caption text-[var(--text-muted)]">
                    {asistencia.dotacionEsperada > 0
                      ? `${asistencia.dotacionEsperada} trabajadores activos, ninguno ha registrado asistencia.`
                      : "No hay trabajadores activos registrados."}
                  </p>
                </div>
              )}
            </div>
          </B2BPanel>
        )}

        <B2BPanel
          marcas
          className={cn(
            "min-w-0 @max-5xl:order-5",
            asistencia.disponible ? "@5xl:col-span-2" : "@5xl:col-span-3",
          )}
        >
          <div className="border-b border-[var(--border-subtle)] px-6 py-4">
            <B2BSectionTitle
              numero="02"
              titulo="Portafolio de obras"
              accion={
                <Link href="/dashboard/proyectos" className="hover:underline">
                  Ver todos
                </Link>
              }
            />
          </div>

          {topProyectos.length > 0 ? (
            <div className="w-full overflow-x-auto">
              <table className="w-full min-w-[560px] text-left">
                <thead>
                  <tr className="border-b border-[var(--border-subtle)]">
                    {["Proyecto", "Estado", "Avance", "Contratado"].map(
                      (h, i) => (
                        <th
                          key={h}
                          className={cn(
                            "whitespace-nowrap px-6 py-4 font-mono text-caption font-bold uppercase tracking-widest text-[var(--text-muted)]",
                            i > 1 && "text-right",
                          )}
                        >
                          {h}
                        </th>
                      ),
                    )}
                  </tr>
                </thead>
                <tbody>
                  {topProyectos.map((p) => {
                    const estado = ESTADO_PROYECTO[p.fase] ?? {
                      texto: p.fase,
                      color: "bg-[var(--border-default)]",
                    };
                    return (
                      <tr
                        key={p.id}
                        className="border-b border-[var(--border-subtle)] last:border-b-0 hover:bg-[var(--bg-elevated)]"
                      >
                        <td className="px-6 py-4">
                          <Link
                            href={`/dashboard/proyectos/${p.id}/resumen`}
                            className="inline-flex min-h-6 items-center text-caption font-medium text-[var(--text-primary)] hover:underline"
                          >
                            {p.nombre}
                          </Link>
                        </td>
                        <td className="px-6 py-4">
                          <span className="flex items-center gap-2 whitespace-nowrap text-caption text-[var(--text-secondary)]">
                            <span
                              className={cn("h-2 w-2 shrink-0", estado.color)}
                            />
                            {estado.texto}
                          </span>
                        </td>
                        <td className="px-6 py-4">
                          <div className="flex items-center justify-end gap-4">
                            {p.avance === null ? (
                              <span className="font-mono text-caption text-[var(--text-muted)]">
                                —
                              </span>
                            ) : (
                              <>
                                <div className="h-1.5 w-16 shrink-0 bg-[var(--border-subtle)] @5xl:w-24">
                                  <div
                                    className="h-full bg-[var(--primary)]"
                                    style={{
                                      width: `${Math.min(Math.max(p.avance, 0), 100)}%`,
                                    }}
                                  />
                                </div>
                                <span className="w-12 shrink-0 whitespace-nowrap text-right font-mono text-caption font-bold tabular-nums text-[var(--text-primary)]">
                                  {formatPorcentaje(p.avance, 0)}
                                </span>
                              </>
                            )}
                          </div>
                        </td>
                        <td className="whitespace-nowrap px-6 py-4 text-right font-mono text-caption tabular-nums text-[var(--text-primary)]">
                          {fmt(p.presupuesto || 0)}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="px-6 py-12 text-center">
              <p className="font-mono text-caption font-bold uppercase tracking-widest text-[var(--text-primary)]">
                Aún no tienes obras
              </p>
              <p className="mx-auto mt-2 max-w-[44ch] text-caption text-[var(--text-muted)]">
                Cuando crees la primera con «Nuevo Proyecto», aquí verás su estado,
                su avance y su presupuesto.
              </p>
            </div>
          )}
        </B2BPanel>
      </div>

      {/* ══ 03 Finanzas · 04 Por resolver hoy ══ */}
      <div className="order-3 grid grid-cols-1 gap-6 @5xl:grid-cols-3 @max-5xl:contents">
        {puedeVerFinanzas && (
        <B2BPanel className="min-w-0 @5xl:col-span-2 @max-5xl:order-6">
          <div className="border-b border-[var(--border-subtle)] px-6 py-4">
            <B2BSectionTitle
              numero="03"
              titulo="Finanzas y Tesorería"
              accion={
                <Link href="/dashboard/finanzas" className="hover:underline">
                  Ver detalle
                </Link>
              }
            />
          </div>
          <div className="grid grid-cols-1 gap-4 p-6 @2xl:grid-cols-3">
            {[
              {
                etiqueta: "Por cobrar",
                valor: finanzasDisponible ? fmtM(pendienteCobro || 0) : "—",
                nota: finanzasDisponible
                  ? `${facturasPendientesCount} facturas emitidas`
                  : "No se pudo cargar",
                // Un monto no es un estado: va en tinta. El rojo queda solo
                // para un flujo del mes negativo (diseño calmado, 30-dic-2026).
                clase: "text-[var(--text-primary)]",
              },
              {
                etiqueta: "Por pagar",
                valor: finanzasDisponible ? fmtM(pendientePago || 0) : "—",
                nota: finanzasDisponible
                  ? `${facturasPorPagarCount} documentos de proveedor`
                  : "No se pudo cargar",
                clase: "text-[var(--text-primary)]",
              },
              {
                etiqueta: "Flujo del mes",
                valor: finanzasDisponible
                  ? `${flujoDelMes >= 0 ? "+" : "−"} ${fmtM(Math.abs(flujoDelMes))}`
                  : "—",
                nota: finanzasDisponible
                  ? "Ingresos menos gastos del mes"
                  : "No se pudo cargar",
                clase:
                  flujoDelMes >= 0
                    ? "text-[var(--text-primary)]"
                    : "text-[var(--status-error)]",
              },
            ].map((c) => (
              <div
                key={c.etiqueta}
                className="min-w-0 border border-[var(--border-subtle)] p-4"
              >
                <div className="font-mono text-caption font-bold uppercase tracking-widest text-[var(--text-muted)]">
                  {c.etiqueta}
                </div>
                <div
                  className={cn(
                    "mt-4 break-words font-mono text-titulo font-black tracking-tight tabular-nums",
                    c.clase,
                  )}
                >
                  {c.valor}
                </div>
                <div className="mt-2 text-caption text-[var(--text-muted)]">
                  {c.nota}
                </div>
              </div>
            ))}
          </div>
        </B2BPanel>
        )}

        <B2BPanel
          className={cn(
            "min-w-0 @max-5xl:order-2",
            puedeVerFinanzas ? "@5xl:col-span-1" : "@5xl:col-span-3",
          )}
        >
          <div className="border-b border-[var(--border-subtle)] px-6 py-4">
            <B2BSectionTitle numero="04" titulo="Por resolver hoy" />
          </div>
          <div>
            {filas.length === 0 && (
              <p className="px-6 py-4 text-caption text-[var(--text-muted)]">{lineaOperativa}</p>
            )}
            {/* Primero lo que pide acción; lo que está en cero va después y, en
                celular, queda plegado para que la lista no se alargue. */}
            {filasPendientes.map((f) => (
              <FilaAccion
                key={f.id}
                icono={f.icono}
                etiqueta={f.etiqueta}
                detalle={f.detalle}
                lectura={f.lectura}
                href={f.href}
              />
            ))}
            {filas.length > 0 && filasPendientes.length === 0 && (
              <p className="px-6 py-4 text-caption text-[var(--text-muted)] @3xl/main:hidden">Nada pendiente por ahora.</p>
            )}
            {filasAlDia.length > 0 && (
              <div className="p-4 @3xl/main:p-0">
                <VerMas titulo={`al día (${filasAlDia.length})`}>
                  <div className="overflow-hidden rounded-2xl border border-[var(--border-subtle)] @3xl/main:rounded-none @3xl/main:border-0">
                    {filasAlDia.map((f) => (
                      <FilaAccion
                        key={f.id}
                        icono={f.icono}
                        etiqueta={f.etiqueta}
                        detalle={f.detalle}
                        lectura={f.lectura}
                        href={f.href}
                      />
                    ))}
                  </div>
                </VerMas>
              </div>
            )}
          </div>
        </B2BPanel>
      </div>

      {/* ══ 05 Accesos rápidos ══ */}
      {/* En celular no va: la barra inferior y el menú ya llevan a cada módulo
          (DESIGN.md: sin accesos rápidos que dupliquen el menú). */}
      <div className="order-4 hidden space-y-4 @3xl/main:block @max-5xl:order-3">
        <B2BSectionTitle numero="05" titulo="Accesos rápidos" />
        <div className="grid grid-cols-2 gap-2 @md:grid-cols-3 @md:gap-4 @3xl:grid-cols-5 @7xl:grid-cols-9">
          <AccesoRapido
            destacado
            icono={QrCode}
            etiqueta="QR Asistencia"
            href="/dashboard/rrhh/asistencia"
          />
          <AccesoRapido
            icono={LayoutGrid}
            etiqueta="Nuevo proyecto"
            href="/dashboard/proyectos/nuevo"
          />
          <AccesoRapido
            icono={FileText}
            etiqueta="Liquidaciones"
            href="/dashboard/rrhh/liquidaciones"
          />
          <AccesoRapido
            icono={Download}
            etiqueta="Archivo Previred"
            href="/dashboard/rrhh/previred-mutual"
          />
          <AccesoRapido
            icono={Users}
            etiqueta="Trabajadores"
            href="/dashboard/rrhh/trabajadores"
          />
          <AccesoRapido
            icono={DollarSign}
            etiqueta="Finanzas"
            href="/dashboard/finanzas"
          />
          <AccesoRapido
            icono={ShoppingCart}
            etiqueta="Órdenes de compra"
            href="/dashboard/abastecimiento/ordenes-compra"
          />
          <AccesoRapido
            icono={HardHat}
            etiqueta="Licitaciones"
            href="/dashboard/licitaciones-estudios"
          />
          <AccesoRapido
            icono={UserPlus}
            etiqueta="Invitar usuario"
            href="/dashboard/configuracion/equipo"
          />
        </div>
      </div>
    </div>
  );
}
