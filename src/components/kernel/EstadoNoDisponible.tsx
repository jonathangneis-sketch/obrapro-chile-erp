"use client";

/**
 * ObraPro Chile — Estado honesto para módulos sin backend real todavía.
 *
 * Reemplaza el patrón de "maqueta con datos falsos + botones sin onClick"
 * encontrado en la auditoría de ago-2026 (Calidad, Documentación, Parte
 * Diario, Estructural/Matricial, BIM). En vez de simular funcionalidad,
 * declara explícitamente qué existe y qué falta — mismo criterio que ya
 * se usó en `configuracion/integraciones` para SII/Previred ("nunca se
 * simula un 'conectado' falso").
 */

import React from "react";
import type { LucideIcon } from "lucide-react";
import { EncabezadoPagina } from "@/components/ui/EncabezadoPagina";
import { B2BPanel } from "@/components/b2b/B2BPanel";

interface EstadoNoDisponibleProps {
  icon: LucideIcon;
  titulo: string;
  descripcion: string;
  /** Qué ya existe/está construido, para no dar la impresión de que no hay nada hecho. */
  yaExiste?: string[];
  /** Se conserva por compatibilidad: el retorno lo dibuja la miga de pan de la obra. */
  backHref?: string;
  backLabel?: string;
}

/**
 * Mismo encabezado y mismos paneles que el resto de las pantallas: título en
 * mono mayúsculas, descripción y un panel con el estado. Sin barra propia de
 * "volver" (el módulo ya trae la miga de pan de la obra).
 */
export function EstadoNoDisponible({
  icon: Icon,
  titulo,
  descripcion,
  yaExiste,
}: EstadoNoDisponibleProps) {
  return (
    <div className="mx-auto w-full max-w-5xl p-4 @xl:p-6">
      <EncabezadoPagina icono={Icon} titulo={titulo} />
      <B2BPanel relleno="amplio" className="grid gap-4">
        <p className="font-mono text-caption font-bold uppercase tracking-widest text-[var(--text-muted)]">
          Aún no disponible
        </p>
        <p className="max-w-2xl text-cuerpo leading-relaxed text-[var(--text-secondary)]">
          {descripcion}
        </p>
        {yaExiste && yaExiste.length > 0 && (
          <div className="border-t border-[var(--border-subtle)] pt-4">
            <p className="mb-2 font-mono text-caption font-bold uppercase tracking-widest text-[var(--text-secondary)]">
              Ya construido
            </p>
            <ul className="grid list-disc gap-2 pl-4 text-cuerpo text-[var(--text-secondary)]">
              {yaExiste.map((item, i) => (
                <li key={i}>{item}</li>
              ))}
            </ul>
          </div>
        )}
      </B2BPanel>
    </div>
  );
}
