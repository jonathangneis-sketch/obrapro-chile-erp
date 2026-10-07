"use client";

/**
 * Piezas del inicio del Portal del Trabajador pensadas para el celular:
 * saludo compacto, aviso de firmas, resumen deslizable, jornada con botón
 * grande y grilla de accesos directos con globos de pendientes.
 *
 * Todo el inicio cabe en ~1,5 pantallas de un celular de 360 px: lo urgente
 * arriba, los accesos a un toque, y nada que obligue a deslizar para llegar a
 * una función.
 */

import React from "react";
import Link from "next/link";
import {
  ArrowRight, Building2, Clock, FileText, History, LogOut, PenTool,
  RefreshCw, Scale, ShieldAlert, ShieldCheck, User as UserIcon,
  Wallet, CalendarDays, ChevronRight,
} from "lucide-react";
import { ACCESOS_PORTAL, type AccesoPortal, type ClaveAcceso } from "@/lib/portal/accesos";

const ICONOS: Record<ClaveAcceso, typeof Clock> = {
  asistencia: Clock,
  liquidaciones: Wallet,
  documentos: FileText,
  solicitudes: CalendarDays,
  historial: History,
  perfil: UserIcon,
  empresa: Building2,
  "ley-karin": ShieldAlert,
  "mis-datos": ShieldCheck,
  derechos: Scale,
};

const TONO: Record<AccesoPortal["tono"], string> = {
  naranjo: "bg-[var(--pt-accent-soft)] text-[var(--pt-accent)]",
  verde: "bg-[var(--pt-ok-soft)] text-[var(--pt-ok)]",
  azul: "bg-[var(--pt-info-soft)] text-[var(--pt-info)]",
  morado: "bg-[var(--pt-violet-soft)] text-[var(--pt-violet)]",
  rosa: "bg-[var(--pt-rose-soft)] text-[var(--pt-rose)]",
  gris: "bg-[var(--pt-elevated)] text-[var(--pt-text-soft)]",
  rojo: "bg-[var(--pt-danger-soft)] text-[var(--pt-danger)]",
};

/* ───────────────────────── Saludo ───────────────────────── */

export function EncabezadoMovil({
  nombre, empresa, cargando, onActualizar,
}: { nombre: string; empresa?: string; cargando: boolean; onActualizar: () => void }) {
  const inicial = (nombre || "T").charAt(0).toUpperCase();
  return (
    <header className="flex items-center gap-3">
      <Link
        href="/portal/perfil"
        aria-label="Mi perfil"
        className="pt-redondo flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-[var(--pt-accent)] text-[20px] font-black text-[var(--pt-text-inverse)]"
      >
        {inicial}
      </Link>
      <div className="min-w-0 flex-1">
        <h1 className="truncate text-[20px] font-extrabold leading-tight text-[var(--pt-text)]">
          Hola, {nombre || "trabajador"}
        </h1>
        {empresa && (
          <p className="truncate text-[13px] text-[var(--pt-text-muted)]">{empresa}</p>
        )}
      </div>
      <button
        type="button"
        onClick={onActualizar}
        disabled={cargando}
        aria-label="Actualizar"
        className="pt-redondo flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[var(--pt-surface)] text-[var(--pt-text-soft)] shadow-sm disabled:opacity-50"
      >
        <RefreshCw size={18} className={cargando ? "animate-spin" : ""} />
      </button>
    </header>
  );
}

/* ───────────────────── Aviso de firmas ───────────────────── */

export function AvisoPorFirmar({ total }: { total: number }) {
  if (total <= 0) return null;
  return (
    <Link
      href="/portal/documentos"
      className="pt-redondo flex min-h-14 items-center gap-3 pt-radio-grande bg-[var(--pt-accent)] px-4 py-3 text-[var(--pt-text-inverse)] shadow-sm active:opacity-90"
    >
      <PenTool size={22} className="shrink-0" />
      <span className="min-w-0 flex-1 text-[15px] font-bold leading-snug">
        {total} documento{total > 1 ? "s" : ""} esperando tu firma
      </span>
      <ChevronRight size={20} className="shrink-0" />
    </Link>
  );
}

/* ─────────────────── Resumen deslizable ─────────────────── */

export interface TarjetaResumen {
  href: string;
  etiqueta: string;
  valor: string;
  nota: string;
  tono: AccesoPortal["tono"];
  icono: typeof Clock;
}

export function ResumenDeslizable({ tarjetas }: { tarjetas: TarjetaResumen[] }) {
  return (
    <section aria-label="Resumen">
      <h2 className="mb-2 px-1 text-[15px] font-bold text-[var(--pt-text)]">Tu resumen</h2>
      {/* Se desliza de lado dentro de su propia franja; la página no se ensancha. */}
      <div className="-mx-4 flex snap-x snap-mandatory gap-3 overflow-x-auto px-4 pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        {tarjetas.map((t) => {
          const Icono = t.icono;
          return (
            <Link
              key={t.etiqueta}
              href={t.href}
              className="pt-redondo flex min-h-[112px] w-[72%] max-w-[260px] shrink-0 snap-start flex-col justify-between pt-radio-grande bg-[var(--pt-surface)] p-4 shadow-sm active:opacity-90"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-[13px] font-semibold text-[var(--pt-text-muted)]">{t.etiqueta}</span>
                <span className={`pt-redondo flex h-8 w-8 items-center justify-center rounded-full ${TONO[t.tono]}`}>
                  <Icono size={16} />
                </span>
              </div>
              <div>
                <div className="pt-num truncate text-[26px] font-black leading-none text-[var(--pt-text)]">{t.valor}</div>
                <div className="mt-1.5 truncate text-[12.5px] text-[var(--pt-text-muted)]">{t.nota}</div>
              </div>
            </Link>
          );
        })}
      </div>
    </section>
  );
}

/* ───────────────────── Jornada de hoy ───────────────────── */

export function JornadaCompacta({ ultima }: { ultima: { etiqueta: string; hora: string } | null }) {
  return (
    <section className="pt-redondo pt-radio-grande bg-[var(--pt-surface)] p-4 shadow-sm" aria-label="Jornada de hoy">
      <div className="flex items-center gap-3">
        <span className="pt-redondo flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[var(--pt-accent-soft)] text-[var(--pt-accent)]">
          <Clock size={22} />
        </span>
        <div className="min-w-0 flex-1">
          <h2 className="text-[15px] font-bold text-[var(--pt-text)]">Jornada de hoy</h2>
          <p className="truncate text-[13px] text-[var(--pt-text-muted)]">
            {ultima ? `Última marca: ${ultima.etiqueta} ${ultima.hora}` : "Aún no marcas entrada"}
          </p>
        </div>
      </div>
      <Link
        href="/portal/asistencia"
        className="pt-redondo mt-3 flex min-h-12 w-full items-center justify-center gap-2 pt-radio-medio bg-[var(--pt-accent)] px-4 text-[15px] font-bold text-[var(--pt-text-inverse)] active:opacity-90"
      >
        {ultima ? "Ver mi asistencia" : "Marcar asistencia"}
        <ArrowRight size={18} />
      </Link>
    </section>
  );
}

/* ───────────────────── Accesos directos ───────────────────── */

export function GrillaAccesos({ globos }: { globos: Partial<Record<ClaveAcceso, number>> }) {
  return (
    <section aria-label="Accesos directos">
      <h2 className="mb-2 px-1 text-[15px] font-bold text-[var(--pt-text)]">Accesos directos</h2>
      {/* 3 columnas en pantallas angostas (360 px), 4 desde 400 px, más en tablet. */}
      <div className="grid grid-cols-3 gap-2 min-[400px]:grid-cols-4 sm:grid-cols-5 lg:grid-cols-5">
        {ACCESOS_PORTAL.map((a) => {
          const Icono = ICONOS[a.clave];
          const n = globos[a.clave] ?? 0;
          return (
            <Link
              key={a.clave}
              href={a.href}
              className="pt-redondo relative flex min-h-[92px] flex-col items-center justify-center gap-2 pt-radio-grande bg-[var(--pt-surface)] px-0.5 py-3 text-center shadow-sm active:scale-[0.97] active:opacity-90"
            >
              <span className={`pt-redondo flex h-11 w-11 items-center justify-center rounded-full ${TONO[a.tono]}`}>
                <Icono size={22} />
              </span>
              <span className="line-clamp-2 w-full text-[11.5px] font-semibold leading-tight tracking-tight text-[var(--pt-text)]">
                {a.etiqueta}
              </span>
              {n > 0 && (
                <span
                  aria-label={`${n} pendiente${n > 1 ? "s" : ""}`}
                  className="pt-redondo absolute right-1.5 top-1.5 flex h-5 min-w-5 items-center justify-center rounded-full bg-[var(--pt-accent)] px-1 text-[11px] font-bold leading-none text-[var(--pt-text-inverse)]"
                >
                  {n > 99 ? "99+" : n}
                </span>
              )}
            </Link>
          );
        })}
      </div>
    </section>
  );
}

/* ───────────────────── Cerrar sesión ───────────────────── */

export function CerrarSesionMovil({ onSalir }: { onSalir: () => void }) {
  return (
    <div className="lg:hidden">
      <button
        type="button"
        onClick={onSalir}
        className="pt-redondo flex min-h-12 w-full items-center justify-center gap-2 pt-radio-grande bg-[var(--pt-surface)] text-[15px] font-bold text-[var(--pt-danger)] shadow-sm active:opacity-90"
      >
        <LogOut size={18} /> Cerrar sesión
      </button>
    </div>
  );
}

