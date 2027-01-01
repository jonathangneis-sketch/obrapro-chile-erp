"use client";

import React from "react";
import Link from "next/link";
import { cn } from "@/lib/utils";
import { usePermissions } from "@/hooks/usePermissions";
import { moduloDeRuta } from "@/lib/domain/rbac/permissions";
import { moduloPlanDeRuta } from "@/components/billing/AvisoPlanModulo";
import { usePlanCompartido } from "@/contexts/SubscriptionContext";
import { planIncluyeModulo } from "@/lib/domain/billing/moduloAcceso";
import type { Lectura } from "@/lib/domain/inicio/porResolverHoy";

/**
 * ¿Puede el rol actual abrir esta ruta del panel? Los accesos y filas que
 * llevan a un módulo vedado se ocultan: antes un jefe de terreno veía
 * «Liquidaciones» o «Facturas vencidas», hacía clic y el RouteGuard lo
 * devolvía al inicio con un aviso de permisos (auditoría 26-nov-2026).
 */
export function usePuedeVerRuta() {
  const { canAccess } = usePermissions();
  return (href: string) => {
    const modulo = moduloDeRuta(href.split("?")[0]);
    return modulo === null || modulo === "publico" || canAccess(modulo);
  };
}

/**
 * ¿Corresponde mostrar esta fila? El rol abre la pantalla Y el plan incluye el
 * módulo. Con el plan aún desconocido, lo que depende de él no se muestra.
 */
export function usePuedeResolver() {
  const puedeVer = usePuedeVerRuta();
  const { plan, loading } = usePlanCompartido();
  return (href: string) => {
    const ruta = href.split("?")[0];
    if (!puedeVer(ruta)) return false;
    const modulo = moduloPlanDeRuta(moduloDeRuta(ruta), ruta);
    return !modulo || (!loading && planIncluyeModulo(plan, modulo));
  };
}

/** Fila de «Por resolver hoy»: etiqueta + contador, destacado si hay algo que hacer. */
export function FilaAccion({
  icono: Icono,
  etiqueta,
  detalle,
  lectura,
  href,
}: {
  icono: React.ElementType;
  etiqueta: string;
  /** Segunda línea opcional (desglose de la cifra). */
  detalle?: string;
  lectura: Lectura;
  href: string;
}) {
  const pendiente = lectura.estado === "ok" && lectura.cantidad > 0;
  return (
    <Link
      href={href}
      className="group flex items-center justify-between gap-4 border-b border-[var(--border-subtle)] px-6 py-4 transition-colors last:border-b-0 hover:bg-[var(--bg-elevated)]"
    >
      <span className="flex min-w-0 items-center gap-4">
        <Icono
          size={16}
          strokeWidth={1.5}
          className={cn(
            "shrink-0",
            pendiente ? "text-[var(--primary)]" : "text-[var(--text-muted)]",
          )}
        />
        <span className="min-w-0">
          <span className="block break-words text-caption text-[var(--text-secondary)] group-hover:underline">
            {etiqueta}
          </span>
          {detalle && (
            <span className="block break-words text-caption text-[var(--text-muted)]">{detalle}</span>
          )}
        </span>
      </span>
      {lectura.estado === "error" ? (
        <span className="shrink-0 text-right text-caption text-[var(--text-muted)]">No se pudo leer</span>
      ) : (
        <span
          className={cn(
            "flex h-6 min-w-[28px] shrink-0 items-center justify-center border px-2 font-mono text-caption font-bold tabular-nums",
            pendiente
              ? "border-[color-mix(in_srgb,var(--primary)_30%,transparent)] text-[var(--primary)]"
              : "border-[var(--border-subtle)] text-[var(--text-muted)]",
          )}
        >
          {lectura.estado === "ok" ? lectura.cantidad : "…"}
        </span>
      )}
    </Link>
  );
}

/** Acceso rápido del inicio; se oculta si el rol no puede abrir el destino. */
export function AccesoRapido({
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
  const puedeVer = usePuedeVerRuta();
  if (!puedeVer(href)) return null;
  return (
    <Link
      href={href}
      className={cn(
        "flex min-w-[6.75rem] shrink-0 snap-start flex-col items-center justify-center gap-4 border px-2 py-4 text-center transition-colors @md:min-w-0",
        destacado
          ? "border-[color-mix(in_srgb,var(--primary)_50%,transparent)] bg-[color-mix(in_srgb,var(--primary)_8%,transparent)] text-[var(--primary)] hover:bg-[color-mix(in_srgb,var(--primary)_14%,transparent)]"
          : "border-[var(--border-default)] bg-[var(--bg-surface)] text-[var(--text-muted)] hover:bg-[var(--bg-elevated)] hover:text-[var(--primary)] hover:border-[color-mix(in_srgb,var(--primary)_40%,transparent)]",
      )}
    >
      <Icono size={20} strokeWidth={1.5} />
      <span className="max-w-full break-words font-mono text-caption font-bold uppercase leading-tight tracking-widest">
        {etiqueta}
      </span>
    </Link>
  );
}
