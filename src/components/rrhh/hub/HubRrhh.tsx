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
  ChevronRight, Clock, Cake, FileSignature, FileText, FolderOpen,
  GraduationCap, HardHat, HeartPulse, LayoutGrid, Landmark, ScanLine, Stethoscope,
  ScrollText, ShieldAlert, ShieldCheck, Umbrella, Users, ArrowRightLeft,
  Banknote, Gavel, Handshake, type LucideIcon,
} from "lucide-react";
import { GRUPOS_RRHH, type AccesoRrhh, type IconoRrhh } from "@/lib/rrhh/accesos";
import { MapaAccesos, type GrupoMapa } from "@/components/ui/MapaAccesos";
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
    <div className={`grid ${columnas} gap-2 @md:gap-4`}>
      {celdas.map((c) => {
        const Icono = c.icono;
        const sinDato = c.valor === "—";
        return (
          <Link
            data-kpi
            key={c.etiqueta}
            href={c.href}
            title={c.detalle ? `${c.etiqueta}: ${c.valor} · ${c.detalle}` : `${c.etiqueta}: ${c.valor}`}
            className="group min-w-0 border border-[var(--border-default)] bg-[var(--bg-surface)] shadow-card p-4 @md:px-6 @md:py-4 flex flex-col @md:flex-row @md:items-center gap-2 @md:gap-4 hover:border-[var(--border-strong)] transition-colors"
          >
            <Icono
              size={22}
              strokeWidth={1.75}
              className={`shrink-0 ${c.alerta ? "text-[var(--status-error)]" : "text-[var(--text-primary)]"}`}
            />
            <div className="min-w-0">
              <div
                className={`font-mono leading-none break-words ${sinDato ? "font-normal" : "font-bold"} text-titulo ${c.alerta ? "text-[var(--status-error)]" : sinDato ? "text-[var(--text-muted)]" : "text-[var(--text-primary)]"}`}
              >
                {c.valor}
              </div>
              <div className="mt-2 font-mono text-caption font-bold uppercase tracking-wider text-[var(--text-secondary)] line-clamp-2">
                {c.etiqueta}
              </div>
              {c.detalle && (
                <div className="hidden @md:block mt-2 font-mono text-caption text-[var(--text-muted)] line-clamp-2">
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
        className="flex min-h-12 items-center gap-4 border-b border-[var(--border-default)] bg-[var(--bg-base)] px-4 py-4 hover:bg-[var(--bg-elevated)]"
      >
        <AlertTriangle size={18} className="shrink-0 text-[var(--status-error)]" />
        <h2 className="flex-1 font-mono text-caption font-black uppercase tracking-widest text-[var(--text-primary)]">
          Requieren acción
        </h2>
        {!loading && !error && pendientes > 0 && (
          <span className="min-w-6 border border-transparent bg-[var(--status-error)] px-2 py-0.5 text-center font-mono text-caption font-black text-[var(--bg-surface)]">
            {pendientes}
          </span>
        )}
        <ChevronRight size={16} className="shrink-0 text-[var(--text-muted)]" />
      </Link>

      {/* Si la lectura falla se dice, no se muestra un «todo en orden» falso. */}
      {datos.sinPlan ? (
        <p className="p-4 text-caption text-[var(--text-secondary)]">
          {MENSAJE_SIN_PLAN_RRHH} Por eso no revisamos vencimientos.
        </p>
      ) : error ? (
        <p role="alert" className="flex gap-2 p-4 text-caption text-[var(--text-primary)]">
          <ShieldAlert size={16} className="mt-2 shrink-0 text-[var(--status-error)]" />
          {error} No se muestra «sin alertas» porque no se pudo comprobar.
        </p>
      ) : loading ? (
        <p className="p-4 font-mono text-caption text-[var(--text-muted)]">Verificando vencimientos…</p>
      ) : criticas.length === 0 ? (
        <p className="flex items-center gap-2 p-4 text-caption text-[var(--text-secondary)]">
          <CheckCircle2 size={16} className="shrink-0 text-[var(--status-success)]" />
          Sin vencimientos pendientes.
        </p>
      ) : (
        <ul>
          {criticas.slice(0, 3).map((a) => (
            <li key={`${a.trabajadorId}-${a.tipo}-${a.detalle}`} className="border-b border-[var(--border-subtle)] last:border-b-0">
              <Link
                href="/dashboard/rrhh/vencimientos"
                className="flex min-h-12 items-center gap-4 px-4 py-2 hover:bg-[var(--bg-base)]"
              >
                <span
                  aria-hidden
                  className={`h-2.5 w-2.5 shrink-0 ${a.nivel === "vencido" ? "bg-[var(--status-error)]" : "bg-[var(--status-warning)]"}`}
                />
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-caption font-bold text-[var(--text-primary)]">{a.detalle}</span>
                  <span className="block truncate text-caption text-[var(--text-muted)]">{a.trabajadorNombre}</span>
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
          className="flex min-h-12 items-center gap-2 border-t border-[var(--border-subtle)] px-4 font-mono text-caption font-bold uppercase tracking-widest text-[var(--primary)] hover:underline"
        >
          Ver todas las alertas ({criticas.length}) →
        </Link>
      )}
    </section>
  );
}

/* ─────────────────── Accesos (todos a la vista) ─────────────────── */

/**
 * Todos los módulos de RRHH a la vista, por tema, cada uno con una línea que
 * dice qué hay adentro. Antes once baldosas y un botón «Más» escondía el resto.
 * Los principales van primero dentro de su tema.
 */
export function GrillaAccesosRrhh({
  principales,
  mas,
}: { principales: AccesoRrhh[]; mas: AccesoRrhh[] }) {
  const todos = [...principales, ...mas];
  const grupos: GrupoMapa[] = GRUPOS_RRHH.map((g) => ({
    id: `rrhh-${g.id}`,
    titulo: g.titulo,
    accesos: todos
      .filter((a) => a.grupo === g.id)
      .map((a) => ({ href: a.href, etiqueta: a.etiqueta, descripcion: a.descripcion, icono: ICONOS[a.icono], nota: a.nota })),
  }));
  return (
    <MapaAccesos
      etiquetaSeccion="Accesos de RRHH"
      titulo="Todo lo de RRHH"
      descripcion="Cada módulo con lo que encuentras adentro."
      grupos={grupos}
    />
  );
}

/* ─────────────────── Próximos vencimientos ─────────────────── */

export function ProximosVencimientos({
  loading, error, contratos, documentos,
}: { loading: boolean; error: string | null; contratos: number; documentos: number }) {
  return (
    <section className="border border-[var(--border-default)] bg-[var(--bg-surface)]" aria-label="Próximos vencimientos">
      <div className="flex min-h-12 items-center gap-4 border-b border-[var(--border-subtle)] px-4 py-4">
        <CalendarDays size={18} className="shrink-0 text-[var(--text-primary)]" />
        <h2 className="flex-1 font-mono text-caption font-black uppercase tracking-widest text-[var(--text-primary)]">
          Próximos vencimientos
        </h2>
        <Link
          href="/dashboard/rrhh/vencimientos"
          className="inline-flex min-h-6 shrink-0 items-center font-mono text-caption font-bold uppercase tracking-widest text-[var(--primary)] hover:underline"
        >
          Ver calendario →
        </Link>
      </div>
      <p className="flex items-center gap-2 px-4 py-4 font-mono text-caption text-[var(--text-secondary)]">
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


