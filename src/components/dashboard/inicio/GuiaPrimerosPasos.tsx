"use client";

import React, { useCallback, useMemo, useSyncExternalStore } from "react";
import Link from "next/link";
import { ArrowRight, Check, Lock } from "lucide-react";
import { cn } from "@/lib/utils";
import { B2BPanel, B2BBadge, B2BButton } from "@/components/b2b";
import { TAMANOS_BOTON } from "@/components/b2b/B2BButton";
import { usePermissions } from "@/hooks/usePermissions";
import {
  calcularPrimerosPasos,
  resumirPasos,
  siguientePaso,
  type EstadoPrimerosPasos,
} from "@/lib/domain/onboarding/primerosPasos";

const CLAVE_OCULTA = "obrapro:guia-primeros-pasos:oculta";

function claveOculta(organizationId: string): string {
  return `${CLAVE_OCULTA}:${organizationId}`;
}

function leerOculta(organizationId: string): boolean {
  try {
    return window.localStorage.getItem(claveOculta(organizationId)) === "1";
  } catch {
    return false;
  }
}

/** Respaldo en memoria: si el navegador no deja guardar, se oculta al menos hasta recargar. */
const ocultasEnMemoria = new Set<string>();
const suscriptores = new Set<() => void>();

function guardarOculta(organizationId: string): void {
  ocultasEnMemoria.add(organizationId);
  try {
    window.localStorage.setItem(claveOculta(organizationId), "1");
  } catch {
    /* sin almacenamiento: solo queda el respaldo en memoria */
  }
  suscriptores.forEach((avisar) => avisar());
}

function suscribir(avisar: () => void): () => void {
  suscriptores.add(avisar);
  return () => {
    suscriptores.delete(avisar);
  };
}

/**
 * Tarjeta de arranque para empresas nuevas. Solo muestra los pasos que el rol
 * puede abrir, y desaparece sola cuando todos están hechos o si el usuario la
 * oculta. Recibe el estado ya calculado con datos reales: si no hay estado
 * (lectura fallida), no dibuja nada.
 */
export function GuiaPrimerosPasos({
  estado,
  organizationId,
}: {
  estado: EstadoPrimerosPasos | null;
  organizationId: string;
}) {
  const { puedeIrA } = usePermissions();
  // En el servidor (y en la hidratación) la guía parte oculta para no parpadear.
  const oculta = useSyncExternalStore(
    suscribir,
    useCallback(
      () => ocultasEnMemoria.has(organizationId) || leerOculta(organizationId),
      [organizationId],
    ),
    () => true,
  );

  const resumen = useMemo(() => {
    if (!estado) return null;
    const completo = calcularPrimerosPasos(estado);
    return resumirPasos(completo.pasos.filter((p) => puedeIrA(p.href)));
  }, [estado, puedeIrA]);

  if (!resumen || oculta) return null;
  if (resumen.total === 0 || resumen.terminado) return null;

  const porcentaje = Math.round((resumen.completados / resumen.total) * 100);
  const siguiente = siguientePaso(resumen.pasos);

  return (
    <B2BPanel marcas aria-label="Primeros pasos">
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[var(--border-subtle)] px-5 py-4">
        <div className="min-w-0">
          <h2 className="font-display text-[16px] font-semibold text-[var(--text-primary)]">
            Primeros pasos
          </h2>
          <p className="mt-1 text-[13px] text-[var(--text-secondary)]">
            {resumen.completados} de {resumen.total} listos · deja tu primera obra funcionando hoy.
          </p>
        </div>
        <B2BButton
          variant="ghost"
          tamano="sm"
          onClick={() => {
            guardarOculta(organizationId);
          }}
        >
          Ocultar guía
        </B2BButton>
      </div>

      <div className="px-5 pt-4">
        <div
          role="progressbar"
          aria-label="Avance de los primeros pasos"
          aria-valuemin={0}
          aria-valuemax={resumen.total}
          aria-valuenow={resumen.completados}
          aria-valuetext={`${resumen.completados} de ${resumen.total} pasos completados`}
          className="h-1.5 w-full overflow-hidden bg-[var(--border-subtle)]"
        >
          <div className="h-full bg-[var(--primary)]" style={{ width: `${porcentaje}%` }} />
        </div>
      </div>

      {siguiente ? (
        <div className="mx-5 mt-4 border border-[var(--border-default)] bg-[var(--bg-elevated)] p-4">
          <p className="text-[12px] font-medium text-[var(--text-muted)]">Siguiente paso</p>
          <p className="mt-1 break-words text-[15px] font-semibold text-[var(--text-primary)]">
            {siguiente.titulo}
          </p>
          <p className="mt-1 break-words text-[13px] text-[var(--text-secondary)]">{siguiente.descripcion}</p>
          <Link
            href={siguiente.href}
            className={cn(
              "mt-3 inline-flex items-center justify-center gap-2 border border-[var(--text-primary)] bg-[var(--text-primary)] font-semibold text-[var(--bg-surface)] transition-colors hover:opacity-90",
              TAMANOS_BOTON.md,
            )}
          >
            {siguiente.id === "obra" ? "Crear obra" : "Ir ahora"}
            <ArrowRight size={14} aria-hidden />
          </Link>
        </div>
      ) : null}

      <ul className="mt-3">
        {resumen.pasos.map((p) => {
          const pendienteBloqueado = !p.hecho && p.bloqueado;
          const contenido = (
            <>
              <span
                aria-hidden
                className={cn(
                  "mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center border",
                  p.hecho
                    ? "border-[var(--status-success)] bg-[var(--status-success)] text-[var(--bg-surface)]"
                    : "border-[var(--border-strong)] text-[var(--text-muted)]",
                )}
              >
                {p.hecho ? (
                  <Check size={13} strokeWidth={3} />
                ) : pendienteBloqueado ? (
                  <Lock size={11} />
                ) : null}
              </span>
              <span className="min-w-0 flex-1">
                <span
                  className={cn(
                    "block break-words text-[13px] font-medium",
                    p.hecho
                      ? "text-[var(--text-muted)] line-through"
                      : "text-[var(--text-primary)]",
                  )}
                >
                  {p.titulo}
                </span>
                <span className="mt-0.5 block break-words text-[12px] text-[var(--text-muted)]">
                  {pendienteBloqueado ? "Primero crea una obra." : p.descripcion}
                </span>
              </span>
              {p.hecho ? (
                <B2BBadge tono="ok">Listo</B2BBadge>
              ) : null}
            </>
          );
          const base =
            "flex items-start gap-3 border-b border-[var(--border-subtle)] px-5 py-3.5 last:border-b-0";
          return (
            <li key={p.id}>
              {pendienteBloqueado ? (
                <div className={cn(base, "opacity-60")} aria-disabled="true">
                  {contenido}
                </div>
              ) : (
                <Link
                  href={p.href}
                  className={cn(base, "transition-colors hover:bg-[var(--bg-elevated)]")}
                >
                  {contenido}
                </Link>
              )}
            </li>
          );
        })}
      </ul>
    </B2BPanel>
  );
}
