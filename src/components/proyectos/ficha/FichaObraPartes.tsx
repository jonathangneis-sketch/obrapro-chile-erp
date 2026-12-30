"use client";

/**
 * Piezas de la ficha de obra (`/dashboard/proyectos/{id}/resumen`).
 * Mismo lenguaje que el Centro de Operaciones de RRHH: bordes rectos de 1 px,
 * mono en mayúsculas para rótulos, hover invertido, y baldosas grandes para el
 * pulgar en terreno. Se adapta al ancho real del contenido (variantes `@`).
 */

import React from "react";
import Link from "next/link";
import {
  AlertTriangle, BookOpenCheck, Calculator, CalendarDays, CalendarRange,
  CheckCircle2, ChevronDown, ChevronRight, ClipboardCheck, Clock, FileStack,
  FolderOpen, HardHat, Handshake, Landmark, Layers, LayoutGrid, Package,
  Receipt, Ruler, ShieldAlert, ShoppingCart, Sparkles, Stamp, Wallet,
  type LucideIcon,
} from "lucide-react";
import type { AccesoObra, IconoObra } from "@/lib/proyectos/accesosObra";
import { ETIQUETA_BASE_COSTO, rutaAlerta, type AlertaObra, type ResumenCostoObra } from "@/lib/domain/proyectos/fichaObra";
import { formatMoneda } from "@/lib/utils/formatoMoneda";
import { formatFechaCL } from "@/lib/utils/fechaChile";
import { B2BPanel } from "@/components/b2b";
import type { HitoProximo } from "@/lib/services/evmService";

const ICONOS: Record<IconoObra, LucideIcon> = {
  parte: BookOpenCheck,
  asistencia: Clock,
  plan: CalendarRange,
  bodega: Package,
  sso: ShieldAlert,
  calidad: ClipboardCheck,
  oc: ShoppingCart,
  presupuesto: Calculator,
  cubicacion: Ruler,
  programacion: CalendarDays,
  ingenieria: Layers,
  ejecucion: HardHat,
  finanzas: Receipt,
  gastos: Wallet,
  edp: Landmark,
  subcontratos: Handshake,
  compras: ShoppingCart,
  permisos: Stamp,
  documentos: FolderOpen,
  expediente: FileStack,
  ia: Sparkles,
};

const CLASE_BALDOSA =
  "group flex min-h-[96px] min-w-0 flex-col justify-between gap-3 border border-[var(--border-default)] bg-[var(--bg-surface)] p-3 shadow-card transition-colors hover:border-[var(--border-strong)] active:bg-[var(--bg-subtle)]";

function Baldosa({ icono: Icono, etiqueta }: { icono: LucideIcon; etiqueta: string }) {
  return (
    <>
      <span className="flex h-10 w-10 shrink-0 items-center justify-center border border-[var(--border-subtle)] bg-[var(--bg-subtle)] text-[var(--text-primary)]">
        <Icono size={20} strokeWidth={1.75} />
      </span>
      <span lang="es" className="block hyphens-auto font-sans text-[13px] font-semibold leading-tight tracking-tight text-[var(--text-primary)] [overflow-wrap:normal]">
        {etiqueta}
      </span>
    </>
  );
}

/* ─────────────────────────── Accesos de terreno ─────────────────────────── */

export function AccesosObra({
  proyectoId, principales, mas,
}: { proyectoId: string; principales: AccesoObra[]; mas: AccesoObra[] }) {
  const [verMas, setVerMas] = React.useState(false);
  const base = `/dashboard/proyectos/${proyectoId}`;
  return (
    <section aria-label="Accesos de la obra">
      <h2 className="mb-3 flex items-center gap-2 font-mono text-[13px] font-black uppercase tracking-widest text-[var(--text-primary)]">
        <LayoutGrid size={16} /> En terreno
      </h2>
      <div className="grid grid-cols-2 @sm:grid-cols-3 gap-2 @2xl:grid-cols-5 @2xl:gap-3 @6xl:grid-cols-9">
        {principales.map((a) => (
          <Link key={a.ruta} href={`${base}/${a.ruta}`} className={CLASE_BALDOSA}>
            <Baldosa icono={ICONOS[a.icono]} etiqueta={a.etiqueta} />
          </Link>
        ))}
        <button
          type="button"
          onClick={() => setVerMas((v) => !v)}
          aria-expanded={verMas}
          aria-controls="obra-mas-modulos"
          className={`${CLASE_BALDOSA} text-left`}
        >
          <Baldosa icono={verMas ? ChevronDown : LayoutGrid} etiqueta={verMas ? "Menos" : "Más"} />
        </button>
      </div>
      {verMas && (
        <div id="obra-mas-modulos" className="mt-3 border border-[var(--border-default)] bg-[var(--bg-base)] p-3">
          <h3 className="mb-3 font-mono text-[11px] font-black uppercase tracking-widest text-[var(--text-muted)]">
            Oficina técnica y administración
          </h3>
          <div className="grid grid-cols-2 @sm:grid-cols-3 gap-2 @2xl:grid-cols-5 @2xl:gap-3 @6xl:grid-cols-7">
            {mas.map((a) => (
              <Link key={a.ruta} href={`${base}/${a.ruta}`} className={CLASE_BALDOSA}>
                <Baldosa icono={ICONOS[a.icono]} etiqueta={a.etiqueta} />
              </Link>
            ))}
          </div>
        </div>
      )}
    </section>
  );
}

/* ─────────────────────────── Requieren acción ─────────────────────────── */

export function AlertasObra({
  proyectoId, alertas, cargando, vencimientosLaborales,
}: {
  proyectoId: string;
  alertas: AlertaObra[];
  cargando: boolean;
  vencimientosLaborales: "cargando" | "leidos" | "sin_leer";
}) {
  const visibles = alertas.slice(0, 5);
  return (
    <section className="border border-[var(--border-default)] bg-[var(--bg-surface)]" aria-label="Requieren acción">
      <div className="flex min-h-12 items-center gap-3 border-b border-[var(--text-primary)] bg-[var(--bg-base)] px-4 py-3">
        <AlertTriangle size={18} className="shrink-0 text-[var(--status-error)]" />
        <h2 className="flex-1 font-mono text-[13px] font-black uppercase tracking-widest text-[var(--text-primary)]">
          Requieren acción
        </h2>
        {!cargando && alertas.length > 0 && (
          <span className="min-w-6 border border-transparent bg-[var(--status-error)] px-1.5 py-0.5 text-center font-mono text-[12px] font-black text-[var(--bg-surface)]">
            {alertas.length}
          </span>
        )}
      </div>
      {cargando || (visibles.length === 0 && vencimientosLaborales === "cargando") ? (
        <p className="p-4 font-mono text-[12px] text-[var(--text-muted)]">Revisando la obra…</p>
      ) : visibles.length === 0 && vencimientosLaborales === "sin_leer" ? (
        <p className="p-4 text-[13px] text-[var(--text-secondary)]">
          Sin alertas en lo revisado. No se revisaron los vencimientos laborales.
        </p>
      ) : visibles.length === 0 ? (
        <p className="flex items-center gap-2 p-4 text-[13px] text-[var(--text-secondary)]">
          <CheckCircle2 size={16} className="shrink-0 text-[var(--status-success)]" />
          Obra al día: sin atrasos, sobrecostos ni pendientes.
        </p>
      ) : (
        <ul>
          {visibles.map((a) => (
            <li key={a.id} className="border-b border-[var(--border-subtle)] last:border-b-0">
              <Link href={rutaAlerta(a, proyectoId)} className="flex min-h-14 items-center gap-3 px-4 py-2.5 hover:bg-[var(--bg-base)]">
                <span
                  aria-hidden
                  className={`h-2.5 w-2.5 shrink-0 ${a.nivel === "critico" ? "bg-[var(--status-error)]" : "bg-[var(--status-warning)]"}`}
                />
                <span className="min-w-0 flex-1">
                  <span className="block text-[13px] font-bold leading-snug text-[var(--text-primary)]">{a.titulo}</span>
                  <span className="block text-[12px] leading-snug text-[var(--text-muted)]">{a.detalle}</span>
                </span>
                <ChevronRight size={16} className="shrink-0 text-[var(--text-muted)]" />
              </Link>
            </li>
          ))}
        </ul>
      )}
      {!cargando && alertas.length > visibles.length && (
        <p className="border-t border-[var(--border-subtle)] px-4 py-3 font-mono text-[12px] text-[var(--text-muted)]">
          + {alertas.length - visibles.length} más
        </p>
      )}
    </section>
  );
}

/* ────────────────────── Costo real contra presupuesto ────────────────────── */

function Barra({ pct, marca, alerta }: { pct: number; marca?: number | null; alerta?: boolean }) {
  return (
    <div className="relative h-3 w-full border border-[var(--border-default)] bg-[var(--bg-base)]">
      <div
        className={`h-full ${alerta ? "bg-[var(--status-error)]" : "bg-[var(--text-primary)]"}`}
        style={{ width: `${Math.max(0, Math.min(100, pct))}%` }}
      />
      {marca != null && (
        <div
          title="Avance físico"
          className="absolute -top-1 -bottom-1 w-0.5 bg-[var(--primary)]"
          style={{ left: `calc(${Math.max(0, Math.min(100, marca))}% - 1px)` }}
        />
      )}
    </div>
  );
}

export function CostoObra({
  proyectoId, costo, moneda, avance, cargando,
}: {
  proyectoId: string;
  costo: ResumenCostoObra | null;
  moneda: "CLP" | "UF";
  avance: number | null;
  cargando: boolean;
}) {
  // El registro de costos y el presupuesto convertido siempre están en pesos,
  // aunque la obra esté pactada en UF: rotularlos "UF" sería un error de 40.000×.
  const fmt = (n: number) => formatMoneda(n, "CLP");
  return (
    <section className="border border-[var(--border-default)] bg-[var(--bg-surface)]" aria-label="Costo contra presupuesto">
      <Link
        href={`/dashboard/proyectos/${proyectoId}/finanzas`}
        className="flex min-h-12 items-center gap-3 border-b border-[var(--border-default)] bg-[var(--bg-base)] px-4 py-3 hover:bg-[var(--bg-elevated)]"
      >
        <Receipt size={18} className="shrink-0 text-[var(--text-primary)]" />
        <h2 className="flex-1 font-mono text-[13px] font-black uppercase tracking-widest text-[var(--text-primary)]">
          Costo real vs costo presupuestado
        </h2>
        <ChevronRight size={16} className="shrink-0 text-[var(--text-muted)]" />
      </Link>

      <div className="space-y-5 p-4 @2xl:p-5">
        {cargando ? (
          <p className="font-mono text-[12px] text-[var(--text-muted)]">Leyendo el registro de costos…</p>
        ) : costo === null ? (
          <p className="flex gap-2 text-[13px] text-[var(--text-secondary)]">
            <ShieldAlert size={16} className="mt-0.5 shrink-0 text-[var(--text-muted)]" />
            Tu rol no tiene acceso al registro de costos de la obra (lo ven Administración, Contabilidad y el Gerente de Proyecto).
          </p>
        ) : (
          <>
            <div>
              <div className="mb-2 flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
                <span className="font-mono text-[22px] font-black text-[var(--text-primary)]">{fmt(costo.usado)}</span>
                <span className="font-mono text-[12px] text-[var(--text-muted)]">
                  {costo.presupuesto > 0
                    ? `de ${fmt(costo.presupuesto)} ${costo.base ? ETIQUETA_BASE_COSTO[costo.base] : "presupuestado"}${moneda === "UF" && costo.base === "meta" ? " (UF convertida a pesos)" : ""}`
                    : costo.notaPresupuesto
                      ? "Presupuesto en UF"
                      : "Sin meta de costo ni partidas con precio"}
                </span>
              </div>
              {costo.notaPresupuesto && (
                <p className="font-mono text-[11.5px] text-[var(--text-secondary)]">
                  Usado — · {costo.notaPresupuesto}
                </p>
              )}
              {costo.usadoPct !== null && (
                <>
                  <Barra pct={costo.usadoPct} marca={avance} alerta={costo.usadoPct > 100} />
                  <div className="mt-2 flex flex-wrap justify-between gap-2 font-mono text-[11.5px] text-[var(--text-secondary)]">
                    <span>Usado {costo.usadoPct.toLocaleString("es-CL")} %</span>
                    {avance !== null && (
                      <span className="flex items-center gap-1.5">
                        <span aria-hidden className="inline-block h-3 w-0.5 bg-[var(--primary)]" /> Avance físico {Math.round(avance)} %
                      </span>
                    )}
                  </div>
                </>
              )}
              <dl className="mt-3 grid grid-cols-1 @sm:grid-cols-3 gap-2 font-mono text-[11px]">
                {[
                  ["Gastado", costo.incurrido],
                  ["Comprometido", costo.comprometido],
                  ["Pagado", costo.pagado],
                ].map(([k, v]) => (
                  <div key={k as string} className="min-w-0 border border-[var(--border-default)] p-2">
                    <dt className="uppercase tracking-wider text-[var(--text-muted)]">{k}</dt>
                    <dd className="mt-1 truncate font-bold text-[var(--text-primary)]" title={fmt(v as number)}>{fmt(v as number)}</dd>
                  </div>
                ))}
              </dl>
            </div>

            {costo.porCategoria.length === 0 ? (
              <p className="text-[13px] text-[var(--text-secondary)]">
                Aún no hay costos imputados a esta obra. Se registran solos al aprobar órdenes de compra, liquidar sueldos o cargar gastos de la obra.
              </p>
            ) : (
              <ul className="space-y-3">
                {costo.porCategoria.map((c) => (
                  <li key={c.categoria}>
                    <div className="mb-1 flex items-baseline justify-between gap-3">
                      <span className="text-[13px] font-bold text-[var(--text-primary)]">{c.etiqueta}</span>
                      <span className="font-mono text-[12px] text-[var(--text-secondary)]">{fmt(c.usado)}</span>
                    </div>
                    <Barra pct={costo.usado > 0 ? (c.usado / costo.usado) * 100 : 0} />
                  </li>
                ))}
              </ul>
            )}
          </>
        )}
      </div>
    </section>
  );
}

/* ─────────────────────────────── Ficha técnica ─────────────────────────────── */

export function FichaTecnica({ filas }: { filas: [string, string | undefined][] }) {
  return (
    <details className="group border border-[var(--border-default)] bg-[var(--bg-surface)]" open>
      <summary className="flex min-h-12 cursor-pointer list-none items-center gap-3 border-b border-[var(--border-subtle)] px-4 py-3 [&::-webkit-details-marker]:hidden">
        <HardHat size={18} className="shrink-0 text-[var(--text-primary)]" />
        <h2 className="flex-1 font-mono text-[13px] font-black uppercase tracking-widest text-[var(--text-primary)]">Ficha técnica</h2>
        <ChevronDown size={16} className="shrink-0 text-[var(--text-muted)] transition-transform group-open:rotate-180" />
      </summary>
      <dl className="grid grid-cols-2 gap-x-4 gap-y-3 p-4">
        {filas.map(([k, v]) => (
          <div key={k} className="min-w-0">
            <dt className="font-mono text-[10.5px] uppercase tracking-widest text-[var(--text-muted)]">{k}</dt>
            <dd className="mt-0.5 break-words text-[13px] font-bold text-[var(--text-primary)]">{v || "Sin definir"}</dd>
          </div>
        ))}
      </dl>
    </details>
  );
}

/* ─────────────────────────────── Próximos hitos ─────────────────────────────── */

export function ProximosHitosObra({
  proyectoId,
  hitos,
  cargando,
}: {
  proyectoId: string;
  hitos: HitoProximo[];
  cargando: boolean;
}) {
  if (!cargando && hitos.length === 0) return null;

  return (
    <B2BPanel relleno="ninguno" aria-label="Próximos hitos del cronograma">
      <div className="flex min-h-12 items-center justify-between border-b border-[var(--text-primary)] bg-[var(--bg-base)] px-4 py-3">
        <div className="flex items-center gap-3">
          <CalendarDays size={18} className="shrink-0 text-[var(--text-primary)]" />
          <h2 className="font-mono text-[13px] font-black uppercase tracking-widest text-[var(--text-primary)]">
            Próximos hitos
          </h2>
        </div>
        <Link
          href={`/dashboard/proyectos/${proyectoId}/programacion`}
          className="font-mono text-[11px] font-bold uppercase tracking-wider text-[var(--text-muted)] hover:text-[var(--text-primary)]"
        >
          Ver Gantt →
        </Link>
      </div>

      <div className="p-4">
        {cargando ? (
          <p className="font-mono text-[12px] text-[var(--text-muted)]">Leyendo cronograma…</p>
        ) : (
          <ul className="divide-y divide-[var(--border-subtle)] font-mono text-[12px]">
            {hitos.map((h) => (
              <li key={h.id} className="flex items-center justify-between py-2.5 first:pt-0 last:pb-0">
                <div className="min-w-0 pr-3">
                  <span className="block truncate font-bold text-[var(--text-primary)]">{h.nombre}</span>
                  <span className="text-[11px] text-[var(--text-muted)]">
                    {formatFechaCL(h.fechaISO)} {h.esCritico && "· Ruta crítica"}
                  </span>
                </div>
                <span
                  className={`shrink-0 px-2 py-0.5 text-[11px] font-bold ${
                    h.diasRestantes < 0
                      ? "bg-[var(--status-error)] text-[var(--bg-surface)]"
                      : h.diasRestantes <= 7
                        ? "bg-[var(--status-warning)] text-[var(--ink)]"
                        : "border border-[var(--border-default)] text-[var(--text-secondary)]"
                  }`}
                >
                  {h.diasRestantes < 0
                    ? `Vencido hace ${Math.abs(h.diasRestantes)} d`
                    : h.diasRestantes === 0
                      ? "Hoy"
                      : `En ${h.diasRestantes} d`}
                </span>
              </li>
            ))}
          </ul>
        )}
      </div>
    </B2BPanel>
  );
}
