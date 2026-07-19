// components/ui/GlassCard.tsx
// Tarjeta glassmorphism centralizada y parametrizable.
// Reutilizable en Auth, Modales, Paneles y cualquier superficie flotante.

"use client";

import { ReactNode } from "react";
import { useDevice } from "@/hooks/useDevice";
import { motion } from "framer-motion";

interface GlassCardProps {
  children: ReactNode;
  /** Ancho máximo en desktop (default 720px) */
  maxWidth?: string;
  /** Ancho máximo en tablet (default 600px) */
  maxWidthTablet?: string;
  /** Mostrar la animación de entrada */
  animate?: boolean;
  /** Clase CSS extra para el wrapper externo */
  className?: string;
}

export function GlassCard({
  children,
  maxWidth = "720px",
  maxWidthTablet = "600px",
  animate = true,
  className = "",
}: GlassCardProps) {
  const device = useDevice();

  // Ancho adaptativo según dispositivo
  const widthClass = device.mobile
    ? "max-w-full"
    : device.tablet
      ? `max-w-[${maxWidthTablet}]`
      : `max-w-[${maxWidth}]`;

  // Glassmorphism adaptativo: menos blur en mobile para mejor rendimiento
  const glassClass = device.mobile
    ? "backdrop-blur-md bg-black/60"
    : "backdrop-blur-2xl bg-black/35";

  const radiusClass = device.mobile ? "rounded-none" : "rounded-[32px]";
  const borderClass = device.mobile
    ? "border-y border-white/5"
    : "border border-white/15";
  const paddingClass = device.mobile ? "p-6 py-10" : "p-8 sm:p-12";

  const card = (
    <div
      className={`w-full relative flex-grow flex flex-col justify-center sm:block ${className}`}
    >
      <div
        className={`
          ${glassClass}
          ${radiusClass}
          ${borderClass}
          ${paddingClass}
          shadow-[0_30px_100px_rgba(0,0,0,0.65)]
          relative overflow-hidden
          transition-all duration-300
          min-h-full sm:min-h-0
        `}
      >
        {/* Gradiente interno sutil (solo desktop, donde el glass es translúcido) */}
        {device.desktop && (
          <div
            aria-hidden="true"
            className={`absolute inset-0 bg-gradient-to-br from-white/[0.04] to-transparent pointer-events-none ${radiusClass}`}
          />
        )}

        {/* Contenido */}
        <div className="relative z-10">{children}</div>
      </div>
    </div>
  );

  if (!animate) return <div className={`w-full ${widthClass}`}>{card}</div>;

  return (
    <motion.div
      initial={{ opacity: 0, scale: device.mobile ? 1 : 0.95 }}
      animate={{ opacity: 1, scale: 1 }}
      transition={{ duration: 0.5, ease: "easeOut", delay: 0.1 }}
      className={`w-full ${widthClass}`}
    >
      {card}
    </motion.div>
  );
}
