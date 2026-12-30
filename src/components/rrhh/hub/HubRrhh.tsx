"use client";

/**
 * Piezas del Centro de Operaciones de RRHH.
 *
 * Una sola pantalla que se adapta por el ANCHO REAL del contenido (variantes
 * `@`), no por el de la ventana:
 *   · celular   → 1 columna: KPI, alertas, accesos (3 por fila), vencimientos.
 *   · tablet    → accesos de 4 por fila.
 *   · escritorio → accesos de 6 por fila y las alertas en una columna lateral.
 * Estilo ObraPro: bordes rectos de 1 px, tipografía mono, hover invertido.
 */

import React from "react";
import Link from "next/link";
import {
  AlertTriangle, Award, BarChart3, CalendarClock, CalendarDays, CheckCircle2,
  ChevronDown, ChevronRight, Clock, Cake, FileSignature, FileText, FolderOpen,
  GraduationCap, HardHat, HeartPulse, LayoutGrid, Landmark, ScanLine, Stethoscope,
  ScrollText, ShieldAlert, ShieldCheck, Umbrella, Users, ArrowRightLeft,
  Banknote, Gavel, Handshake, type LucideIcon,
} from "lucide-react";
import type { AccesoRrhh, IconoRrhh } from "@/lib/rrhh/accesos";
import { MENSAJE_SIN_PLAN_RRHH, type VencimientosRRHH } from "@/hooks/useVencimientosRRHH";

const ICONOS: Record<IconoRrhh, LucideIcon> = {
  personas: Users,
  asistencia: Clock,
  contratos: FileSignature,
  liquidaciones: Banknote,
  documentos: FolderOpen,
  vacaciones: Umbrella,
  cumplimiento: ShieldCheck,
  previred: HeartPulse,
  finiquitos: FileText,
  costos: BarChart3,
  trato: Handshake,
  mas: LayoutGrid,
  certificados: Award,
  conciliacion: ArrowRightLeft,
  marcaje: ScanLine,
  arcop: ScrollText,
  karin: ShieldAlert,
  fiscalizacion: Gavel,
  cphs: HardHat,
  sence: GraduationCap,
  cumpleanos: Cake,
  cotizaciones: Landmark,
  licencias: Stethoscope,
};

/* ───────────────────────── KPI ───────────────────────── */

export interface CeldaKpi {
  href: string;
  icono: LucideIcon;
  valor: string;
  etiqueta: string;
  detalle?: string;
  alerta?: boolean;
}

/**
 * Franja de celdas KPI. Tres celdas van en una fila (también en el celular);
 * cuatro van en 2 × 2, para que ninguna quede sola en una fila coja.
 * Cada celda es su propia tarjeta: con esquinas suaves, el fondo tinta que antes
 * dibujaba los bordes asomaba como puntas negras. Los montos largos bajan de tamaño en vez
 * de cortarse: la cifra es lo primero que se lee y nunca debe quedar en «$743…».
 */
export function FranjaKpi({ celdas }: { celdas: CeldaKpi[] }) {
  const columnas = celdas.length === 3 ? "grid-cols-3" : "grid-cols-2";
  return (
    <div className={`grid ${columnas} gap-2 @md:gap-3`}>
      {celdas.map((c) => {
        const Icono = c.icono;
        const largo = c.valor.length > 7;
        const sinDato = c.valor === "—";
        return (
          <Link
            key={c.etiqueta}
            href={c.href}
            title={c.detalle ? `${c.etiqueta}: ${c.valor} · ${c.detalle}` : `${c.etiqueta}: ${c.valor}`}
            className="group min-w-0 border border-[var(--border-default)] bg-[var(--bg-surface)] shadow-card p-3 @md:px-5 @md:py-4 flex flex-col @md:flex-row @md:items-center gap-1.5 @md:gap-4 hover:border-[var(--border-strong)] transition-colors"
          >
            <Icono
              size={22}
              strokeWidth={1.75}
              className={`shrink-0 ${c.alerta ? "text-[var(--status-error)]" : "text-[var(--text-primary)]"}`}
            />
            <div className="min-w-0">
              <div
                className={`font-mono leading-none break-words ${sinDato ? "font-normal" : "font-bold"} ${largo ? "text-[18px] @md:text-[22px]" : "text-[26px] @md:text-[32px]"} ${c.alerta ? "text-[var(--status-error)]" : sinDato ? "text-[var(--text-muted)]" : "text-[var(--text-primary)]"}`}
              >
                {c.valor}
              </div>
              <div className="mt-1 font-mono text-[11px] font-bold uppercase tracking-wider text-[var(--text-secondary)] line-clamp-2">
                {c.etiqueta}
              </div>
              {c.detalle && (
                <div className="hidden @md:block mt-0.5 font-mono text-[11px] text-[var(--text-muted)] line-clamp-2">
                  {c.detalle}
                </div>
              )}
            </div>
          </Link>
        );
      })}
    </div>
  );
}

/* ─────────────────── Requieren acción ─────────────────── */

export function PanelRequierenAccion({ datos }: { datos: VencimientosRRHH }) {
  const { loading, error, alertas, pendientes } = datos;
  const criticas = alertas.filter(
    (a) => a.nivel === "vencido" || a.nivel === "critico" || a.nivel === "urgente",
  );

  return (
    <section className="border border-[var(--border-default)] bg-[var(--bg-surface)]" aria-label="Requieren acción">
      <Link
        href="/dashboard/rrhh/vencimientos"
        className="flex min-h-12 items-center gap-3 border-b border-[var(--border-default)] bg-[var(--bg-base)] px-4 py-3 hover:bg-[var(--bg-elevated)]"
      >
        <AlertTriangle size={18} className="shrink-0 text-[var(--status-error)]" />
        <h2 className="flex-1 font-mono text-[13px] font-black uppercase tracking-widest text-[var(--text-primary)]">
          Requieren acción
        </h2>
        {!loading && !error && pendientes > 0 && (
          <span className="min-w-6 border border-transparent bg-[var(--status-error)] px-1.5 py-0.5 text-center font-mono text-[12px] font-black text-[var(--bg-surface)]">
            {pendientes}
          </span>
        )}
        <ChevronRight size={16} className="shrink-0 text-[var(--text-muted)]" />
      </Link>

      {/* Si la lectura falla se dice, no se muestra un «todo en orden» falso. */}
      {datos.sinPlan ? (
        <p className="p-4 text-[13px] text-[var(--text-secondary)]">
          {MENSAJE_SIN_PLAN_RRHH} Por eso no revisamos vencimientos.
        </p>
      ) : error ? (
        <p role="alert" className="flex gap-2 p-4 text-[13px] text-[var(--text-primary)]">
          <ShieldAlert size={16} className="mt-0.5 shrink-0 text-[var(--status-error)]" />
          {error} No se muestra «sin alertas» porque no se pudo comprobar.
        </p>
      ) : loading ? (
        <p className="p-4 font-mono text-[12px] text-[var(--text-muted)]">Verificando vencimientos…</p>
      ) : criticas.length === 0 ? (
        <p className="flex items-center gap-2 p-4 text-[13px] text-[var(--text-secondary)]">
          <CheckCircle2 size={16} className="shrink-0 text-[var(--status-success)]" />
          Sin vencimientos pendientes.
        </p>
      ) : (
        <ul>
          {criticas.slice(0, 3).map((a) => (
            <li key={`${a.trabajadorId}-${a.tipo}-${a.detalle}`} className="border-b border-[var(--border-subtle)] last:border-b-0">
              <Link
                href="/dashboard/rrhh/vencimientos"
                className="flex min-h-12 items-center gap-3 px-4 py-2.5 hover:bg-[var(--bg-base)]"
              >
                <span
                  aria-hidden
                  className={`h-2.5 w-2.5 shrink-0 ${a.nivel === "vencido" ? "bg-[var(--status-error)]" : "bg-[var(--status-warning)]"}`}
                />
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[13px] font-bold text-[var(--text-primary)]">{a.detalle}</span>
                  <span className="block truncate text-[12px] text-[var(--text-muted)]">{a.trabajadorNombre}</span>
                </span>
                <ChevronRight size={16} className="shrink-0 text-[var(--text-muted)]" />
              </Link>
            </li>
          ))}
        </ul>
      )}

      {!loading && !error && criticas.length > 0 && (
        <Link
          href="/dashboard/rrhh/vencimientos"
          className="flex min-h-12 items-center gap-2 border-t border-[var(--border-subtle)] px-4 font-mono text-[12px] font-bold uppercase tracking-widest text-[var(--primary)] hover:underline"
        >
          Ver todas las alertas ({criticas.length}) →
        </Link>
      )}
    </section>
  );
}

/* ─────────────────── Accesos directos ─────────────────── */

function Baldosa({ a, icono: Icono, nota }: { a?: AccesoRrhh; icono?: LucideIcon; nota?: string }) {
  const Ico = Icono ?? ICONOS[a!.icono];
  return (
    <>
      <span className="flex h-10 w-10 shrink-0 items-center justify-center border border-[var(--border-subtle)] bg-[var(--bg-subtle)] text-[var(--text-primary)]">
        <Ico size={20} strokeWidth={1.75} />
      </span>
      <span className="min-w-0 w-full">
        <span className="block hyphens-auto font-sans text-[13px] font-semibold leading-tight tracking-tight text-[var(--text-primary)]">
          {a?.etiqueta ?? "Más"}
        </span>
        {nota && (
          <span className="mt-0.5 hidden @3xl:block font-mono text-[10.5px] text-[var(--text-muted)]">
            {nota}
          </span>
        )}
      </span>
    </>
  );
}

const CLASE_BALDOSA =
  "group flex min-h-[104px] min-w-0 flex-col justify-between gap-3 border border-[var(--border-default)] bg-[var(--bg-surface)] p-3 shadow-card transition-colors hover:border-[var(--border-strong)] active:bg-[var(--bg-subtle)]";

export function GrillaAccesosRrhh({
  principales,
  mas,
}: { principales: AccesoRrhh[]; mas: AccesoRrhh[] }) {
  const [verMas, setVerMas] = React.useState(false);
  return (
    <section aria-label="Accesos directos">
      <h2 className="mb-3 flex items-center gap-2 font-mono text-[13px] font-black uppercase tracking-widest text-[var(--text-primary)]">
        <LayoutGrid size={16} /> Accesos directos
      </h2>
      {/* 2 por fila en 320 px, 3 en celular ancho, 4 en tablet, 6 en escritorio. */}
      <div className="grid grid-cols-2 @sm:grid-cols-3 gap-2 @2xl:grid-cols-4 @7xl:grid-cols-6 @2xl:gap-3">
        {principales.map((a) => (
          <Link key={a.href} href={a.href} className={CLASE_BALDOSA}>
            <Baldosa a={a} nota={a.nota} />
          </Link>
        ))}
        <button
          type="button"
          onClick={() => setVerMas((v) => !v)}
          aria-expanded={verMas}
          aria-controls="rrhh-mas-modulos"
          className={`${CLASE_BALDOSA} text-left`}
        >
          <Baldosa icono={verMas ? ChevronDown : LayoutGrid} />
        </button>
      </div>

      {verMas && (
        <div id="rrhh-mas-modulos" className="mt-3 border border-[var(--border-default)] p-3 bg-[var(--bg-base)]">
          <h3 className="mb-3 font-mono text-[11px] font-black uppercase tracking-widest text-[var(--text-muted)]">
            Más módulos
          </h3>
          <div className="grid grid-cols-2 @sm:grid-cols-3 gap-2 @2xl:grid-cols-4 @7xl:grid-cols-6 @2xl:gap-3">
            {mas.map((a) => (
              <Link key={a.href} href={a.href} className={CLASE_BALDOSA}>
                <Baldosa a={a} nota={a.nota} />
              </Link>
            ))}
          </div>
        </div>
      )}
    </section>
  );
}

/* ─────────────────── Próximos vencimientos ─────────────────── */

export function ProximosVencimientos({
  loading, error, contratos, documentos,
}: { loading: boolean; error: string | null; contratos: number; documentos: number }) {
  return (
    <section className="border border-[var(--border-default)] bg-[var(--bg-surface)]" aria-label="Próximos vencimientos">
      <div className="flex min-h-12 items-center gap-3 border-b border-[var(--border-subtle)] px-4 py-3">
        <CalendarDays size={18} className="shrink-0 text-[var(--text-primary)]" />
        <h2 className="flex-1 font-mono text-[13px] font-black uppercase tracking-widest text-[var(--text-primary)]">
          Próximos vencimientos
        </h2>
        <Link
          href="/dashboard/rrhh/vencimientos"
          className="inline-flex min-h-6 shrink-0 items-center font-mono text-[11px] font-bold uppercase tracking-widest text-[var(--primary)] hover:underline"
        >
          Ver calendario →
        </Link>
      </div>
      <p className="flex items-center gap-2 px-4 py-3 font-mono text-[12.5px] text-[var(--text-secondary)]">
        <CalendarClock size={15} className="shrink-0 text-[var(--text-muted)]" />
        {loading
          ? "Verificando…"
          : error === MENSAJE_SIN_PLAN_RRHH
            ? "No incluido en tu plan"
            : error
            ? "No se pudo verificar"
            : `${contratos} contrato${contratos === 1 ? "" : "s"} · ${documentos} documento${documentos === 1 ? "" : "s"} · próximos 30 días`}
      </p>
    </section>
  );
}


