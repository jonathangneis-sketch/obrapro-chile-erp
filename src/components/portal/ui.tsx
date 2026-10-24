"use client";
import { formatCLP as formatCLPCanonical } from "@/lib/formato";

/**
 * Kit visual del Portal del Trabajador — identidad ObraPro.
 *
 * Una sola forma de dibujar cada cosa en todas las páginas del portal:
 * papel de fondo, tarjetas blancas con borde fino, esquinas rectas, sin
 * sombras ni degradados, tinta para la acción principal y el naranjo solo como
 * marca (ítem activo, una raya de énfasis). Los colores de estado (verde,
 * ámbar, rojo) aparecen solo cuando hay un estado real que comunicar.
 *
 * Pensado para el trabajador en la obra, con el celular en la mano:
 *   - texto de lectura en Inter 15 px, nunca en mayúsculas sostenidas;
 *   - etiquetas cortas en JetBrains Mono, mayúsculas, 11 px;
 *   - títulos en Sora, en tipo oración;
 *   - todo lo que se toca mide al menos 48 px de alto.
 *
 * Ninguna página del portal debería definir su propio botón, tarjeta, aviso o
 * estado: si falta una pieza, se agrega aquí.
 */

import React from "react";
import Link from "next/link";
import { motion } from "framer-motion";
import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  ChevronRight,
  Info,
  Loader2,
  RefreshCw,
  XCircle,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";

const cx = (...c: (string | false | null | undefined)[]) =>
  c.filter(Boolean).join(" ");

/* ───────────────────────── Página ───────────────────────── */

export function PortalPagina({
  titulo,
  descripcion,
  volver,
  acciones,
  children,
  ancho = "normal",
}: {
  titulo: string;
  descripcion?: React.ReactNode;
  volver?: { href: string; etiqueta?: string };
  acciones?: React.ReactNode;
  children: React.ReactNode;
  ancho?: "normal" | "amplio";
}) {
  return (
    <div
      className={cx(
        "mx-auto w-full px-4 pb-10 pt-5 lg:px-8 lg:pt-10",
        ancho === "amplio" ? "max-w-5xl" : "max-w-3xl",
      )}
    >
      {volver && (
        <Link
          href={volver.href}
          className="mb-3 -ml-1 inline-flex min-h-11 items-center gap-1.5 px-1 font-mono text-[11px] font-semibold uppercase tracking-[0.08em] text-[var(--pt-text-muted)] hover:text-[var(--pt-text)]"
        >
          <ArrowLeft size={15} aria-hidden /> {volver.etiqueta ?? "Volver"}
        </Link>
      )}
      <header className="border-b border-[var(--pt-ink)] pb-4">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div className="min-w-0 flex-1">
            <h1 className="font-display text-[26px] font-bold leading-[1.15] tracking-[-0.02em] text-[var(--pt-text)] lg:text-[32px]">
              {titulo}
            </h1>
            {descripcion && (
              <p className="mt-1.5 max-w-2xl text-[15px] leading-relaxed text-[var(--pt-text-soft)]">
                {descripcion}
              </p>
            )}
          </div>
          {acciones && (
            <div className="flex shrink-0 flex-wrap gap-2">{acciones}</div>
          )}
        </div>
      </header>
      <motion.div
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.25, ease: "easeOut" }}
        className="mt-5 flex flex-col gap-6"
      >
        {children}
      </motion.div>
    </div>
  );
}

/** Bloque con rótulo: agrupa tarjetas de un mismo tema dentro de una página. */
export function Seccion({
  titulo,
  accion,
  children,
  className,
}: {
  titulo: string;
  accion?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <section className={cx("flex flex-col gap-2.5", className)}>
      <div className="flex min-h-8 items-center justify-between gap-3">
        <h2 className="flex items-center gap-2 font-mono text-[11px] font-bold uppercase tracking-[0.1em] text-[var(--pt-text-soft)]">
          <span aria-hidden className="h-[2px] w-3 bg-[var(--pt-accent)]" />
          {titulo}
        </h2>
        {accion}
      </div>
      {children}
    </section>
  );
}

/* ───────────────────────── Superficies ───────────────────────── */

export function Tarjeta({
  children,
  className,
  destacada = false,
  relleno = true,
}: {
  children: React.ReactNode;
  className?: string;
  /** Raya naranja a la izquierda: «esto requiere tu atención». Máximo una por pantalla. */
  destacada?: boolean;
  relleno?: boolean;
}) {
  return (
    <div
      className={cx(
        "relative min-w-0 border border-[var(--pt-border)] bg-[var(--pt-surface)]",
        relleno && "p-4",
        destacada && "border-l-[3px] border-l-[var(--pt-accent)]",
        className,
      )}
    >
      {children}
    </div>
  );
}

/** Lista de filas dentro de un mismo borde (menús, datos, historial). */
export function Lista({
  children,
  className,
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <div
      className={cx(
        "divide-y divide-[var(--pt-border-subtle)] border border-[var(--pt-border)] bg-[var(--pt-surface)]",
        className,
      )}
    >
      {children}
    </div>
  );
}

/** Fila navegable con ícono, título, detalle y flecha. */
export function FilaEnlace({
  href,
  icono: Icono,
  titulo,
  detalle,
  marcador,
  peligro = false,
  onClick,
  externo = false,
}: {
  href?: string;
  icono?: LucideIcon;
  titulo: string;
  detalle?: React.ReactNode;
  /** Número de pendientes (globo). */
  marcador?: number;
  peligro?: boolean;
  onClick?: () => void;
  externo?: boolean;
}) {
  const contenido = (
    <>
      {Icono && (
        <span
          className={cx(
            "flex h-10 w-10 shrink-0 items-center justify-center border",
            peligro
              ? "border-[var(--pt-danger-border)] text-[var(--pt-danger)]"
              : "border-[var(--pt-border)] text-[var(--pt-text)]",
          )}
        >
          <Icono size={19} strokeWidth={1.75} aria-hidden />
        </span>
      )}
      <span className="min-w-0 flex-1">
        <span
          className={cx(
            "block text-[15px] font-semibold leading-snug",
            peligro ? "text-[var(--pt-danger)]" : "text-[var(--pt-text)]",
          )}
        >
          {titulo}
        </span>
        {detalle && (
          <span className="mt-0.5 block text-[13px] leading-snug text-[var(--pt-text-muted)]">
            {detalle}
          </span>
        )}
      </span>
      {typeof marcador === "number" && marcador > 0 && (
        <span className="flex h-6 min-w-6 items-center justify-center bg-[var(--pt-accent)] px-1.5 font-mono text-[12px] font-bold text-[var(--pt-text)]">
          {marcador > 99 ? "99+" : marcador}
        </span>
      )}
      <ChevronRight
        size={18}
        className="shrink-0 text-[var(--pt-text-muted)]"
        aria-hidden
      />
    </>
  );
  const clase =
    "flex min-h-16 w-full items-center gap-3 px-4 py-3 text-left transition-colors hover:bg-[var(--pt-elevated)] active:bg-[var(--pt-elevated)]";
  if (href) {
    return externo ? (
      <a
        href={href}
        target="_blank"
        rel="noopener noreferrer"
        className={clase}
      >
        {contenido}
      </a>
    ) : (
      <Link href={href} className={clase}>
        {contenido}
      </Link>
    );
  }
  return (
    <button type="button" onClick={onClick} className={clase}>
      {contenido}
    </button>
  );
}

/** Par etiqueta / valor en una ficha de datos. */
export function FilaDato({
  etiqueta,
  valor,
  mono = false,
  vacio = "No registrado",
}: {
  etiqueta: string;
  valor: React.ReactNode;
  mono?: boolean;
  vacio?: string;
}) {
  const sinValor = valor === null || valor === undefined || valor === "";
  return (
    <div className="flex min-h-12 flex-wrap items-baseline justify-between gap-x-4 gap-y-0.5 px-4 py-2.5">
      <dt className="text-[13px] text-[var(--pt-text-muted)]">{etiqueta}</dt>
      <dd
        className={cx(
          "min-w-0 break-words text-right text-[15px]",
          sinValor
            ? "text-[var(--pt-text-muted)]"
            : "font-medium text-[var(--pt-text)]",
          mono && !sinValor && "font-mono",
        )}
      >
        {sinValor ? vacio : valor}
      </dd>
    </div>
  );
}

/* ───────────────────────── Cifras y estados ───────────────────────── */

export function Cifra({
  etiqueta,
  valor,
  unidad,
  detalle,
}: {
  etiqueta: string;
  valor: React.ReactNode;
  unidad?: string;
  detalle?: React.ReactNode;
}) {
  return (
    <div className="min-w-0">
      <p className="font-mono text-[11px] font-semibold uppercase tracking-[0.08em] text-[var(--pt-text-muted)]">
        {etiqueta}
      </p>
      <p className="mt-1 flex items-baseline gap-1.5 font-mono text-[28px] font-bold leading-none tracking-[-0.02em] text-[var(--pt-text)] pt-num">
        {valor}
        {unidad && (
          <span className="font-sans text-[14px] font-medium tracking-normal text-[var(--pt-text-soft)]">
            {unidad}
          </span>
        )}
      </p>
      {detalle && (
        <p className="mt-1.5 text-[13px] text-[var(--pt-text-muted)]">
          {detalle}
        </p>
      )}
    </div>
  );
}

export type TonoEstado = "ok" | "pendiente" | "alerta" | "neutro";

const ESTADO: Record<TonoEstado, { clase: string; icono: LucideIcon }> = {
  ok: {
    clase: "border-[var(--pt-ok-border)] text-[var(--pt-ok)]",
    icono: CheckCircle2,
  },
  pendiente: {
    clase: "border-[var(--pt-warn-border)] text-[var(--pt-warn)]",
    icono: AlertTriangle,
  },
  alerta: {
    clase: "border-[var(--pt-danger-border)] text-[var(--pt-danger)]",
    icono: XCircle,
  },
  neutro: {
    clase: "border-[var(--pt-border)] text-[var(--pt-text-soft)]",
    icono: Info,
  },
};

/** Etiqueta de estado real (firmada, pendiente, rechazada…). Ícono + texto: no depende solo del color. */
export function Estado({
  tono,
  children,
  sinIcono = false,
}: {
  tono: TonoEstado;
  children: React.ReactNode;
  sinIcono?: boolean;
}) {
  const { clase, icono: Icono } = ESTADO[tono];
  return (
    <span
      className={cx(
        "inline-flex min-h-7 items-center gap-1.5 border bg-[var(--pt-surface)] px-2 font-mono text-[11px] font-bold uppercase tracking-[0.06em]",
        clase,
      )}
    >
      {!sinIcono && <Icono size={13} aria-hidden />}
      {children}
    </span>
  );
}

/** Aviso dentro de una página. `info` es neutro (tinta); los demás, estados reales. */
export function Aviso({
  tono = "info",
  titulo,
  children,
  accion,
}: {
  tono?: "info" | "alerta" | "peligro" | "ok";
  titulo?: string;
  children?: React.ReactNode;
  accion?: React.ReactNode;
}) {
  const estilos = {
    info: {
      borde: "border-l-[var(--pt-ink)]",
      color: "text-[var(--pt-text)]",
      icono: Info,
    },
    ok: {
      borde: "border-l-[var(--pt-ok)]",
      color: "text-[var(--pt-ok)]",
      icono: CheckCircle2,
    },
    alerta: {
      borde: "border-l-[var(--pt-warn)]",
      color: "text-[var(--pt-warn)]",
      icono: AlertTriangle,
    },
    peligro: {
      borde: "border-l-[var(--pt-danger)]",
      color: "text-[var(--pt-danger)]",
      icono: XCircle,
    },
  }[tono];
  const Icono = estilos.icono;
  return (
    <div
      role={tono === "peligro" || tono === "alerta" ? "alert" : undefined}
      className={cx(
        "flex gap-3 border border-[var(--pt-border)] border-l-[3px] bg-[var(--pt-surface)] p-4",
        estilos.borde,
      )}
    >
      <Icono
        size={19}
        className={cx("mt-0.5 shrink-0", estilos.color)}
        aria-hidden
      />
      <div className="min-w-0 flex-1">
        {titulo && (
          <p className="text-[15px] font-semibold leading-snug text-[var(--pt-text)]">
            {titulo}
          </p>
        )}
        {children && (
          <div
            className={cx(
              "text-[14px] leading-relaxed text-[var(--pt-text-soft)]",
              titulo && "mt-1",
            )}
          >
            {children}
          </div>
        )}
        {accion && <div className="mt-3">{accion}</div>}
      </div>
    </div>
  );
}

/* ───────────────────────── Botones ───────────────────────── */

type VarianteBoton = "primario" | "secundario" | "peligro" | "texto";

const BOTON: Record<VarianteBoton, string> = {
  primario:
    "border border-[var(--pt-ink)] bg-[var(--pt-ink)] text-[var(--pt-text-inverse)] hover:bg-[var(--pt-ink-hover)]",
  secundario:
    "border border-[var(--pt-ink)] bg-[var(--pt-surface)] text-[var(--pt-text)] hover:bg-[var(--pt-elevated)]",
  peligro:
    "border border-[var(--pt-danger)] bg-[var(--pt-surface)] text-[var(--pt-danger)] hover:bg-[var(--pt-danger-soft)]",
  texto:
    "border border-transparent bg-transparent text-[var(--pt-text)] underline-offset-4 hover:underline",
};

const BASE_BOTON =
  "inline-flex min-h-12 items-center justify-center gap-2 px-5 text-[15px] font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-45 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--pt-accent)]";

export function Boton({
  variante = "primario",
  icono: Icono,
  cargando = false,
  completo = false,
  children,
  className,
  disabled,
  type = "button",
  ...resto
}: React.ButtonHTMLAttributes<HTMLButtonElement> & {
  variante?: VarianteBoton;
  icono?: LucideIcon;
  cargando?: boolean;
  completo?: boolean;
}) {
  return (
    <button
      type={type}
      disabled={disabled || cargando}
      aria-busy={cargando || undefined}
      className={cx(
        BASE_BOTON,
        BOTON[variante],
        completo && "w-full",
        className,
      )}
      {...resto}
    >
      {cargando ? (
        <Loader2 size={18} className="animate-spin" aria-hidden />
      ) : Icono ? (
        <Icono size={18} aria-hidden />
      ) : null}
      {children}
    </button>
  );
}

export function BotonEnlace({
  href,
  variante = "primario",
  icono: Icono,
  completo = false,
  externo = false,
  children,
  className,
}: {
  href: string;
  variante?: VarianteBoton;
  icono?: LucideIcon;
  completo?: boolean;
  externo?: boolean;
  children: React.ReactNode;
  className?: string;
}) {
  const clase = cx(
    BASE_BOTON,
    BOTON[variante],
    completo && "w-full",
    className,
  );
  const contenido = (
    <>
      {Icono && <Icono size={18} aria-hidden />}
      {children}
    </>
  );
  return externo ? (
    <a href={href} target="_blank" rel="noopener noreferrer" className={clase}>
      {contenido}
    </a>
  ) : (
    <Link href={href} className={clase}>
      {contenido}
    </Link>
  );
}

/** Botón cuadrado solo con ícono (actualizar, cerrar). Siempre con `etiqueta` para lectores de pantalla. */
export function BotonIcono({
  icono: Icono,
  etiqueta,
  girando = false,
  ...resto
}: React.ButtonHTMLAttributes<HTMLButtonElement> & {
  icono: LucideIcon;
  etiqueta: string;
  girando?: boolean;
}) {
  return (
    <button
      type="button"
      aria-label={etiqueta}
      title={etiqueta}
      className="inline-flex h-12 w-12 shrink-0 items-center justify-center border border-[var(--pt-border)] bg-[var(--pt-surface)] text-[var(--pt-text)] transition-colors hover:bg-[var(--pt-elevated)] disabled:opacity-45"
      {...resto}
    >
      <Icono
        size={19}
        className={girando ? "animate-spin" : undefined}
        aria-hidden
      />
    </button>
  );
}

export function BotonActualizar({
  onClick,
  cargando,
}: {
  onClick: () => void;
  cargando: boolean;
}) {
  return (
    <BotonIcono
      icono={RefreshCw}
      etiqueta="Actualizar"
      onClick={onClick}
      disabled={cargando}
      girando={cargando}
    />
  );
}

/* ───────────────────────── Estados de carga ───────────────────────── */

export function Vacio({
  icono: Icono,
  titulo,
  texto,
  accion,
}: {
  icono?: LucideIcon;
  titulo: string;
  texto?: React.ReactNode;
  accion?: React.ReactNode;
}) {
  return (
    <div className="flex flex-col items-center border border-dashed border-[var(--pt-border)] bg-[var(--pt-surface)] px-5 py-8 text-center">
      {Icono && (
        <Icono
          size={28}
          strokeWidth={1.5}
          className="mb-3 text-[var(--pt-text-muted)]"
          aria-hidden
        />
      )}
      <p className="text-[15px] font-semibold text-[var(--pt-text)]">
        {titulo}
      </p>
      {texto && (
        <p className="mt-1 max-w-sm text-[14px] leading-relaxed text-[var(--pt-text-muted)]">
          {texto}
        </p>
      )}
      {accion && <div className="mt-4">{accion}</div>}
    </div>
  );
}

export function ErrorCarga({
  mensaje,
  onReintentar,
}: {
  mensaje: string;
  onReintentar?: () => void;
}) {
  return (
    <Aviso
      tono="peligro"
      titulo="No pudimos cargar esta información"
      accion={
        onReintentar ? (
          <Boton variante="secundario" icono={RefreshCw} onClick={onReintentar}>
            Reintentar
          </Boton>
        ) : undefined
      }
    >
      {mensaje}
    </Aviso>
  );
}

/** Esqueleto que reserva el espacio del contenido mientras carga. */
export function Esqueleto({
  filas = 3,
  alto = 72,
}: {
  filas?: number;
  alto?: number;
}) {
  return (
    <div className="flex flex-col gap-3" aria-busy="true" aria-label="Cargando">
      {Array.from({ length: filas }).map((_, i) => (
        <div
          key={i}
          className="pt-skeleton border border-[var(--pt-border-subtle)]"
          style={{ height: alto }}
        />
      ))}
    </div>
  );
}

/** Pantalla completa de carga (sesión). */
export function CargandoPagina() {
  return (
    <div
      className="flex min-h-[50vh] flex-1 items-center justify-center"
      aria-busy="true"
      aria-label="Cargando"
    >
      <Loader2
        size={28}
        className="animate-spin text-[var(--pt-text-muted)]"
        aria-hidden
      />
    </div>
  );
}

/** Monto en pesos chilenos: $1.030.200 */
export function pesos(n: number | null | undefined): string {
  if (typeof n !== "number" || !Number.isFinite(n)) return "—";
  return `${formatCLPCanonical(Math.round(n))}`;
}
