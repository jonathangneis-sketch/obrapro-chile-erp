"use client";

import Link from "next/link";
import { motion } from "framer-motion";
import { ArrowUpRight, Crown } from "lucide-react";
import { B2BBadge } from "@/components/b2b";
import type { ModuloIngenieriaMetadata } from "@/lib/repositories/IngenieriaRepository";
import { ESTADO_CONFIG, type ModuleConfig } from "./modulos";

interface ModuleCardProps {
  mod: ModuleConfig;
  meta?: ModuloIngenieriaMetadata;
  proyectoId: string;
  idx: number;
  sheet: number;
}

export function ModuleCard({
  mod,
  meta,
  proyectoId,
  idx,
  sheet,
}: ModuleCardProps) {
  const estado = meta?.estado ?? "sin_datos";
  const cfg = ESTADO_CONFIG[estado];
  const Icon = mod.icon;
  const ruta =
    mod.ruta ?? `ingenieria/${mod.disciplina.replace("_", "-")}`;

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: idx * 0.04, duration: 0.3 }}
      className="h-full"
    >
      <Link
        href={`/dashboard/proyectos/${proyectoId}/${ruta}`}
        prefetch={false}
        className="group relative flex h-full min-h-[210px] w-full flex-col border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-6 transition-colors hover:border-[var(--primary)]"
      >
        {/* Row superior: N° de lámina + PRO / flecha */}
        <div className="mb-4 flex items-center justify-between">
          <span className="font-mono text-caption font-bold tracking-wider text-[var(--text-muted)]">
            {String(sheet).padStart(2, "0")}
          </span>
          {mod.isPro ? (
            <B2BBadge tono="pro" className="gap-2">
              <Crown size={8} aria-hidden />
              PRO
            </B2BBadge>
          ) : (
            <ArrowUpRight
              size={15}
              aria-hidden
              className="text-[var(--text-muted)] transition-colors group-hover:text-[var(--primary)]"
            />
          )}
        </div>

        <div className="mb-4">
          <Icon
            size={24}
            aria-hidden
            className="text-[var(--primary)]"
            strokeWidth={1.5}
          />
        </div>

        <div className="flex flex-1 flex-col">
          <h3 className="mb-2 font-mono text-caption font-bold uppercase tracking-tight text-[var(--text-primary)]">
            {mod.title}
          </h3>
          <p className="flex-1 text-caption leading-relaxed text-[var(--text-muted)]">
            {mod.description}
          </p>
          <span className="mt-4 max-w-full self-start break-words border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-2 py-1 font-mono text-caption font-bold text-[var(--text-secondary)]">
            {mod.normativa}
          </span>
        </div>

        <div className="mt-6 flex items-center justify-between gap-2 border-t border-[var(--border-subtle)] pt-4">
          <div className="flex items-center gap-2">
            <span className={`h-2 w-2 ${cfg.dot}`} aria-hidden />
            <span
              className={`font-mono text-caption font-bold uppercase tracking-wider ${cfg.color}`}
            >
              {cfg.label}
            </span>
          </div>
          {meta?.resumen ? (
            <span className="max-w-[100px] truncate font-mono text-caption text-[var(--text-muted)]">
              {meta.resumen}
            </span>
          ) : meta?.totalElementos ? (
            <span className="font-mono text-caption text-[var(--text-muted)]">
              {meta.totalElementos} elem.
            </span>
          ) : null}
        </div>
      </Link>
    </motion.div>
  );
}
