"use client";

import Link from "next/link";
import { motion } from "framer-motion";
import { ArrowUpRight, Lock } from "lucide-react";
import { B2BPanel } from "@/components/b2b";
import { HREF_PLANES } from "@/config/navegacion";
import {
  rutaAsistente,
  type AsistenteObra,
} from "@/config/asistentes";

/**
 * Tarjeta de un asistente en el índice. Si el plan no incluye IA, la tarjeta
 * entera lleva a Facturación (candado), no al asistente.
 */
export function TarjetaAsistente({
  asistente,
  proyectoId,
  bloqueado,
  indice,
}: {
  asistente: AsistenteObra;
  proyectoId: string;
  bloqueado: boolean;
  indice: number;
}) {
  const Icono = asistente.icono;
  const href = bloqueado ? HREF_PLANES : rutaAsistente(proyectoId, asistente.slug);

  return (
    <motion.li
      initial={{ opacity: 0, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.175, delay: indice * 0.04 }}
      className="min-w-0"
    >
      <Link
        href={href}
        aria-label={
          bloqueado
            ? `${asistente.nombre}: requiere un plan con IA. Ver planes`
            : `Abrir ${asistente.nombre}`
        }
        className="group block h-full outline-none focus-visible:ring-2 focus-visible:ring-[var(--text-primary)]"
      >
        <B2BPanel relleno="normal" className="flex h-full min-h-[11rem] flex-col gap-3 transition-colors group-hover:border-[var(--text-primary)]">
          <div className="flex items-start justify-between gap-3">
            <div className="flex min-w-0 items-center gap-3">
              <span
                className="flex h-10 w-10 shrink-0 items-center justify-center border border-[var(--border-default)] bg-[var(--bg-base)] text-[var(--text-primary)]"
                aria-hidden
              >
                <Icono size={20} strokeWidth={1.5} />
              </span>
              <span className="font-mono text-[10.5px] font-bold uppercase tracking-[0.18em] text-[var(--text-muted)]">
                Asistente {asistente.numero}
              </span>
            </div>
            {bloqueado ? (
              <Lock size={16} className="mt-1 shrink-0 text-[var(--text-muted)]" aria-hidden />
            ) : (
              <ArrowUpRight
                size={16}
                className="mt-1 shrink-0 text-[var(--text-muted)] transition-colors group-hover:text-[var(--text-primary)]"
                aria-hidden
              />
            )}
          </div>

          <div className="min-w-0">
            <h2 className="font-display text-base font-semibold leading-snug text-[var(--text-primary)]">
              {asistente.nombre}
            </h2>
            <p className="mt-1.5 text-[13px] leading-relaxed text-[var(--text-secondary)]">
              {asistente.descripcion}
            </p>
          </div>

          <div className="mt-auto">
            <p className="font-mono text-[10px] font-bold uppercase tracking-[0.14em] text-[var(--text-muted)]">
              Usa
            </p>
            <ul className="mt-1.5 flex flex-wrap gap-1.5">
              {asistente.datos.map((d) => (
                <li
                  key={d}
                  className="border border-[var(--border-default)] px-1.5 py-0.5 text-[11px] text-[var(--text-secondary)]"
                >
                  {d}
                </li>
              ))}
            </ul>
            {bloqueado && (
              <p className="mt-3 inline-flex min-h-6 items-center gap-1.5 border-b border-[var(--text-primary)] font-mono text-[10.5px] font-bold uppercase tracking-widest text-[var(--text-primary)]">
                Tu plan no incluye IA · Ver planes
              </p>
            )}
          </div>
        </B2BPanel>
      </Link>
    </motion.li>
  );
}
