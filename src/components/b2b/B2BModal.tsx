"use client";

/**
 * Modal canónico del ERP (centro o lateral). Accesible por construcción:
 * foco atrapado, Escape, bloqueo de scroll y rol de diálogo vienen de
 * @base-ui. El espaciado es uno solo en toda la app: cabecera y pie con
 * 20 × 16 px, cuerpo con 20 px; misma superficie, borde y tokens que
 * B2BPanel. Sin esquinas redondeadas ni sombras (identidad ObraPro).
 */

import * as React from "react";
import { Dialog } from "@base-ui/react/dialog";
import { motion } from "framer-motion";
import { X } from "lucide-react";
import { cn } from "@/lib/utils";

export type TamanoModal = "sm" | "md" | "lg" | "xl";

const ANCHO: Record<TamanoModal, string> = {
  sm: "max-w-md",
  md: "max-w-2xl",
  lg: "max-w-4xl",
  xl: "max-w-6xl",
};

export interface B2BModalProps {
  abierto: boolean;
  onCerrar: () => void;
  titulo: React.ReactNode;
  descripcion?: React.ReactNode;
  /** Ícono a la izquierda del título (Lucide). */
  icono?: React.ElementType;
  tamano?: TamanoModal;
  /** «centro» (por defecto) o «lateral» (panel desde la derecha). */
  variante?: "centro" | "lateral";
  /** Acciones del pie (B2BButton). */
  pie?: React.ReactNode;
  /** Si es false, el clic fuera no cierra (formularios con datos sin guardar). */
  cerrarAlClicFuera?: boolean;
  /** Clases extra del cuerpo (p. ej. «p-0» para tablas a todo el ancho). */
  claseCuerpo?: string;
  children?: React.ReactNode;
}

export function B2BModal({
  abierto,
  onCerrar,
  titulo,
  descripcion,
  icono: Icono,
  tamano = "md",
  variante = "centro",
  pie,
  cerrarAlClicFuera = true,
  claseCuerpo,
  children,
}: B2BModalProps) {
  const lateral = variante === "lateral";
  return (
    <Dialog.Root
      open={abierto}
      onOpenChange={(abrir, detalle) => {
        if (abrir) return;
        const razon = (detalle as { reason?: string } | undefined)?.reason;
        if (!cerrarAlClicFuera && razon === "outside-press") return;
        onCerrar();
      }}
    >
      <Dialog.Portal>
        <Dialog.Backdrop className="fixed inset-0 z-[9999] bg-[color-mix(in_srgb,var(--ink)_40%,transparent)] backdrop-blur-sm" />
        <Dialog.Popup
          className={cn(
            "fixed z-[9999] flex flex-col overflow-hidden border border-[var(--border-subtle)] shadow-modal bg-[var(--bg-surface)] text-[var(--text-primary)] outline-none",
            lateral
              ? "right-0 top-0 h-dvh w-full rounded-none border-y-0 border-r-0 sm:rounded-l-3xl"
              : "rounded-3xl left-1/2 top-1/2 max-h-[90dvh] w-[calc(100%-2rem)] -translate-x-1/2 -translate-y-1/2",
            ANCHO[tamano],
          )}
        >
          <motion.div
            initial={{ opacity: 0, ...(lateral ? { x: 24 } : { y: 8 }) }}
            animate={{ opacity: 1, x: 0, y: 0 }}
            transition={{ duration: 0.175 }}
            className="flex min-h-0 flex-1 flex-col"
          >
            <div className="flex items-start justify-between gap-4 border-b border-[var(--border-subtle)] px-6 py-4">
              <div className="flex min-w-0 items-start gap-4">
                {Icono && (
                  <span className="mt-2 flex h-8 w-8 shrink-0 items-center justify-center border border-[var(--border-default)] text-[var(--text-primary)]">
                    <Icono size={16} aria-hidden />
                  </span>
                )}
                <div className="min-w-0">
                  <Dialog.Title className="font-display text-cuerpo font-bold leading-tight text-[var(--text-primary)]">
                    {titulo}
                  </Dialog.Title>
                  {descripcion && (
                    <Dialog.Description className="mt-2 text-caption text-[var(--text-secondary)]">
                      {descripcion}
                    </Dialog.Description>
                  )}
                </div>
              </div>
              <Dialog.Close
                aria-label="Cerrar"
                className="-mr-2 -mt-2 flex h-10 w-10 shrink-0 items-center justify-center text-[var(--text-secondary)] transition-colors hover:bg-[var(--bg-elevated)] hover:text-[var(--text-primary)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--primary)]"
              >
                <X size={16} aria-hidden />
              </Dialog.Close>
            </div>
            <div className={cn("min-h-0 flex-1 overflow-y-auto overscroll-contain p-6", claseCuerpo)}>
              {children}
            </div>
            {pie && (
              <div className="flex flex-wrap items-center justify-end gap-2 border-t border-[var(--border-subtle)] px-6 py-4">
                {pie}
              </div>
            )}
          </motion.div>
        </Dialog.Popup>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
