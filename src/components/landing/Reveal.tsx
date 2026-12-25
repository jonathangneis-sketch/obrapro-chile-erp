"use client";

import type { ReactNode } from "react";
import { motion, useReducedMotion } from "framer-motion";

/**
 * Entrada suave al hacer scroll. Solo opacidad y 12 px de desplazamiento; si el
 * usuario pidió menos movimiento, el contenido aparece sin animación al entrar en
 * pantalla. El estado inicial NO depende de esa preferencia: en el servidor
 * `useReducedMotion()` aún no la conoce, y si el HTML inicial cambiara según ella
 * React avisaba de una diferencia de hidratación (solo a quien pidió menos movimiento).
 */
export function Reveal({
  children,
  delay = 0,
  className,
}: {
  children: ReactNode;
  delay?: number;
  className?: string;
}) {
  const reducir = useReducedMotion();
  return (
    <motion.div
      className={className}
      initial={{ opacity: 0, y: 12 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: "-60px" }}
      transition={reducir ? { duration: 0 } : { duration: 0.4, delay, ease: "easeOut" }}
    >
      {children}
    </motion.div>
  );
}
