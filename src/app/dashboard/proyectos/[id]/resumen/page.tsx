"use client";

/**
 * Ficha de obra — la portada de cada proyecto.
 *
 * Una sola vista con lo que importa hoy en ESTA obra: avance contra plazo,
 * costo real contra presupuesto, quién está en terreno y qué requiere acción,
 * más los accesos que el jefe de obra usa a diario. Pensada primero para el
 * celular (una columna, botones grandes) y en escritorio ancho pasa a dos
 * columnas con las alertas a la derecha.
 *
 * Reemplaza al «Centro de Mando» anterior (2026-10-07), que mostraba los
 * mismos KPI sueltos pero no el costo real, la asistencia del día ni las
 * alertas, y listaba 18 módulos como enlaces de texto.
 */

import React from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { Activity, ArrowRight, Building2, CalendarDays, Gauge, MapPin, ShieldAlert, Timer, TrendingDown, TrendingUp, Users, Wallet } from "lucide-react";
import { EncabezadoPagina } from "@/components/ui/EncabezadoPagina";
import { VerMas } from "@/components/ui/VerMas";
import { useFichaObra } from "@/hooks/useFichaObra";
import { useIndicadoresEVM } from "@/hooks/useIndicadoresEVM";
import { ETIQUETA_BASE_COSTO } from "@/lib/domain/proyectos/fichaObra";
import { leerDesviacionEVM } from "@/lib/domain/proyectos/desviacionEVM";
import { FranjaKpi, type CeldaKpi } from "@/components/rrhh/hub/HubRrhh";
import { AccesosObra, AlertasObra, CostoObra, FichaTecnica, ProximosHitosObra } from "@/components/proyectos/ficha/FichaObraPartes";
import { ACCESOS_MAS_OBRA, ACCESOS_PRINCIPALES_OBRA } from "@/lib/proyectos/accesosObra";
import { B2BBadge, B2BPanel } from "@/components/b2b";
import { EditarDatosObra } from "@/components/proyectos/EditarDatosObra";
import { ControlArchivarProyecto } from "@/components/proyectos/ControlArchivarProyecto";
import type { FaseProyecto } from "@/lib/domain/proyectos/vistaProyecto";
import { formatFechaCL } from "@/lib/utils/fechaChile";
import { formatMoneda } from "@/lib/utils/formatoMoneda";
import { formatIndiceEVM } from "@/lib/formato";

const tonoFase = (fase: FaseProyecto) =>
  fase === "ejecucion" || fase === "recepcion" ? "plan" : fase === "estudio" ? "pro" : fase === "pausado" ? "alerta" : "neutro";

export default function FichaObraPage() {
  const { id } = useParams<{ id: string }>();
  const f = useFichaObra(id);
  const evm = useIndicadoresEVM(id);

  if (f.cargando && !f.proyecto) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center p-6" aria-busy="true">
        <div className="h-8 w-8 animate-spin border-2 border-[var(--text-primary)] border-t-transparent" />
      </div>
    );
  }

  if (!f.proyecto) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center p-4">
        <B2BPanel relleno="amplio" className="w-full max-w-[420px] text-center">
          <ShieldAlert size={28} className="mx-auto mb-4 text-[var(--primary)]" />
          <h1 className="mb-4 text-titulo">Sin acceso a esta obra</h1>
          <p className="mb-6 text-caption text-[var(--text-secondary)]">
            La obra no existe o tu cuenta no tiene acceso a ella.
          </p>
          <Link
            href="/dashboard/proyectos"
            className="inline-flex min-h-11 items-center gap-2 border border-[var(--text-primary)] px-6 font-mono text-caption font-bold uppercase tracking-wider text-[var(--text-primary)] hover:bg-[var(--text-primary)] hover:text-[var(--bg-surface)]"
          >
            Ver todas las obras <ArrowRight size={14} />
          </Link>
        </B2BPanel>
      </div>
    );
  }

  const p = f.proyecto;
  const plazo = f.plazo;
  const atraso = p.avance !== null && plazo?.pct != null && plazo.pct - p.avance >= 10;
  const sobrecosto = f.costo?.usadoPct != null && (f.costo.usadoPct > 100 || (p.avance !== null && f.costo.usadoPct - p.avance >= 10));
  const faltan = f.sinRegistroHoy !== null && f.sinRegistroHoy > 0;
  const base = `/dashboard/proyectos/${id}`;

  const kpis: CeldaKpi[] = [
    {
      href: `${base}/programacion`,
      icono: TrendingUp,
      valor: p.avance !== null ? `${Math.round(p.avance)}%` : "—",
      etiqueta: "Avance",
      detalle:
        evm.kpis && !evm.kpis.sinProgramacion && !evm.kpis.programaSinEnlazar
          ? `Planificado ${Math.round(evm.kpis.avancePlaneado)}% · ${plazo?.texto ?? "Sin plazo"}`
          : plazo?.pct != null
            ? `Plazo ${plazo.pct}% · ${plazo.texto}`
            : plazo?.texto ?? "Sin fechas",
      alerta: atraso,
    },
    {
      href: `${base}/finanzas`,
      icono: Wallet,
      valor: f.costo?.usadoPct != null ? `${Math.round(f.costo.usadoPct)}%` : "—",
      etiqueta: "Costo",
      detalle: f.costo ? f.costo.base
          ? `${formatMoneda(f.costo.usado, "CLP")} usado ${ETIQUETA_BASE_COSTO[f.costo.base]}`
          : `${formatMoneda(f.costo.usado, "CLP")} usado · sin costo presupuestado`
        : "Sin acceso",
      alerta: sobrecosto,
    },
    {
      href: `${base}/ejecucion/rrhh/asistencia`,
      icono: Users,
      valor: !f.dotacionDisponible ? "—" : f.presentesHoy !== null ? `${f.presentesHoy}/${f.dotacion}` : `—/${f.dotacion}`,
      etiqueta: "En obra hoy",
      detalle: !f.dotacionDisponible ? "Sin datos" : f.dotacion === 0 ? "Sin personal asignado" : f.sinRegistroHoy === null
            ? "No se pudo leer la asistencia"
            : faltan
              ? `${f.sinRegistroHoy} sin marcaje ni parte`
              : "Marcaje o parte diario al día",
      alerta: faltan,
    },
  ];

  // Valor ganado: CPI (costo) y SPI (plazo) con alerta bajo el umbral de gestión (5 %).
  const lecturaEVM = evm.kpis ? leerDesviacionEVM(evm.kpis) : null;
  const fmtIndice = formatIndiceEVM;
  const kpisEVM: CeldaKpi[] = [
    {
      href: `${base}/ejecucion`,
      icono: Gauge,
      valor: evm.cargando ? "…" : fmtIndice(lecturaEVM?.cpi.valor),
      etiqueta: "CPI costo",
      detalle: lecturaEVM?.cpi.texto ?? (evm.cargando ? "Calculando" : "Sin registro"),
      alerta: lecturaEVM?.cpi.estado === "alerta",
    },
    {
      href: `${base}/programacion`,
      icono: Timer,
      valor: evm.cargando ? "…" : fmtIndice(lecturaEVM?.spi.valor),
      etiqueta: "SPI plazo",
      detalle: lecturaEVM?.spi.texto ?? (evm.cargando ? "Calculando" : "Sin registro"),
      alerta: lecturaEVM?.spi.estado === "alerta",
    },
    {
      href: `${base}/ejecucion`,
      icono: Activity,
      valor: evm.kpis && !evm.kpis.sinPresupuesto ? formatMoneda(Math.round(evm.kpis.valorGanado), "CLP") : "—",
      etiqueta: "Valor ganado",
      detalle: evm.kpis && !evm.kpis.sinPresupuesto
          ? `Costo real ${formatMoneda(Math.round(evm.kpis.costoReal), "CLP")}${
              evm.kpis.costoSinPartida === null
                ? " solo en partidas"
                : evm.kpis.costoSinPartida >= 1
                  ? ` · ${formatMoneda(Math.round(evm.kpis.costoSinPartida), "CLP")} sin partida`
                  : ""
            }`
          : "Sin presupuesto",
    },
    {
      href: `${base}/finanzas`,
      icono: evm.kpis?.margenProyectadoPct != null && evm.kpis.margenProyectadoPct < 0 ? TrendingDown : TrendingUp,
      valor: evm.cargando
        ? "…"
        : evm.kpis?.margenProyectadoPct != null
          ? `${evm.kpis.margenProyectadoPct > 0 ? "+" : ""}${evm.kpis.margenProyectadoPct.toLocaleString("es-CL")}%`
          : "—",
      etiqueta: "Desviación de costo al término",
      detalle:
        evm.kpis?.eac != null
          ? `Costo est. ${formatMoneda(evm.kpis.eac, "CLP")}`
          : "Sin datos EVM",
      alerta: evm.kpis?.margenProyectadoPct != null && evm.kpis.margenProyectadoPct < -5,
    },
  ];

  const lugar = [p.comuna, p.region].filter(Boolean).join(", ");

  return (
    <div className="mx-auto w-full max-w-7xl p-4 @md:p-6 @3xl:p-8">
      <div className="w-full space-y-4 @md:space-y-6">
        <EncabezadoPagina
          seccion="Ficha de obra"
          titulo={p.nombre}
          descripcion={
            <span className="flex flex-wrap items-center gap-x-4 gap-y-2">
              {lugar && (
                <span className="inline-flex items-center gap-2"><MapPin size={13} className="shrink-0" aria-hidden />{lugar}</span>
              )}
              {plazo && (
                <span className="inline-flex items-center gap-2"><CalendarDays size={13} className="shrink-0" aria-hidden />{plazo.texto}</span>
              )}
              {plazo?.diasRestantes != null && (
                <span className={plazo.diasRestantes < 0 ? "font-bold text-[var(--status-error)]" : ""}>
                  {plazo.diasRestantes >= 0
                    ? `Término ${formatFechaCL(p.fechaTermino)} · faltan ${plazo.diasRestantes} días`
                    : `Venció el ${formatFechaCL(p.fechaTermino)}`}
                </span>
              )}
            </span>
          }
          acciones={
            <>
              {p.fase !== "finalizado" && p.fase !== "historico" && (
                <EditarDatosObra proyectoId={id} onCambio={() => window.location.reload()} />
              )}
              <ControlArchivarProyecto
                proyectoId={id}
                archivado={p.fase === "finalizado" || p.fase === "historico"}
                onCambio={() => window.location.reload()}
                tamano="sm"
              />
            </>
          }
        >
          <div className="mt-4 flex flex-wrap items-center gap-2">
            <B2BBadge tono={tonoFase(p.fase)}>{p.etiquetaFase || "Sin estado"}</B2BBadge>
            {p.tipo && <B2BBadge>{p.tipo}</B2BBadge>}
          </div>
        </EncabezadoPagina>

        {/* Celular/tablet: KPI → alertas → accesos → costo → ficha.
            Escritorio ancho: columna principal + columna lateral (alertas y ficha). */}
        <div className="grid gap-4 @md:gap-6 @5xl:grid-cols-[minmax(0,1fr)_380px] @5xl:items-start">
          <div className="order-1 min-w-0 @5xl:col-start-1 @5xl:row-start-1">
            <FranjaKpi celdas={kpis} />
            {/* En celular, los indicadores de valor ganado quedan plegados: lo que
                se usa para operar a diario es avance, costo y gente en obra. */}
            <div className="mt-4">
              <VerMas titulo="indicadores de control">
                <FranjaKpi celdas={kpisEVM} />
              </VerMas>
            </div>
          </div>

          <div className="contents @5xl:col-start-2 @5xl:row-span-3 @5xl:row-start-1 @5xl:block @5xl:space-y-6">
            <div className="order-2 min-w-0 space-y-4">
              <AlertasObra
                proyectoId={id}
                alertas={f.alertas}
                cargando={f.cargando}
                vencimientosLaborales={f.vencimientosLaborales}
              />
              <ProximosHitosObra proyectoId={id} hitos={evm.kpis?.proximosHitos ?? []} cargando={evm.cargando} />
            </div>
            <div className="order-5 min-w-0">
              <VerMas titulo="ficha técnica">
              <FichaTecnica
                filas={[
                  ["Mandante", p.mandante],
                  ["Ubicación", lugar || undefined],
                  ["Director de obra", p.encargado],
                  ["I.T.O.", p.ito],
                  ["Contacto", p.telefono],
                  ["Presupuesto de venta", p.presupuesto > 0 ? formatMoneda(p.presupuesto, p.moneda) : undefined],
                  ["RUT de la obra", p.rutObra],
                  ["Inicio", p.fechaInicio ? formatFechaCL(p.fechaInicio) : undefined],
                  ["Término", p.fechaTermino ? formatFechaCL(p.fechaTermino) : undefined],
                ]}
              />
              {p.descripcion && (
                <p className="mt-4 flex gap-2 text-caption leading-relaxed text-[var(--text-secondary)]">
                  <Building2 size={14} className="mt-2 shrink-0" /> {p.descripcion}
                </p>
              )}
              </VerMas>
            </div>
          </div>

          <div className="order-3 min-w-0 @5xl:col-start-1 @5xl:row-start-2">
            <AccesosObra proyectoId={id} principales={ACCESOS_PRINCIPALES_OBRA} mas={ACCESOS_MAS_OBRA} />
          </div>

          <div className="order-4 min-w-0 @5xl:col-start-1 @5xl:row-start-3">
            <VerMas titulo="detalle del costo">
              <CostoObra proyectoId={id} costo={f.costo} moneda={p.moneda} avance={p.avance} cargando={f.cargando} />
            </VerMas>
          </div>
        </div>
      </div>
    </div>
  );
}
