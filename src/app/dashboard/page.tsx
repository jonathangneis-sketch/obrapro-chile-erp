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
import { useRiesgosKPIs } from "@/hooks/useRiesgosKPIs";
import { useAsistenciaHoy } from "@/hooks/useAsistenciaHoy";
import { B2BPanel, B2BSectionTitle, B2BBadge } from "@/components/b2b";
import { EncabezadoPagina } from "@/components/ui/EncabezadoPagina";
import {
  formatCLP,
  formatCLPCompacto,
  formatPorcentaje,
} from "@/lib/utils/formatoMoneda";
import type { FaseProyecto } from "@/lib/domain/proyectos/vistaProyecto";
import {
  AlertTriangle,
  ArrowRight,
  ArrowUpRight,
  Building2,
  CalendarDays,
  ClipboardX,
  CreditCard,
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
  ShieldAlert,
  ShoppingCart,
  TrendingUp,
  UserPlus,
  Users,
} from "lucide-react";
import { esSesionInvitada } from "@/lib/auth/sesionInvitada";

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
      className={cn(
        "flex min-w-0 flex-col justify-between gap-3 border bg-[var(--bg-surface)] p-3 @xl:gap-4 @xl:p-5",
        alerta
          ? "border-[color-mix(in_srgb,var(--primary)_50%,transparent)]"
          : "border-[var(--border-default)]",
      )}
    >
      <div className="flex min-w-0 items-center gap-3">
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
        <span className="min-w-0 break-words font-mono text-[10px] font-bold uppercase tracking-widest text-[var(--text-muted)]">
          {etiqueta}
        </span>
      </div>
      <div className="mt-1 min-w-0 @xl:mt-2">
        <div className="flex flex-wrap items-baseline gap-x-2 gap-y-1">
          <span
            className={cn(
              "min-w-0 break-words font-mono text-[22px] font-bold leading-none tracking-tighter tabular-nums @xl:text-[28px]",
              alerta ? "text-[var(--primary)]" : "text-[var(--text-primary)]",
            )}
          >
            {valor}
          </span>
          {unidad && (
            <span className="font-mono text-[11px] uppercase tracking-widest text-[var(--text-muted)]">
              {unidad}
            </span>
          )}
        </div>
        <div
          className={cn(
            "mt-1.5 font-mono text-[11px]",
            alerta ? "text-[var(--primary)]" : "text-[var(--text-muted)]",
          )}
        >
          {nota}
        </div>
      </div>
    </div>
  );
}

/** Fila del panel "Requieren acción": etiqueta + contador, destacado si hay algo que hacer. */
function FilaAccion({
  icono: Icono,
  etiqueta,
  cantidad,
  href,
}: {
  icono: React.ElementType;
  etiqueta: string;
  cantidad: number;
  href: string;
}) {
  const pendiente = cantidad > 0;
  return (
    <Link
      href={href}
      className="group flex items-center justify-between gap-3 border-b border-[var(--border-subtle)] px-5 py-3.5 transition-colors last:border-b-0 hover:bg-[var(--bg-elevated)]"
    >
      <span className="flex min-w-0 items-center gap-3">
        <Icono
          size={16}
          strokeWidth={1.5}
          className={cn(
            "shrink-0",
            pendiente ? "text-[var(--primary)]" : "text-[var(--text-muted)]",
          )}
        />
        <span className="min-w-0 break-words text-[13px] text-[var(--text-secondary)] group-hover:underline">
          {etiqueta}
        </span>
      </span>
      <span
        className={cn(
          "flex h-6 min-w-[28px] shrink-0 items-center justify-center border px-1.5 font-mono text-[11px] font-bold tabular-nums",
          pendiente
            ? "border-[color-mix(in_srgb,var(--primary)_30%,transparent)] text-[var(--primary)]"
            : "border-[var(--border-subtle)] text-[var(--text-muted)]",
        )}
      >
        {cantidad}
      </span>
    </Link>
  );
}

function AccesoRapido({
  icono: Icono,
  etiqueta,
  href,
  destacado,
}: {
  icono: React.ElementType;
  etiqueta: string;
  href: string;
  destacado?: boolean;
}) {
  return (
    <Link
      href={href}
      className={cn(
        "flex min-w-[6.75rem] shrink-0 snap-start flex-col items-center justify-center gap-3 border px-2 py-4 text-center transition-colors @md:min-w-0",
        destacado
          ? "border-[color-mix(in_srgb,var(--primary)_50%,transparent)] bg-[color-mix(in_srgb,var(--primary)_8%,transparent)] text-[var(--primary)] hover:bg-[color-mix(in_srgb,var(--primary)_14%,transparent)]"
          : "border-[var(--border-default)] bg-[var(--bg-surface)] text-[var(--text-muted)] hover:bg-[var(--bg-elevated)] hover:text-[var(--primary)] hover:border-[color-mix(in_srgb,var(--primary)_40%,transparent)]",
      )}
    >
      <Icono size={20} strokeWidth={1.5} />
      <span className="max-w-full break-words font-mono text-[9.5px] font-bold uppercase leading-tight tracking-widest">
        {etiqueta}
      </span>
    </Link>
  );
}

/* ══════════════════════ Página ══════════════════════ */

export default function DashboardPage() {
  const { user, sesion, loading: authLoading } = useAuth();
  const {
    proyectosActivos,
    proyectosEnEstudio,
    presupuestoTotal,
    avancePromedio,
    topProyectos,
    alertasPlazos,
    plazosDisponibles,
    partesDiariosPendientes,
    partesDiariosDisponibles,
    primerPartePendiente,
    error: errorDatos,
    loading,
  } = useDashboardData();
  const {
    pendienteCobro,
    pendientePago,
    ingresosRealesMes,
    totalGastosMes,
    facturasVencidasCount,
    facturasPorPagarCount,
    facturasPendientesCount,
    loading: loadingFinanzas,
  } = useFinanzasDashboard();
  const { rdiAbiertas, ncrPendientes, incompleto: riesgosIncompletos } = useRiesgosKPIs();
  const asistencia = useAsistenciaHoy();

  if (loading || authLoading || loadingFinanzas) {
    return (
      <div className="flex min-h-[50dvh] items-center justify-center py-24">
        <Loader2 size={28} className="animate-spin text-[var(--text-muted)]" />
      </div>
    );
  }

  if (!sesion?.organizationId) {
    const esInvitado = esSesionInvitada(user);
    return (
      <div className="flex min-h-[50dvh] items-center justify-center p-4 @md:p-6">
        <div className="flex w-full max-w-[420px] flex-col items-center border border-[var(--text-primary)] bg-[var(--bg-surface)] p-6 text-center @md:p-12">
          <div className="mb-6 flex h-16 w-16 items-center justify-center border border-[var(--text-primary)] bg-[var(--bg-elevated)]">
            <Building2 size={28} className="text-[var(--primary)]" />
          </div>
          <h1 className="mb-3 font-mono text-2xl font-black uppercase tracking-tight text-[var(--text-primary)]">
            {esInvitado ? "Recorrido guiado" : "Configura tu empresa"}
          </h1>
          <p className="mb-8 text-[13px] leading-relaxed text-[var(--text-secondary)]">
            {esInvitado
              ? "Estás usando ObraPro sin cuenta. Crea tu cuenta para guardar proyectos y acceder al ERP completo."
              : "Tu cuenta no tiene empresa asociada. Crea tu primer proyecto para comenzar."}
          </p>
          <Link
            href="/dashboard/proyectos/nuevo"
            className="inline-flex min-h-10 items-center gap-2 border border-[var(--text-primary)] bg-[var(--text-primary)] px-4 font-mono text-[10px] font-bold uppercase tracking-widest text-[var(--bg-surface)] transition-opacity hover:opacity-90"
          >
            Crear primer proyecto <ArrowRight size={16} />
          </Link>
        </div>
      </div>
    );
  }

  const nombreUsuario = user?.displayName?.split(" ")[0] || "Operador";

  // Línea operativa del encabezado: se arma SOLO con lo que de verdad hay que
  // atender. Sin pendientes reales no se inventa urgencia.
  const pendientes: string[] = [];
  if (asistencia.disponible && asistencia.sinMarca > 0) {
    pendientes.push(
      `${asistencia.sinMarca} ${asistencia.sinMarca === 1 ? "trabajador sin marca" : "trabajadores sin marca"}`,
    );
  }
  if (plazosDisponibles && alertasPlazos.length > 0) {
    pendientes.push(
      `${alertasPlazos.length} ${alertasPlazos.length === 1 ? "plazo DOM por vencer" : "plazos DOM por vencer"}`,
    );
  }
  if (facturasVencidasCount > 0) {
    pendientes.push(
      `${facturasVencidasCount} ${facturasVencidasCount === 1 ? "factura vencida" : "facturas vencidas"}`,
    );
  }
  const lineaOperativa =
    pendientes.length > 0
      ? `Hoy: ${pendientes.join(" · ")}.`
      : "Sin pendientes registrados para hoy.";

  const flujoDelMes = (ingresosRealesMes || 0) - (totalGastosMes || 0);

  return (
    <div className="mx-auto flex max-w-[1600px] flex-col gap-6 px-4 py-6 pb-20 @xl:px-6 @4xl:px-12 @4xl:py-10">
      {/* ══ Encabezado ══ */}
      <EncabezadoPagina
        className="mb-0!"
        seccion="Inicio"
        icono={Box}
        titulo="Centro de operaciones"
        descripcion={
          <>
            {saludo()}, {nombreUsuario}.{" "}
            <span className="text-[var(--text-primary)]">{lineaOperativa}</span>
          </>
        }
        acciones={
          <Link
            href="/dashboard/proyectos/nuevo"
            className="inline-flex min-h-10 items-center justify-center gap-2 border border-[var(--text-primary)] bg-[var(--text-primary)] px-4 font-mono text-[10px] font-bold uppercase tracking-widest text-[var(--bg-surface)] transition-opacity hover:opacity-90"
          >
            <Plus size={16} strokeWidth={2.5} aria-hidden /> Nuevo Proyecto
          </Link>
        }
      />

      {errorDatos &&
        errorDatos !== "Sin organización asignada" &&
        errorDatos !== "No autenticado" && (
          <div
            role="alert"
            className="flex items-start gap-3 border border-[var(--status-error)] bg-[color-mix(in_srgb,var(--status-error)_8%,transparent)] px-5 py-3"
          >
            <AlertTriangle
              size={16}
              className="mt-0.5 shrink-0 text-[var(--status-error)]"
            />
            <p className="min-w-0 break-words text-[12.5px] text-[var(--text-primary)]">
              No se pudieron cargar los proyectos ({errorDatos}). Las cifras de
              cartera y avance pueden estar incompletas; recarga la página para
              reintentar.
            </p>
          </div>
        )}

      {/* ══ KPIs ══ */}
      <div className="order-1 grid grid-cols-2 gap-3 @xl:gap-4 @5xl:grid-cols-4 @5xl:gap-6">
        <KPI
          etiqueta="Cartera contratada"
          valor={fmtM(presupuestoTotal || 0)}
          nota={`${proyectosActivos} en ejecución · ${proyectosEnEstudio} en estudio`}
          icono={LayoutGrid}
        />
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
            etiqueta="Dotación en obra hoy"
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
        ) : (
          <KPI
            etiqueta="Pendiente de cobro"
            valor={fmtM(pendienteCobro || 0)}
            nota={`${facturasPendientesCount} facturas emitidas`}
            icono={DollarSign}
          />
        )}
        <KPI
          etiqueta="Riesgos y calidad"
          valor={rdiAbiertas + ncrPendientes}
          unidad="vigentes"
          nota={`${rdiAbiertas} RDIs · ${ncrPendientes} NCRs${riesgosIncompletos ? " · conteo parcial" : ""}`}
          alerta={rdiAbiertas + ncrPendientes > 0}
          icono={AlertTriangle}
        />
      </div>

      {/* ══ 01 Capital Humano · 02 Portafolio ══ (angosto: `contents` + order; lo accionable sube) */}
      <div className="order-2 grid grid-cols-1 gap-6 @5xl:grid-cols-3 @max-5xl:contents">
        {/* El panel entero se omite si el agregado no está disponible: ver la
            regla del encabezado del archivo. */}
        {asistencia.disponible && (
          <B2BPanel className="min-w-0 @5xl:col-span-1 @max-5xl:order-4">
            <div className="border-b border-[var(--border-subtle)] px-5 py-4">
              <B2BSectionTitle
                numero="01"
                titulo="Capital Humano"
                accion={<B2BBadge tono="plan">Core</B2BBadge>}
              />
            </div>

            <div className="p-5">
              {asistencia.totalMarcas > 0 ? (
                <>
                  <div className="flex items-baseline justify-between">
                    <span className="font-mono text-2xl font-black text-[var(--text-primary)]">
                      {asistencia.primeraMarca ?? "—"}
                    </span>
                    <span className="font-mono text-2xl font-black text-[var(--text-muted)]">
                      {asistencia.ultimaMarca ?? "—"}
                    </span>
                  </div>
                  <div className="mt-2 flex items-center gap-2">
                    <span className="h-px flex-1 bg-[var(--ink)]" />
                    <span className="font-mono text-[10px] uppercase tracking-widest text-[var(--text-muted)]">
                      {asistencia.totalMarcas} marcas
                    </span>
                    <span className="h-px flex-1 bg-[var(--ink)]" />
                  </div>
                  <div className="mt-1 flex justify-between font-mono text-[9.5px] uppercase tracking-widest text-[var(--text-muted)]">
                    <span>Primera</span>
                    <span>Última</span>
                  </div>

                  <dl className="mt-6 space-y-2.5">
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
                        className="flex items-center justify-between gap-3"
                      >
                        <dt className="flex min-w-0 items-center gap-2.5 text-[12.5px] text-[var(--text-primary)]">
                          <span className={cn("h-2 w-2 shrink-0", f.color)} />
                          {f.etiqueta}
                        </dt>
                        <dd className="shrink-0 font-mono text-[13px] font-bold tabular-nums text-[var(--text-primary)]">
                          {f.valor}
                        </dd>
                      </div>
                    ))}
                  </dl>
                </>
              ) : (
                <div className="py-8 text-center">
                  <p className="font-mono text-[12px] font-bold uppercase tracking-widest text-[var(--text-primary)]">
                    Sin marcas hoy
                  </p>
                  <p className="mt-2 text-[12px] text-[var(--text-muted)]">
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
          <div className="border-b border-[var(--border-subtle)] px-5 py-4">
            <B2BSectionTitle
              numero="02"
              titulo="Portafolio de Proyectos"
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
                            "whitespace-nowrap px-5 py-3 font-mono text-[9.5px] font-bold uppercase tracking-widest text-[var(--text-muted)]",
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
                        <td className="px-5 py-3">
                          <Link
                            href={`/dashboard/proyectos/${p.id}/resumen`}
                            className="inline-flex min-h-6 items-center text-[13px] font-medium text-[var(--text-primary)] hover:underline"
                          >
                            {p.nombre}
                          </Link>
                        </td>
                        <td className="px-5 py-3">
                          <span className="flex items-center gap-2 whitespace-nowrap text-[12px] text-[var(--text-secondary)]">
                            <span
                              className={cn("h-2 w-2 shrink-0", estado.color)}
                            />
                            {estado.texto}
                          </span>
                        </td>
                        <td className="px-5 py-3">
                          <div className="flex items-center justify-end gap-3">
                            {p.avance === null ? (
                              <span className="font-mono text-[12px] text-[var(--text-muted)]">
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
                                <span className="w-12 shrink-0 whitespace-nowrap text-right font-mono text-[12px] font-bold tabular-nums text-[var(--text-primary)]">
                                  {formatPorcentaje(p.avance, 0)}
                                </span>
                              </>
                            )}
                          </div>
                        </td>
                        <td className="whitespace-nowrap px-5 py-3 text-right font-mono text-[12.5px] tabular-nums text-[var(--text-primary)]">
                          {fmt(p.presupuesto || 0)}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="px-5 py-12 text-center">
              <p className="font-mono text-[12px] font-bold uppercase tracking-widest text-[var(--text-primary)]">
                Sin proyectos
              </p>
              <p className="mt-2 text-[12.5px] text-[var(--text-muted)]">
                Crea el primero para ver avance, dotación y costos acá.
              </p>
            </div>
          )}
        </B2BPanel>
      </div>

      {/* ══ 03 Finanzas · 04 Requieren acción ══ */}
      <div className="order-3 grid grid-cols-1 gap-6 @5xl:grid-cols-3 @max-5xl:contents">
        <B2BPanel className="min-w-0 @5xl:col-span-2 @max-5xl:order-6">
          <div className="border-b border-[var(--border-subtle)] px-5 py-4">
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
          <div className="grid grid-cols-1 gap-4 p-5 @2xl:grid-cols-3">
            {[
              {
                etiqueta: "Por cobrar",
                valor: fmtM(pendienteCobro || 0),
                nota: `${facturasPendientesCount} facturas emitidas`,
                clase: "text-[var(--status-success)]",
              },
              {
                etiqueta: "Por pagar",
                valor: fmtM(pendientePago || 0),
                nota: `${facturasPorPagarCount} documentos de proveedor`,
                clase: "text-[var(--status-error)]",
              },
              {
                etiqueta: "Flujo del mes",
                valor: `${flujoDelMes >= 0 ? "+" : "−"} ${fmtM(Math.abs(flujoDelMes))}`,
                nota: "Ingresos menos gastos del mes",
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
                <div className="font-mono text-[9.5px] font-bold uppercase tracking-widest text-[var(--text-muted)]">
                  {c.etiqueta}
                </div>
                <div
                  className={cn(
                    "mt-3 break-words font-mono text-xl font-black tracking-tight tabular-nums",
                    c.clase,
                  )}
                >
                  {c.valor}
                </div>
                <div className="mt-1.5 text-[11px] text-[var(--text-muted)]">
                  {c.nota}
                </div>
              </div>
            ))}
          </div>
        </B2BPanel>

        <B2BPanel className="min-w-0 @5xl:col-span-1 @max-5xl:order-2">
          <div className="border-b border-[var(--border-subtle)] px-5 py-4">
            <B2BSectionTitle numero="04" titulo="Requieren acción" />
          </div>
          <div>
            {asistencia.disponible && (
              <FilaAccion
                icono={QrCode}
                etiqueta="Sin marca de asistencia hoy"
                cantidad={asistencia.sinMarca}
                href="/dashboard/rrhh/asistencia"
              />
            )}
            {/* Sin lectura de trámites no se afirma "0 plazos": la fila se oculta. */}
            {plazosDisponibles && (
              <FilaAccion
                icono={CalendarDays}
                etiqueta="Plazos DOM por vencer (≤ 15 días)"
                cantidad={alertasPlazos.length}
                href={
                  alertasPlazos[0]
                    ? `/dashboard/proyectos/${alertasPlazos[0].proyectoId}/permisos`
                    : "/dashboard/proyectos"
                }
              />
            )}
            {partesDiariosDisponibles && (
              <FilaAccion
                icono={CalendarDays}
                etiqueta="Reportes diarios sin cierre"
                cantidad={partesDiariosPendientes}
                href={
                  primerPartePendiente
                    ? `/dashboard/proyectos/${primerPartePendiente.proyectoId}/ejecucion/parte-diario?fecha=${primerPartePendiente.fecha}`
                    : "/dashboard/proyectos"
                }
              />
            )}
            <FilaAccion
              icono={CreditCard}
              etiqueta="Facturas vencidas"
              cantidad={facturasVencidasCount}
              href="/dashboard/finanzas/cxc"
            />
            <FilaAccion
              icono={ShieldAlert}
              etiqueta="RDIs abiertas"
              cantidad={rdiAbiertas}
              href="/dashboard/proyectos"
            />
            <FilaAccion
              icono={ClipboardX}
              etiqueta="No conformidades"
              cantidad={ncrPendientes}
              href="/dashboard/proyectos"
            />
          </div>
        </B2BPanel>
      </div>

      {/* ══ 05 Accesos rápidos ══ */}
      <div className="order-4 space-y-3 @max-5xl:order-3">
        <B2BSectionTitle numero="05" titulo="Accesos rápidos" />
        <div className="flex snap-x gap-3 overflow-x-auto pb-1 @md:grid @md:grid-cols-3 @md:overflow-visible @md:pb-0 @3xl:grid-cols-5 @7xl:grid-cols-9">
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
            etiqueta="Estados de pago"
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
            href="/dashboard/configuracion"
          />
        </div>
      </div>
    </div>
  );
}
